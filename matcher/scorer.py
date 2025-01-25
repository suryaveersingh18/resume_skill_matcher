"""
Scoring engine: combines exact skill matching with TF-IDF cosine
similarity to produce a full score breakdown (Skills / Education /
Experience / Projects / Overall), plus actionable resume suggestions.
"""

from matcher.skills import extract_skills, get_display_name
from matcher.similarity import compute_text_similarity, compute_skill_set_similarity
from config import SCORE_WEIGHTS


def match_skills(resume_text: str, jd_text: str) -> dict:
    """
    Compare resume skills against JD skills using exact dictionary
    matching, refined with a cosine-similarity confidence score.
    """
    resume_skills = extract_skills(resume_text)
    jd_skills = extract_skills(jd_text)

    matched = resume_skills.intersection(jd_skills)
    missing = jd_skills.difference(resume_skills)
    extra = resume_skills.difference(jd_skills)

    exact_match_pct = (len(matched) / len(jd_skills) * 100) if jd_skills else 0.0
    similarity_pct = compute_text_similarity(resume_text, jd_text) * 100

    # Blend exact skill coverage (70%) with overall text similarity (30%)
    # so wording/context still counts, without letting it override
    # actual missing hard requirements.
    skills_score = round((exact_match_pct * 0.7) + (similarity_pct * 0.3), 1)

    return {
        "matched_skills": sorted(get_display_name(s) for s in matched),
        "missing_skills": sorted(get_display_name(s) for s in missing),
        "extra_skills": sorted(get_display_name(s) for s in extra),
        "skills_score": min(skills_score, 100.0),
        "text_similarity": round(similarity_pct, 1),
        "resume_skill_count": len(resume_skills),
        "jd_skill_count": len(jd_skills),
    }


def score_section(section_text: str, min_expected_len: int = 40) -> float:
    """
    Heuristic scorer for a resume section (education / experience /
    projects) based on presence and content richness, since there's
    no JD-side equivalent to directly compare against.
    """
    if not section_text or not section_text.strip():
        return 0.0

    length = len(section_text.strip())
    # Score scales with content length up to a saturation point,
    # rewarding detail without over-rewarding sheer word count.
    score = min((length / min_expected_len) * 60, 100)
    return round(score, 1)


def compute_score_breakdown(parsed_resume: dict, jd_text: str) -> dict:
    """
    Build the full score breakdown shown on the dashboard:
    Overall Match, Skills, Education, Experience, Projects.
    """
    resume_text = parsed_resume.get("raw_text", "")

    skills_result = match_skills(resume_text, jd_text)

    education_score = score_section(parsed_resume.get("education", ""), min_expected_len=60)
    experience_score = score_section(parsed_resume.get("experience", ""), min_expected_len=120)
    projects_score = score_section(parsed_resume.get("projects", ""), min_expected_len=80)

    overall = (
        skills_result["skills_score"] * SCORE_WEIGHTS["skills"]
        + education_score * SCORE_WEIGHTS["education"]
        + experience_score * SCORE_WEIGHTS["experience"]
        + projects_score * SCORE_WEIGHTS["projects"]
    )

    return {
        "overall_match": round(overall, 1),
        "skills": skills_result["skills_score"],
        "education": education_score,
        "experience": experience_score,
        "projects": projects_score,
        "matched_skills": skills_result["matched_skills"],
        "missing_skills": skills_result["missing_skills"],
        "extra_skills": skills_result["extra_skills"],
        "text_similarity": skills_result["text_similarity"],
    }


def generate_suggestions(score_breakdown: dict, parsed_resume: dict) -> list:
    """
    Generate actionable, human-readable resume improvement suggestions
    based on the score breakdown and missing skills.
    """
    suggestions = []

    missing = score_breakdown.get("missing_skills", [])
    for skill in missing[:5]:
        suggestions.append(f"Add {skill} if you have experience with it")

    if score_breakdown.get("experience", 0) < 60:
        suggestions.append("Include measurable achievements in your experience section (e.g. numbers, %, scale)")

    if score_breakdown.get("projects", 0) < 60:
        suggestions.append("Improve project descriptions with more technical detail and outcomes")

    if not parsed_resume.get("certifications"):
        suggestions.append("Consider adding relevant certifications to strengthen your profile")

    cloud_skills = {"aws", "azure", "gcp"}
    resume_skill_keys = extract_skills(parsed_resume.get("raw_text", ""))
    if not cloud_skills.intersection(resume_skill_keys):
        suggestions.append("Add cloud technologies (AWS, Azure, or GCP) to stay competitive")

    if "rest api" not in resume_skill_keys:
        suggestions.append("Mention REST API experience explicitly if applicable")

    if not suggestions:
        suggestions.append("Great match! Consider tailoring your summary to mirror the JD's exact terminology")

    return suggestions[:8]
