from typing import Literal
from pydantic import BaseModel


class EmbedRequest(BaseModel):
    text: str
    kind: Literal["document", "query"] = "document"


class EnrichRequest(BaseModel):
    title: str
    description: str


# The names match the fields we will store in MongoDB
class JobDetails(BaseModel):
    skills: list[str]
    experienceLevel: str
    minYearsExperience: int
    jobType: str
    workMode: str
    summary: str

class MatchRequest(BaseModel):
    resumeText: str
    resumeEmbedding: list[float]
    jobEmbedding: list[float]
    jobSkills: list[str] = []