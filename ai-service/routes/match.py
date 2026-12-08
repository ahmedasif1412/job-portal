from fastapi import APIRouter, HTTPException
from schemas import MatchRequest
from services.match_service import calculate_match

router = APIRouter()


@router.post("/match")
def match(request: MatchRequest):
    if len(request.resumeEmbedding) == 0 or len(request.jobEmbedding) == 0:
        raise HTTPException(status_code=400, detail="Both embeddings are required")

    if len(request.resumeEmbedding) != len(request.jobEmbedding):
        raise HTTPException(
            status_code=400,
            detail="The embeddings have different sizes. They must come from the same model",
        )

    return calculate_match(
        request.resumeText,
        request.resumeEmbedding,
        request.jobEmbedding,
        request.jobSkills,
    )