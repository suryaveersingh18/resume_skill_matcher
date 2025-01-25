"""
Small reusable helper functions shared across the app.
"""

import os
import json
import uuid
from datetime import datetime

from config import ALLOWED_EXTENSIONS, REPORTS_FOLDER


def allowed_file(filename: str) -> bool:
    """Check whether the uploaded file has an allowed extension."""
    return "." in filename and filename.rsplit(".", 1)[1].lower() in ALLOWED_EXTENSIONS


def get_file_extension(filename: str) -> str:
    return filename.rsplit(".", 1)[1].lower() if "." in filename else ""


def generate_unique_filename(original_filename: str) -> str:
    """Generate a collision-safe filename while preserving the extension."""
    ext = get_file_extension(original_filename)
    unique_id = uuid.uuid4().hex[:12]
    timestamp = datetime.now().strftime("%Y%m%d%H%M%S")
    return f"{timestamp}_{unique_id}.{ext}"


def save_json_report(data: dict, prefix: str) -> str:
    """
    Save a dict as a JSON file inside the reports/ folder.
    Returns the filename (not full path) so it can be used in a
    /download/<filename> URL.
    """
    os.makedirs(REPORTS_FOLDER, exist_ok=True)
    filename = f"{prefix}_{uuid.uuid4().hex[:10]}.json"
    filepath = os.path.join(REPORTS_FOLDER, filename)

    with open(filepath, "w", encoding="utf-8") as f:
        json.dump(data, f, indent=2, ensure_ascii=False)

    return filename


def success_response(data: dict, message: str = "Success"):
    return {"success": True, "message": message, "data": data}


def error_response(message: str, status_code: int = 400):
    return {"success": False, "message": message}, status_code
