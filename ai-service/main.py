from fastapi import FastAPI, Depends
from auth import check_key
from routes import health, embed, resume, job, match

app = FastAPI(title="Job Portal AI Service")

app.include_router(health.router)
app.include_router(embed.router, dependencies=[Depends(check_key)])
app.include_router(resume.router, dependencies=[Depends(check_key)])
app.include_router(job.router, dependencies=[Depends(check_key)])
app.include_router(match.router, dependencies=[Depends(check_key)])