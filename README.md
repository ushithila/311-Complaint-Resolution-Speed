# An Agent-Augmented System for Predicting NYC 311 Resolution Time Forecasting

### 👥 **Team Members**

| Name               | GitHub Handle  | Contribution                                                             |
|--------------------|----------------|--------------------------------------------------------------------------|
| Angelina Kovalchuk | @angelinakoval | Data pipeline, feature engineering, resolution-time model; agent-layer features (comparison questions, elapsed-time/SLA logic); Model Insights & Data Sources pages |
| Calvin Lin         | @lincalvin76   | Initial agent architecture, conversation flow (confirmation, follow-ups, hinting after failed attempts), FastAPI backend, accounts & conversation history (MongoDB) |
| Shithila Urshi     | @ushithila     | React app scaffolding, chat UI components (header, sidebar, input bar, message history), questionnaire/form flow design, sign-in & account pages |

---

## 🎯 **Project Highlights**


- Developed a machine learning model using `gradient-boosted trees (LightGBM): an MAE-trained median model plus two quantile-loss models (10th/90th percentile) for the low/high range` to address `predicting NYC 311 complaint resolution time`.
- Achieved `a median error of 3.48 hours on held-out test data`, demonstrating `a meaningfully more accurate estimate than either a simple historical-median baseline (4.27h) or the City's own official SLA targets (7.63h), both measured on that same test set`.
- Implemented `an AI agent layer with tool-calling` to answer open-ended, comparative questions beyond single-point predictions.

---

## ✨ **Features**

- **Single-complaint prediction** — describe a 311 issue in plain language (what happened, where, how it was submitted) and get a low/typical/high resolution-time estimate.
- **Elapsed-time awareness** — mention how long you've already been waiting (e.g. "filed this 3 days ago") and the estimate adjusts: remaining time if you're still within the typical window, the City's official SLA target if you've exceeded it, or a plain "this is overdue" if you've exceeded even that.
- **Comparison questions** — ask things like "which borough is slowest for noise complaints?" or "is it slower on weekends?" and get a real answer computed from historical data, not the prediction model.
- **Conversational clarification flow** — the chat asks follow-up questions for any missing details and confirms what it understood before predicting, rather than guessing silently.
- **Accounts and saved history** — sign in (or continue as a guest) to have past conversations saved and revisited later.
- **Model Insights & Data Sources pages** — in-app explanations of how the prediction works, how accurate it is, and exactly which public datasets it's built on.

---

## 💻 **System Requirements**

- **Python** 3.10+ (developed/tested on 3.10.12)
- **Node.js** 18+ and npm (developed/tested on Node 22, npm 10)
- **MongoDB** running locally, or a connection string to a hosted instance (used to store user accounts and saved conversations)
- **Git LFS** — the raw and cleaned datasets are tracked via Git LFS; run `git lfs install` once before cloning if you don't already have it set up
- A **Gemini API key** (free tier is sufficient) — see setup below

---

## 👩🏽‍💻 **Setup and Installation**

```bash
# 0. One-time, if you don't already have Git LFS set up
git lfs install

# 1. Clone the repository
git clone https://github.com/ushithila/311-Complaint-Resolution-Speed.git
cd 311-Complaint-Resolution-Speed

# 2. Backend: install Python dependencies
pip install -r requirements.txt

# 3. Get a Gemini API key
# https://ai.google.dev/gemini-api/docs (documentation for getting a key)
# Create a .env file inside "311 Agent/" with:
#   GEMINI_API_KEY=your_key_here
#   MONGODB_URI=mongodb://localhost:27017   (omit to use that same local default)

# 4. Make sure MongoDB is reachable
# e.g. via Docker, if you don't already have MongoDB installed:
docker run -d --name mongodb -p 27017:27017 mongo:7

# 5. Frontend: install JavaScript dependencies
cd my-react-app
npm install
cd ..
```

---

## ▶️ **Running the Project**

Run the backend and frontend in two separate terminals.

```bash
# Terminal 1 — backend (FastAPI)
cd "311 Agent"
uvicorn main:app --reload
# → runs on http://127.0.0.1:8000
```

```bash
# Terminal 2 — frontend (React/Vite)
cd my-react-app
npm run dev
# → runs on http://localhost:5173
```

Open `http://localhost:5173` in a browser, sign in (or continue as a guest), and try a question such as:
- *"There's no heat in my apartment building in Brooklyn."*
- *"Which borough is slowest for noise complaints?"*

---

## 🏗️ **Project Overview**

This project is focused on applying machine learning and agentic AI to a real-world civic data problem.

Every day, thousands of complaints are filed through New York City's 311 platform, covering issues ranging from illegal parking to apartment maintenance problems. While the City publishes service level agreements (SLAs) stating the maximum time agencies commit to for resolving each complaint type, these targets are static, generic, and don't reflect actual, location- or time-specific outcomes. Residents currently have no reliable way to know how long a complaint like theirs will realistically take.

This project addresses that gap by building a machine learning model that predicts 311 complaint resolution time based on real historical data, and an AI agent that lets users ask open-ended questions about resolution patterns (e.g., comparing boroughs or complaint types) in natural language. The goal is to give residents realistic, data-grounded expectations, and to surface systemic disparities in city responsiveness that could be useful to researchers, journalists, and community stakeholders.

---

## 📂 **Repository Structure**

```
311-Complaint-Resolution-Speed/
├── 311 Agent/          # FastAPI backend: chat flow, agent/parsing logic, prediction endpoint, auth + Mongo storage
│   ├── main.py             # API routes, conversation flow, elapsed-time/SLA response logic
│   ├── agent.py             # Gemini-based parsing (complaint details) and comparison-question handling
│   ├── predictor.py         # Loads the trained models, builds features, runs predictions
│   ├── comparisons.py        # Historical-data aggregation for comparison questions
│   ├── preprocessing.py      # Cleans/normalizes raw user input into known model categories
│   └── db.py                # MongoDB connection (users, saved conversations)
├── my-react-app/        # React/Vite frontend (chat UI, sign-in, Model Insights & Data Sources pages)
├── notebooks/           # Data cleaning, EDA, feature selection, and model training notebooks
├── dataset/             # Raw + cleaned datasets and derived lookup tables (Git LFS); train/val/test splits are not committed - regenerate via notebooks/feature_selection.ipynb
├── model/               # Trained LightGBM model files (median + low/high quantile models)
└── requirements.txt      # Backend Python dependencies
```

### Reproducing the model from scratch

The trained model files (`model/*.pkl`) and processed datasets are already committed, so running the app does **not** require re-running any notebook. To regenerate or verify the modeling work itself, run the notebooks in `notebooks/` in this order — each one reads the previous one's output:

1. **`downloading_initial_EDA.ipynb`** — initial exploration of the raw 311 dataset
2. **`data_cleaning.ipynb`** — cleans the raw data → writes `dataset/cleaned_311.csv`
3. **`feature_selection.ipynb`** — reads `cleaned_311.csv` → writes the train/val/test splits and `dataset/model_features.csv`
4. **`modeling.ipynb`** — reads those splits → trains/tunes the baselines and final LightGBM models, saves the model files to `model/`, and writes `dataset/sla_lookup.csv`

---

## 📊 **Data Exploration**

The model is trained on [NYC's public 311 Service Requests dataset](https://data.cityofnewyork.us/d/erm2-nwe9) — about 3.8 million closed complaints spanning a full year, after removing records with missing or invalid close times. Official [311 Service Level Agreement](https://data.cityofnewyork.us/d/cs9t-e3x8) targets were joined in separately as a baseline and for the agent's SLA-aware responses.

Key findings from exploration:
- Complaint volume is heavily concentrated in a handful of categories (illegal parking, noise, heat/hot water), and raw category labels had inconsistent casing and near-duplicate categories (e.g. several "noise - ..." subtypes) that needed to be consolidated before modeling.
- Resolution time varies strongly by time of day (lowest overnight, peaking mid-morning through early afternoon) and by weekday vs. weekend (complaints filed on weekdays take roughly 2-3x longer than weekend complaints).
- A correlation analysis (Cramér's V between features, correlation ratio against resolution time) showed complaint type as by far the strongest predictor, with agency and location type also meaningful; borough and granular date features (hour, exact month, day of week) added little once the coarser time features were included, and were dropped.

This narrowed the feature set to six: complaint type, agency, location type, submission channel, time of day, and weekday/weekend.

---

## 🧠 **Model Development**

Two simple baselines were established first: predicting the historical median resolution time per complaint type, and predicting the City's own official SLA target. Both were then compared against trained models using the final six-feature set.

LightGBM and XGBoost gradient-boosted tree models were trained and tuned (random hyperparameter search over tree depth, learning rate, and regularization), both using an MAE-based objective rather than the default squared-error loss, since resolution time is heavily right-skewed and squaring errors would over-weight rare extreme delays. LightGBM was selected as the final model after edging out XGBoost on every validation metric.

To produce a range rather than a single number, three separate LightGBM models were trained on the same features: one for the median (50th percentile), and two quantile-loss models for the 10th and 90th percentiles, giving a low/typical/high estimate for every prediction.

---

## 📈 **Results & Key Findings**

Final model performance, all measured on the same held-out test set (~750,000 complaints none of the models or baselines saw during training/tuning):

| Model | MAE | Median AE | RMSE |
|---|---|---|---|
| Historical median by complaint type (baseline) | 118.37h | 4.27h | 391.24h |
| Official SLA target (baseline) | 97.99h | 7.63h | 227.59h |
| **LightGBM (final)** | **81.27h** | **3.48h** | **206.86h** |

(Both baselines score somewhat worse here than they did during validation-based model selection — see `modeling.ipynb`'s final test-set evaluation section for the validation-vs-test comparison.)

The 10th–90th percentile range (the low/high estimate shown alongside the median) contains 83.3% of actual outcomes on the test set, above the targeted 80% coverage for that interval, with quantile crossing (low predicted above high) happening in only 0.05% of rows.

The large gap between MAE and median AE reflects how skewed resolution times are — a small number of extreme outlier complaints inflate the mean-based metrics, while median AE better reflects the typical prediction's accuracy. On that typical-case measure, the model beats both the naive historical baseline and, notably, the City's own official service targets.

Complaint type is by far the dominant driver of the median prediction (accounting for roughly 94% of the model's decision-making, by gain-based feature importance), with agency and location type contributing most of the rest. Interestingly, the 10th-percentile ("fast case") model relies much more on location, time of day, and weekday/weekend (together over 20% of its importance) than the median model does — suggesting that an unusually quick resolution depends more on favorable circumstances, while a typically slow resolution is mostly just a property of the complaint type itself.

These models power both the single-complaint prediction and the elapsed-time-aware logic in the chat agent (e.g. comparing how long a user has already waited against the predicted median, and falling back to the official SLA target once that's been exceeded).

---
