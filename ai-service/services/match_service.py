import math
import re

# The raw similarity of two embeddings usually sits in a narrow band:
# about 0.40 for unrelated texts and about 0.85 for very similar ones.
# We stretch that band to 0-100. These two numbers are a first guess,
# change them after looking at real scores.
LOW = 0.40
HIGH = 0.85

SEMANTIC_WEIGHT = 0.7
SKILL_WEIGHT = 0.3


def cosine_similarity(a, b):
    dot = sum(x * y for x, y in zip(a, b))
    length_a = math.sqrt(sum(x * x for x in a))
    length_b = math.sqrt(sum(y * y for y in b))

    if length_a == 0 or length_b == 0:
        return 0.0

    return dot / (length_a * length_b)


def semantic_score(resume_embedding, job_embedding):
    cosine = cosine_similarity(resume_embedding, job_embedding)
    stretched = (cosine - LOW) / (HIGH - LOW)
    stretched = max(0, min(1, stretched))  # keep it between 0 and 1
    return round(stretched * 100)


def find_skills(resume_text, job_skills):
    text = resume_text.lower()
    matched = []
    missing = []

    for skill in job_skills:
        # whole-word match: "java" must not match inside "javascript"
        pattern = r"(?<![a-z0-9])" + re.escape(skill.lower()) + r"(?![a-z0-9])"
        if re.search(pattern, text):
            matched.append(skill)
        else:
            missing.append(skill)

    return matched, missing


def calculate_match(resume_text, resume_embedding, job_embedding, job_skills):
    semantic = semantic_score(resume_embedding, job_embedding)
    matched, missing = find_skills(resume_text, job_skills)

    # no skills known for this job, so the score is meaning only
    if len(job_skills) == 0:
        return {
            "score": semantic,
            "semanticScore": semantic,
            "skillScore": None,
            "matchedSkills": [],
            "missingSkills": [],
        }

    skill = round(len(matched) / len(job_skills) * 100)
    score = round(SEMANTIC_WEIGHT * semantic + SKILL_WEIGHT * skill)

    return {
        "score": score,
        "semanticScore": semantic,
        "skillScore": skill,
        "matchedSkills": matched,
        "missingSkills": missing,
    }