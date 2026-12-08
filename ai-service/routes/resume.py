from fastapi import APIRouter, UploadFile, File, HTTPException
from services.pdf_service import extract_text

router = APIRouter()

MAX_SIZE = 5 * 1024 * 1024  # 5 MB


@router.post("/extract-resume")
async def extract_resume(file: UploadFile = File(...)):
    file_bytes = await file.read()

    if len(file_bytes) > MAX_SIZE:
        raise HTTPException(status_code=400, detail="The file is too large. Maximum size is 5 MB")

    # every real PDF starts with these 4 bytes
    if not file_bytes.startswith(b"%PDF"):
        raise HTTPException(status_code=400, detail="Only PDF files are allowed")

    text, pages = extract_text(file_bytes)
    return {"text": text, "pages": pages, "characters": len(text)}