import os
from dotenv import load_dotenv
from pymongo import MongoClient

load_dotenv()

client = MongoClient(os.getenv("MONGODB_URI", "mongodb://localhost:27017"))
db = client["nyc311"]
users = db["users"]

# Prevents two accounts with the same email
users.create_index("email", unique=True)

conversations = db["conversations"]
conversations.create_index([("user_id", 1), ("updated_at", -1)])