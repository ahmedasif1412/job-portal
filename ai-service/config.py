import os
from dotenv import load_dotenv

load_dotenv()

AI_SERVICE_KEY = os.getenv("AI_SERVICE_KEY")
GEMINI_API_KEY = os.getenv("GEMINI_API_KEY")
GEMINI_EMBEDDING_MODEL = os.getenv("GEMINI_EMBEDDING_MODEL", "gemini-embedding-001")
GEMINI_TEXT_MODEL = os.getenv("GEMINI_TEXT_MODEL", "gemini-3.1-flash-lite")
EMBEDDING_DIMENSIONS = 768

if not AI_SERVICE_KEY:
    raise RuntimeError("AI_SERVICE_KEY is missing. Add it to ai-service/.env")

if not GEMINI_API_KEY:
    raise RuntimeError("GEMINI_API_KEY is missing. Add it to ai-service/.env")