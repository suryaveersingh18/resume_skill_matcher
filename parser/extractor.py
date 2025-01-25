"""
Resume information extraction: Name, Email, Phone, Skills, Education,
Experience, Projects, Certifications.

Uses spaCy for name detection (NER) and section-header-based regex
splitting for the structured sections, since resumes vary wildly in
layout and a pure-NER approach struggles with section content.
"""

import re
import spacy
from functools import lru_cache

from matcher.skills import extract_skills, get_display_name
from config import SPACY_MODEL

EMAIL_REGEX = re.compile(r"[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}")
PHONE_REGEX = re.compile(
    r"(\+?\d{1,3}[-.\s]?)?(\(?\d{3,4}\)?[-.\s]?)?\d{3}[-.\s]?\d{3,4}[-.\s]?\d{0,4}"
)

# Section headers commonly found in resumes, mapped to canonical keys.
SECTION_HEADERS = {
    "education": ["education", "academic background", "academics", "qualification"],
    "experience": [
        "experience", "work experience", "professional experience",
        "employment history", "internship", "internships", "work history",
    ],
    "projects": ["projects", "academic projects", "personal projects", "key projects"],
    "certifications": [
        "certifications", "certificates", "licenses", "courses",
        "certification", "training",
    ],
    "skills": ["skills", "technical skills", "core competencies", "key skills"],
}


@lru_cache(maxsize=1)
def _load_nlp():
    """
    Load the spaCy model once and cache it. If the model isn't
    installed, fall back to a blank English pipeline so name
    extraction degrades gracefully instead of crashing the app.
    """
    try:
        return spacy.load(SPACY_MODEL)
    except OSError:
        return spacy.blank("en")


def extract_email(text: str) -> str:
    match = EMAIL_REGEX.search(text)
    return match.group(0) if match else ""


def extract_phone(text: str) -> str:
    for match in PHONE_REGEX.finditer(text):
        candidate = match.group(0).strip()
        digits = re.sub(r"\D", "", candidate)
        if 9 <= len(digits) <= 13:
            return candidate.strip()
    return ""


def extract_name(text: str) -> str:
    """
    Extract candidate name using spaCy NER on the top portion of the
    resume (names are almost always at the very top).
    """
    nlp = _load_nlp()
    header_text = "\n".join(text.strip().split("\n")[:5])

    if "ents" in nlp.pipe_names or nlp.has_pipe("ner"):
        doc = nlp(header_text)
        for ent in doc.ents:
            if ent.label_ == "PERSON":
                return ent.text.strip()

    # Fallback: assume the first non-empty line that looks like a
    # name (no digits, no @ symbol, short line) is the candidate name.
    for line in text.strip().split("\n")[:5]:
        line = line.strip()
        if line and not any(ch.isdigit() for ch in line) and "@" not in line and len(line.split()) <= 5:
            return line

    return "Unknown"


def _split_into_sections(text: str) -> dict:
    """
    Split resume text into sections based on common header keywords.
    Returns a dict of canonical section name -> section text.
    """
    lines = text.split("\n")
    sections = {key: "" for key in SECTION_HEADERS}
    current_section = None
    buffer = []

    def flush():
        if current_section and buffer:
            sections[current_section] += "\n".join(buffer).strip() + "\n"

    for line in lines:
        stripped = line.strip().lower().rstrip(":")
        matched_section = None

        for section_key, headers in SECTION_HEADERS.items():
            if stripped in headers or (
                len(stripped.split()) <= 4 and any(stripped == h for h in headers)
            ):
                matched_section = section_key
                break

        if matched_section:
            flush()
            current_section = matched_section
            buffer = []
        else:
            if current_section:
                buffer.append(line)

    flush()
    return {k: v.strip() for k, v in sections.items()}


def parse_resume(text: str) -> dict:
    """
    Main entry point: parse raw resume text into a structured dict.
    """
    sections = _split_into_sections(text)
    detected_skills = extract_skills(text)

    return {
        "name": extract_name(text),
        "email": extract_email(text),
        "phone": extract_phone(text),
        "skills": sorted(get_display_name(s) for s in detected_skills),
        "education": sections.get("education", ""),
        "experience": sections.get("experience", ""),
        "projects": sections.get("projects", ""),
        "certifications": sections.get("certifications", ""),
        "raw_text": text,
    }
