"""
SQLite persistence layer for the dashboard: stores one row per
parsed + matched resume so the dashboard can list past results.
"""
import os
import sqlite3
import json
from datetime import datetime

from config import DATABASE_PATH


def get_connection():
    db_path = DATABASE_PATH or "/tmp/resumes.db"
    parent_dir = os.path.dirname(db_path)
    if parent_dir:
        os.makedirs(parent_dir, exist_ok=True)
    conn = sqlite3.connect(DATABASE_PATH)
    conn.row_factory = sqlite3.Row
    return conn


def init_db():
    """Create the resumes table if it doesn't already exist."""
    conn = get_connection()
    cursor = conn.cursor()
    cursor.execute(
        """
        CREATE TABLE IF NOT EXISTS resumes (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            resume_filename TEXT NOT NULL,
            candidate_name TEXT,
            candidate_email TEXT,
            overall_score REAL,
            matched_skills TEXT,
            missing_skills TEXT,
            parsed_json TEXT,
            match_json TEXT,
            created_at TEXT NOT NULL
        )
        """
    )
    conn.commit()
    conn.close()


def insert_result(resume_filename: str, parsed_resume: dict, score_breakdown: dict) -> int:
    conn = get_connection()
    cursor = conn.cursor()
    cursor.execute(
        """
        INSERT INTO resumes (
            resume_filename, candidate_name, candidate_email,
            overall_score, matched_skills, missing_skills,
            parsed_json, match_json, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        """,
        (
            resume_filename,
            parsed_resume.get("name", "Unknown"),
            parsed_resume.get("email", ""),
            score_breakdown.get("overall_match", 0),
            json.dumps(score_breakdown.get("matched_skills", [])),
            json.dumps(score_breakdown.get("missing_skills", [])),
            json.dumps(parsed_resume),
            json.dumps(score_breakdown),
            datetime.now().isoformat(),
        ),
    )
    conn.commit()
    record_id = cursor.lastrowid
    conn.close()
    return record_id


def get_all_results() -> list:
    conn = get_connection()
    cursor = conn.cursor()
    cursor.execute("SELECT * FROM resumes ORDER BY created_at DESC")
    rows = cursor.fetchall()
    conn.close()

    results = []
    for row in rows:
        results.append(
            {
                "id": row["id"],
                "resume_filename": row["resume_filename"],
                "candidate_name": row["candidate_name"],
                "candidate_email": row["candidate_email"],
                "overall_score": row["overall_score"],
                "matched_skills": json.loads(row["matched_skills"] or "[]"),
                "missing_skills": json.loads(row["missing_skills"] or "[]"),
                "created_at": row["created_at"],
            }
        )
    return results
