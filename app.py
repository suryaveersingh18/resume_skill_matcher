"""
Resume Parser and Skill Matcher - Flask backend.

Endpoints:
    POST /upload            - upload a PDF/DOCX resume
    POST /parse              - parse an uploaded resume into structured JSON
    POST /match               - match a parsed resume against a JD
    GET  /download/<filename> - download a generated JSON report
    GET  /dashboard           - list past results (for the dashboard cards)
    GET  /                    - serve the SPA frontend
"""

import os
import traceback

from flask import Flask, request, jsonify, render_template, send_from_directory
from werkzeug.utils import secure_filename

from config import Config, UPLOAD_FOLDER, REPORTS_FOLDER
from utils.helpers import (
    allowed_file,
    generate_unique_filename,
    save_json_report,
)
from parser.pdf_parser import extract_text_from_pdf
from parser.docx_parser import extract_text_from_docx
from parser.extractor import parse_resume
from matcher.scorer import compute_score_breakdown, generate_suggestions
from models.database import init_db, insert_result, get_all_results

app = Flask(__name__)
app.config.from_object(Config)

os.makedirs(UPLOAD_FOLDER, exist_ok=True)
os.makedirs(REPORTS_FOLDER, exist_ok=True)
init_db()


# ---------------------------------------------------------------------
# Frontend
# ---------------------------------------------------------------------
@app.route("/")
def index():
    return render_template("index.html")


# ---------------------------------------------------------------------
# Upload
# ---------------------------------------------------------------------
@app.route("/upload", methods=["POST"])
def upload_resume():
    if "resume" not in request.files:
        return jsonify({"success": False, "message": "No file part named 'resume' in request"}), 400

    file = request.files["resume"]

    if file.filename == "":
        return jsonify({"success": False, "message": "No file selected"}), 400

    if not allowed_file(file.filename):
        return jsonify({"success": False, "message": "Only PDF and DOCX files are allowed"}), 400

    try:
        original_name = secure_filename(file.filename)
        stored_filename = generate_unique_filename(original_name)
        filepath = os.path.join(UPLOAD_FOLDER, stored_filename)
        file.save(filepath)

        return jsonify(
            {
                "success": True,
                "message": "File uploaded successfully",
                "data": {
                    "filename": stored_filename,
                    "original_name": original_name,
                },
            }
        )
    except Exception as exc:
        return jsonify({"success": False, "message": f"Upload failed: {str(exc)}"}), 500


# ---------------------------------------------------------------------
# Parse
# ---------------------------------------------------------------------
@app.route("/parse", methods=["POST"])
def parse_resume_endpoint():
    payload = request.get_json(silent=True) or {}
    filename = payload.get("filename")

    if not filename:
        return jsonify({"success": False, "message": "'filename' is required"}), 400

    filepath = os.path.join(UPLOAD_FOLDER, secure_filename(filename))

    if not os.path.exists(filepath):
        return jsonify({"success": False, "message": "File not found. Upload it first via /upload"}), 404

    try:
        ext = filename.rsplit(".", 1)[1].lower()

        if ext == "pdf":
            raw_text = extract_text_from_pdf(filepath)
        elif ext == "docx":
            raw_text = extract_text_from_docx(filepath)
        else:
            return jsonify({"success": False, "message": "Unsupported file type"}), 400

        parsed = parse_resume(raw_text)

        return jsonify({"success": True, "message": "Resume parsed successfully", "data": parsed})

    except ValueError as ve:
        return jsonify({"success": False, "message": str(ve)}), 422
    except Exception as exc:
        traceback.print_exc()
        return jsonify({"success": False, "message": f"Parsing failed: {str(exc)}"}), 500


# ---------------------------------------------------------------------
# Match
# ---------------------------------------------------------------------
@app.route("/match", methods=["POST"])
def match_resume():
    payload = request.get_json(silent=True) or {}

    parsed_resume = payload.get("parsed_resume")
    jd_text = payload.get("job_description", "")
    resume_filename = payload.get("filename", "resume")

    if not parsed_resume:
        return jsonify({"success": False, "message": "'parsed_resume' is required (call /parse first)"}), 400

    if not jd_text or not jd_text.strip():
        return jsonify({"success": False, "message": "'job_description' text is required"}), 400

    try:
        score_breakdown = compute_score_breakdown(parsed_resume, jd_text)
        suggestions = generate_suggestions(score_breakdown, parsed_resume)

        result = {
            "score_breakdown": score_breakdown,
            "suggestions": suggestions,
        }

        # Save a JSON matching report to disk for the /download endpoint
        report_filename = save_json_report(result, prefix="match_report")

        # Persist to SQLite so the dashboard can show history
        insert_result(resume_filename, parsed_resume, score_breakdown)

        result["report_filename"] = report_filename

        return jsonify({"success": True, "message": "Matching complete", "data": result})

    except Exception as exc:
        traceback.print_exc()
        return jsonify({"success": False, "message": f"Matching failed: {str(exc)}"}), 500


# ---------------------------------------------------------------------
# Dashboard (history of past results)
# ---------------------------------------------------------------------
@app.route("/dashboard", methods=["GET"])
def dashboard():
    try:
        results = get_all_results()
        return jsonify({"success": True, "data": results})
    except Exception as exc:
        return jsonify({"success": False, "message": str(exc)}), 500


# ---------------------------------------------------------------------
# Download
# ---------------------------------------------------------------------
@app.route("/download/<path:filename>", methods=["GET"])
def download_file(filename):
    safe_name = secure_filename(filename)
    if not os.path.exists(os.path.join(REPORTS_FOLDER, safe_name)):
        return jsonify({"success": False, "message": "Report not found"}), 404
    return send_from_directory(REPORTS_FOLDER, safe_name, as_attachment=True)


# ---------------------------------------------------------------------
# Save parsed resume JSON on demand (used by the "Download Parsed JSON" button)
# ---------------------------------------------------------------------
@app.route("/save-parsed", methods=["POST"])
def save_parsed():
    payload = request.get_json(silent=True) or {}
    parsed_resume = payload.get("parsed_resume")

    if not parsed_resume:
        return jsonify({"success": False, "message": "'parsed_resume' is required"}), 400

    filename = save_json_report(parsed_resume, prefix="parsed_resume")
    return jsonify({"success": True, "data": {"report_filename": filename}})


if __name__ == "__main__":
    app.run(debug=True, host="127.0.0.1", port=5001)
