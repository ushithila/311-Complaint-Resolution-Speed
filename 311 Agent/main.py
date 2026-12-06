import logging
import json
import re
from datetime import datetime, timezone
from functools import lru_cache

from bson import ObjectId
from bson.errors import InvalidId
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
from pymongo.errors import DuplicateKeyError

from agent import Query, parse_question, answer_comparison
from comparisons import DAY_TYPE_VALUES, MONTH_VALUES, TIME_OF_DAY_VALUES
from predictor import predict_resolution_range, get_parser_categories, format_duration, get_sla_hours

import re
from datetime import datetime, timedelta
from functools import lru_cache

from db import users, conversations

GENERIC_WORDS = {
    "and", "the", "of", "for", "in", "on", "or", "with", "non", "other",
    "unknown", "condition", "complaint", "request", "general", "service",
    "type", "a", "an", "to", "at",
}

EXTRA_KEYWORDS = {
    "pothole", "streetlight", "light", "lamp", "sidewalk", "road", "crosswalk",
    "signal", "traffic", "sign", "hydrant", "sewer", "manhole", "bridge",
    "noise", "noisy", "loud", "music", "party", "construction", "barking",
    "trash", "garbage", "litter", "dump", "dumping", "dirty", "recycling",
    "rat", "mice", "mouse", "roach", "cockroach", "pest", "bedbug", "rodent",
    "heat", "heating", "hot", "water", "leak", "mold", "paint", "lead",
    "elevator", "plumbing", "ceiling", "boiler", "landlord", "apartment",
    "building", "tenant", "parking", "parked", "blocked", "driveway", "idling",
    "abandoned", "taxi", "bike", "vehicle", "car", "graffiti", "tree", "branch",
    "park", "smoke", "smoking", "drug", "homeless", "311",
    "resolution", "resolve", "resolved", "slower", "faster", "compare", "comparison",
    "month", "months", "week", "weeks", "day", "days", "year", "years",
    "recent", "recently",
}

BOROUGH_WORDS = {"manhattan", "brooklyn", "queens", "bronx", "staten", "island"}


def _tokenize(text: str) -> list[str]:
    return re.findall(r"[a-z0-9]+", text.lower())

def _normalize(word: str) -> str:
    if len(word) > 3 and word.endswith("s") and not word.endswith("ss"):
        return word[:-1]
    return word

@lru_cache(maxsize=1)
def get_311_keywords() -> frozenset[str]:
    categories = get_parser_categories()
    words: set[str] = set()
    for field in ("complaint_type", "location_type", "agency", "open_data_channel_type"):
        for category in categories[field]:
            for w in _tokenize(category):
                if w not in GENERIC_WORDS and len(w) > 2:
                    words.add(_normalize(w))
    words |= {_normalize(w) for w in EXTRA_KEYWORDS}
    words |= BOROUGH_WORDS
    words |= set(TIME_OF_DAY_VALUES)
    words |= set(DAY_TYPE_VALUES)
    words |= set(MONTH_VALUES)
    return frozenset(words)

def looks_like_complaint(question: str) -> bool:
    keywords = get_311_keywords()
    return any(_normalize(w) in keywords for w in _tokenize(question))

DATE_TIME_TRIGGERS = [
    "what day is it", "what day today", "what is the day", "day is today",
    "what date is it", "what date today", "what is the date", "date is today",
    "what time is it", "what time now", "what is the time", "time is it now",
    "todays date", "current date", "current time",
]

def is_date_time_question(question: str) -> bool:
    normalized = re.sub(r"[^a-z0-9 ]", "", question.lower())
    return any(trigger in normalized for trigger in DATE_TIME_TRIGGERS)

def answer_date_time_question() -> str:
    now = datetime.now()
    return f"Today is {now.strftime('%A, %B %-d, %Y')}, and the current time is {now.strftime('%-I:%M %p')}."

app = FastAPI(
    title="NYC 311 Complaint Assistant AI",
    description="Parses natural language questions about NYC 311 complaints",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

logger = logging.getLogger(__name__)


# ---------------------------------------------------------------------------
# Accounts
# ---------------------------------------------------------------------------

class SignUpRequest(BaseModel):
    username: str = Field(min_length=1, max_length=100)
    email: str = Field(min_length=3, max_length=254)
    password: str = Field(min_length=8, max_length=200)

class LoginRequest(BaseModel):
    email: str
    password: str

class UserResponse(BaseModel):
    id: str
    username: str
    email: str

@app.post("/api/signup", response_model=UserResponse, status_code=201)
def signup(request: SignUpRequest):
    email = request.email.strip().lower()
    username = request.username.strip()
    try:
        result = users.insert_one({
            "username": username,
            "email": email,
            "password": request.password,  # plain text for now
        })
    except DuplicateKeyError:
        raise HTTPException(status_code=409, detail="An account with that email already exists.")
    return UserResponse(id=str(result.inserted_id), username=username, email=email)

@app.post("/api/login", response_model=UserResponse)
def login(request: LoginRequest):
    email = request.email.strip().lower()
    user = users.find_one({"email": email})
    if not user or user["password"] != request.password:
        raise HTTPException(status_code=401, detail="Incorrect email or password.")
    return UserResponse(id=str(user["_id"]), username=user["username"], email=user["email"])


# ---------------------------------------------------------------------------
# Conversation history
# ---------------------------------------------------------------------------

class ConversationSave(BaseModel):
    title: str = Field(default="New prediction", max_length=200)
    messages: list[dict] = []
    state: dict | None = None

def _oid(value: str) -> ObjectId:
    try:
        return ObjectId(value)
    except InvalidId:
        raise HTTPException(status_code=404, detail="Not found.")

def _now():
    return datetime.now(timezone.utc)

@app.get("/api/users/{user_id}/conversations")
def list_conversations(user_id: str):
    docs = conversations.find(
        {"user_id": user_id},
        {"title": 1, "updated_at": 1},  # skip messages for the sidebar list
    ).sort("updated_at", -1)
    return [
        {
            "id": str(d["_id"]),
            "title": d["title"],
            # Mongo returns naive UTC datetimes; the "Z" tells the browser it's UTC
            "updated_at": d["updated_at"].isoformat() + "Z",
        }
        for d in docs
    ]

@app.post("/api/users/{user_id}/conversations", status_code=201)
def create_conversation(user_id: str, body: ConversationSave):
    now = _now()
    result = conversations.insert_one({
        "user_id": user_id,
        **body.model_dump(),
        "created_at": now,
        "updated_at": now,
    })
    return {"id": str(result.inserted_id)}

@app.get("/api/users/{user_id}/conversations/{conv_id}")
def get_conversation(user_id: str, conv_id: str):
    doc = conversations.find_one({"_id": _oid(conv_id), "user_id": user_id})
    if not doc:
        raise HTTPException(status_code=404, detail="Conversation not found.")
    return {
        "id": str(doc["_id"]),
        "title": doc["title"],
        "messages": doc["messages"],
        "state": doc.get("state"),
    }

@app.put("/api/users/{user_id}/conversations/{conv_id}")
def save_conversation(user_id: str, conv_id: str, body: ConversationSave):
    result = conversations.update_one(
        {"_id": _oid(conv_id), "user_id": user_id},
        {"$set": {**body.model_dump(), "updated_at": _now()}},
    )
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Conversation not found.")
    return {"ok": True}

@app.delete("/api/users/{user_id}/conversations/{conv_id}")
def delete_conversation(user_id: str, conv_id: str):
    conversations.delete_one({"_id": _oid(conv_id), "user_id": user_id})
    return {"ok": True}


# ---------------------------------------------------------------------------
# Chat / prediction
# ---------------------------------------------------------------------------

class ChatRequest(BaseModel):
    question: str = Field(min_length=1, max_length=5000)
    query: Query | None = None
    pending_field: str | None = None
    confirmed: bool = False
    failed_attempts: int = Field(default=0, ge=0, le=50)

class ChatResponse(BaseModel):
    status: str
    query: Query
    missing_fields: list[str]
    pending_field: str | None = None
    message: str
    options: list[str] | None = None
    confirmed: bool = False
    breakdown: list[dict] | None = None

def get_channel_options() -> list[str]:
    return [
        c for c in get_parser_categories()["open_data_channel_type"]
        if c.upper() != "UNKNOWN"
    ]

def get_followup_message(field: str) -> str:
    return {
        "complaint_type": "What type of 311 issue are you reporting?",
        "location_type": "Where did the issue occur? (e.g. an apartment building, house, street/sidewalk, park, or business)",
        "open_data_channel_type": "How was the 311 complaint submitted? Was it through, phone, mobile, email, or other?",
    }[field]

REQUIRED_FIELDS = [
    "complaint_type",
    "location_type",
    "open_data_channel_type",
]

HINT_OPTIONS = [
    {"label": "Noise",            "value": "Loud music or noise from a neighbor"},
    {"label": "Heat / Hot water", "value": "No heat or hot water in my apartment building"},
    {"label": "Street condition", "value": "Pothole on the road"},
    {"label": "Illegal parking",  "value": "Car parked illegally blocking a driveway"},
    {"label": "Rodents / Pests",  "value": "Rats in my building"},
    {"label": "Trash / Sanitation", "value": "Garbage and litter on the sidewalk"},
    {"label": "Streetlight",      "value": "Streetlight is out on my street"},
    {"label": "Graffiti",         "value": "Graffiti on a building"},
]

LLM_FALLBACK_AFTER = 1
HINT_AFTER = 2
GIVE_UP_AFTER = 4

def reject_unrecognized(failed_attempts: int) -> HTTPException:
    attempts = failed_attempts + 1
    detail = {
        "message": "I can only estimate NYC 311 complaints. Describe the issue and where it "
                   "happened, e.g. 'Streetlight out on 31st Ave in Queens.'",
        "failed_attempts": attempts,
    }
    if attempts >= GIVE_UP_AFTER:
        categories = sorted(
            c for c in get_parser_categories()["complaint_type"] if c.upper() != "UNKNOWN"
        )
        detail["message"] = (
            "I still can't match that to a complaint type I have data for, so it may "
            "not be one I support. Pick the closest category below."
        )
        detail["options"] = [{"label": c, "value": c} for c in categories]
    elif attempts >= HINT_AFTER:
        detail["message"] = (
            "I'm still not sure what the issue is. Pick a category below, or try "
            "something like 'Streetlight out on 31st Ave in Queens.'"
        )
        detail["options"] = HINT_OPTIONS
    return HTTPException(status_code=422, detail=detail)


def parse_if_complaint(question: str) -> Query | None:
    """LLM fallback: returns a Query only if Gemini found a valid complaint_type."""
    try:
        query = parse_question(question)
    except Exception:
        logger.exception("LLM fallback parse failed")
        return None
    return query if (query.complaint_type or "").strip() else None

VALID_PENDING_FIELDS = REQUIRED_FIELDS + ["confirmation"]
CONFIRM_OPTIONS = ["Yes", "No"]

YES_WORDS = {
    "yes", "y", "yeah", "yep", "yup", "correct", "right", "thats right",
    "that's right", "looks good", "ok", "okay", "sure", "confirm", "confirmed",
}
NO_WORDS = {"no", "n", "nope", "nah", "wrong", "incorrect", "not quite"}

def normalize_reply(text: str) -> str:
    return re.sub(r"[^a-z' ]", "", text.lower()).strip()

def get_confirmation_message(query: Query) -> str:
    msg = f'I currently have "{query.complaint_type}"'
    if query.location_type:
        msg += f' in "{query.location_type}"'
    return msg + ". Is this correct?"

def core(query: Query) -> tuple:
    return (query.complaint_type, query.location_type)

def confirmation_response(query: Query, corrected: bool = False) -> ChatResponse:
    prefix = "Sorry about that. " if corrected else ""
    return ChatResponse(
        status="needs_clarification",
        query=query,
        missing_fields=get_missing_fields(query),
        pending_field="confirmation",
        message=prefix + get_confirmation_message(query),
        options=CONFIRM_OPTIONS,
        confirmed=False,
    )

def get_missing_fields(query: Query) -> list[str]:
    return [
        field
        for field in REQUIRED_FIELDS
        if not (getattr(query, field) or "").strip()
    ]

def debug_print(label: str, **data):
    print(f"\n===== {label} =====")
    for key, value in data.items():
        if hasattr(value, "model_dump"):
            value = value.model_dump()
        print(f"{key}: {json.dumps(value, indent=2, default=str)}")
    print("=" * (len(label) + 12))

class PredictionResponse(BaseModel):
    low: float
    median: float
    high: float
    estimate: str

class PredictionRequest(BaseModel):
    query: Query

@app.get("/")
def home():
    return {"message": "NYC 311 Complaint Assistant API is running"}

@app.post("/api/parse", response_model=ChatResponse)
def parse_complaint(request: ChatRequest):
    debug_print(
        "INCOMING",
        question=request.question,
        pending_field=request.pending_field,
        query=request.query,
    )

    response = handle_parse(request)

    debug_print(
        "OUTGOING",
        status=response.status,
        query=response.query,
        missing_fields=response.missing_fields,
        pending_field=response.pending_field,
        options=response.options,
        message=response.message,
    )
    return response

def reprompt_for_pending_field(request: ChatRequest) -> tuple[str, list | None]:
    """Reconstructs the message/options for whatever the user was already being asked,
    so an interruption (like a date/time question) doesn't lose their place."""
    if request.pending_field == "confirmation":
        return get_confirmation_message(request.query), CONFIRM_OPTIONS
    if request.pending_field == "open_data_channel_type":
        return get_followup_message(request.pending_field), get_channel_options()
    return get_followup_message(request.pending_field), None


def handle_parse(request: ChatRequest) -> ChatResponse:
    question = request.question.strip()
    if not question:
        raise HTTPException(status_code=400, detail="Question cannot be empty.")

    if is_date_time_question(question):
        date_time_answer = answer_date_time_question()
        if request.query is None:
            return ChatResponse(
                status="needs_clarification", query=Query(), missing_fields=[],
                pending_field=None, message=date_time_answer,
            )
        reprompt, options = reprompt_for_pending_field(request)
        return ChatResponse(
            status="needs_clarification",
            query=request.query,
            missing_fields=get_missing_fields(request.query),
            pending_field=request.pending_field,
            message=f"{date_time_answer} {reprompt}",
            options=options,
            confirmed=request.confirmed,
        )

    confirmed = request.confirmed
    corrected = False

    # First message
    if request.query is None:
        query = None
        if looks_like_complaint(question):
            try:
                query = parse_question(question)
            except Exception:
                logger.exception("Failed to parse NYC 311 question")
                raise HTTPException(status_code=502, detail="The AI service failed to process your question.")
        elif request.failed_attempts >= LLM_FALLBACK_AFTER:
            query = parse_if_complaint(question)

        if query is None:
            raise reject_unrecognized(request.failed_attempts)

        comparison = answer_comparison(question)
        if comparison is not None:
            return ChatResponse(
                status="comparison",
                query=Query(),
                missing_fields=[],
                pending_field=None,
                message=comparison["message"],
                breakdown=comparison["breakdown"],
            )

        confirmed = False

    # Follow-up messages
    else:
        field = request.pending_field
        if field not in VALID_PENDING_FIELDS:
            raise HTTPException(status_code=400, detail="Invalid or missing pending_field.")

        if field == "confirmation":
            reply = normalize_reply(question)

            if reply in YES_WORDS:
                query = request.query
                confirmed = True

            elif reply in NO_WORDS:
                return ChatResponse(
                    status="needs_clarification",
                    query=request.query,
                    missing_fields=get_missing_fields(request.query),
                    pending_field="confirmation",
                    message='No problem. What should I change? (e.g. "it\'s in my home")',
                    confirmed=False,
                )

            else:
                try:
                    query = parse_question(question, current_query=request.query)
                except Exception:
                    logger.exception("Failed to parse correction")
                    raise HTTPException(status_code=502, detail="The AI service failed to process your answer.")

                if query == request.query:
                    return ChatResponse(
                        status="needs_clarification",
                        query=query,
                        missing_fields=get_missing_fields(query),
                        pending_field="confirmation",
                        message="I couldn't tell what to change. Is it the issue or the location that's wrong?",
                        confirmed=False,
                    )
                corrected = True
                confirmed = False

        elif field == "open_data_channel_type":
            lookup = {c.lower(): c for c in get_channel_options()}
            value = lookup.get(question.lower())

            if value is not None:
                query = request.query.model_copy(update={field: value})
            else:
                try:
                    query = parse_question(question, current_query=request.query)
                except Exception:
                    logger.exception("Failed to parse follow-up")
                    raise HTTPException(status_code=502, detail="The AI service failed to process your answer.")

                if not query.open_data_channel_type:
                    return ChatResponse(
                        status="needs_clarification",
                        query=query,
                        missing_fields=get_missing_fields(query),
                        pending_field=field,
                        message="Please choose one of the options below.",
                        options=get_channel_options(),
                        confirmed=confirmed and core(query) == core(request.query),
                    )
        else:
            try:
                query = parse_question(question, current_query=request.query)
            except Exception:
                logger.exception("Failed to parse follow-up")
                raise HTTPException(status_code=502, detail="The AI service failed to process your answer.")

        # Any change to issue/location needs re-confirming
        if core(query) != core(request.query):
            confirmed = False

    # Confirm what we understood before asking anything else
    if not confirmed and query.complaint_type:
        return confirmation_response(query, corrected)

    missing_fields = get_missing_fields(query)

    if missing_fields:
        next_field = missing_fields[0]
        return ChatResponse(
            status="needs_clarification",
            query=query,
            missing_fields=missing_fields,
            pending_field=next_field,
            message=get_followup_message(next_field),
            options=get_channel_options() if next_field == "open_data_channel_type" else None,
            confirmed=confirmed,
        )

    return ChatResponse(
        status="ready",
        query=query,
        missing_fields=[],
        pending_field=None,
        message="I have all the required information.",
        confirmed=True,
    )


@app.post("/api/predict", response_model=PredictionResponse)
def predict_complaint(request: PredictionRequest):
    query = request.query

    missing_fields = get_missing_fields(query)
    if missing_fields:
        raise HTTPException(
            status_code=422,
            detail={
                "message": "Required fields are missing.",
                "missing_fields": missing_fields,
            },
        )

    try:
        now = (
            datetime.now() - timedelta(hours=query.elapsed_hours)
            if query.elapsed_hours is not None
            else None
        )
        low, median, high = predict_resolution_range(query, now=now)
    except Exception:
        logger.exception("Failed to predict resolution time")
        raise HTTPException(
            status_code=502,
            detail="Failed to generate a prediction.",
        )

    def strip_about(text):
        return text.removeprefix("about ")

    if query.elapsed_hours is not None and query.elapsed_hours > median:
        sla_hours = get_sla_hours(query.agency, query.complaint_type)
        if sla_hours is not None and query.elapsed_hours > sla_hours:
            estimate = (
                f"Usually these complaints resolve within {format_duration(median)}. "
                f"You've already been waiting longer than the official SLA target of "
                f"{format_duration(sla_hours)}, so this complaint is overdue."
            )
        elif sla_hours is not None:
            estimate = (
                f"Usually these complaints resolve within {format_duration(median)}. "
                f"However, since you've been waiting longer than that, it should typically "
                f"be resolved within the official SLA target of {format_duration(sla_hours)}."
            )
        else:
            estimate = (
                f"Usually these complaints resolve within {format_duration(median)}. "
                f"However, since you've been waiting longer than that, it should typically "
                f"be resolved within {format_duration(high)}."
            )
        return PredictionResponse(low=low, median=median, high=high, estimate=estimate)

    if query.elapsed_hours is not None:
        remaining = max(median - query.elapsed_hours, 0)
        estimate = (
            f"Usually these complaints resolve within {format_duration(median)}. Since you've "
            f"already been waiting {format_duration(query.elapsed_hours)}, it should likely be "
            f"resolved within about {strip_about(format_duration(remaining))} more."
        )
        return PredictionResponse(low=low, median=median, high=high, estimate=estimate)

    estimate = (
        f"{format_duration(median)} — most complaints like this resolve "
        f"between {strip_about(format_duration(low))} and {strip_about(format_duration(high))}"
    )
    return PredictionResponse(low=low, median=median, high=high, estimate=estimate)
