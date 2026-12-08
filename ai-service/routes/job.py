from fastapi import APIRouter, HTTPException
from schemas import EnrichRequest
from services.gemini_service import get_job_details

router = APIRouter()


@router.post("/enrich-job")
def enrich_job(body: EnrichRequest):
    title = body.title.strip()
    description = body.description.strip()

    if not title:
        raise HTTPException(status_code=400, detail="Title is required")
    if len(description) < 20:
        raise HTTPException(status_code=400, detail="The description is too short to analyze")

    return get_job_details(title, description)