from fastapi import Header, HTTPException
from config import AI_SERVICE_KEY


def check_key(x_internal_key: str = Header(default=None)):
    if x_internal_key != AI_SERVICE_KEY:
        raise HTTPException(status_code=401, detail="Invalid or missing internal key")