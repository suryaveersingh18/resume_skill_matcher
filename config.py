"""
Application configuration.
Centralizes paths, limits, and constants so the rest of the app
never hardcodes them.
"""

import os

BASE_DIR = os.path.abspath(os.path.dirname(__file__))

IS_VERCEL = bool(os.environ.get("VERCEL"))
STORAGE_ROOT = "/tmp" if IS_VERCEL else BASE_DIR

UPLOAD_FOLDER = os.path.join(STORAGE_ROOT, "uploads")
REPORTS_FOLDER = os.path.join(STORAGE_ROOT, "reports")
DATABASE_PATH = os.path.join(STORAGE_ROOT, "models", "database.db")

ALLOWED_EXTENSIONS = {"pdf", "docx"}
MAX_CONTENT_LENGTH = 10 * 1024 * 1024  # 10 MB max upload size

# spaCy model used for NLP-based extraction (name / entity recognition)
SPACY_MODEL = "en_core_web_sm"

# Weights used when computing the overall score breakdown.
# Must sum to 1.0
SCORE_WEIGHTS = {
    "skills": 0.5,
    "education": 0.15,
    "experience": 0.20,
    "projects": 0.15,
}


class Config:
    SECRET_KEY = os.environ.get("SECRET_KEY", "dev-secret-key-change-in-production")
    UPLOAD_FOLDER = UPLOAD_FOLDER
    REPORTS_FOLDER = REPORTS_FOLDER
    MAX_CONTENT_LENGTH = MAX_CONTENT_LENGTH
