from io import BytesIO
from fastapi import HTTPException
from pypdf import PdfReader

MAX_PAGES = 10
MAX_TEXT_CHARS = 15000


def extract_text(file_bytes):
    try:
        reader = PdfReader(BytesIO(file_bytes))
    except Exception:
        raise HTTPException(status_code=400, detail="This file could not be read as a PDF")

    if reader.is_encrypted:
        raise HTTPException(status_code=400, detail="Password-protected PDFs are not supported")

    if len(reader.pages) > MAX_PAGES:
        raise HTTPException(
            status_code=400,
            detail=f"The PDF has more than {MAX_PAGES} pages. Please upload a shorter resume",
        )

    text = ""
    try:
        for page in reader.pages:
            page_text = page.extract_text() or ""
            text = text + page_text + "\n"
    except Exception:
        raise HTTPException(status_code=400, detail="Could not read the text inside this PDF")

    text = " ".join(text.split())
    if len(text) < 50:
        raise HTTPException(
            status_code=400,
            detail="No readable text found. Scanned or image-only PDFs are not supported",
        )

    return text[:MAX_TEXT_CHARS], len(reader.pages)