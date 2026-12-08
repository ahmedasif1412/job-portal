from fastapi import APIRouter, HTTPException
from schemas import EmbedRequest
from services.gemini_service import get_embedding
from config import GEMINI_EMBEDDING_MODEL

router = APIRouter()


@router.post("/embed")
def embed(body: EmbedRequest):
    text = body.text.strip()
    if not text:
        raise HTTPException(status_code=400, detail="Text is required")

    embedding = get_embedding(text, body.kind)
    return {
        "embedding": embedding,
        "model": GEMINI_EMBEDDING_MODEL,
        "dimensions": len(embedding),
    }