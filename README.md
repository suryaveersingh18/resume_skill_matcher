# Resume Parser & Skill Matcher

A recruiter-facing tool that parses resumes (PDF/DOCX), matches them
against a job description, and produces a scored breakdown with
matched/missing/extra skills and improvement suggestions.

**Stack:** Flask + SQLite + pdfplumber + python-docx + spaCy + scikit-learn (backend), vanilla HTML/CSS/JS (frontend, no frameworks).

## Setup

```bash
cd resume_skill_matcher
python3 -m venv venv
source venv/bin/activate        # on Windows: venv\Scripts\activate

pip install -r requirements.txt
python -m spacy download en_core_web_sm

python app.py
```

Then open **http://localhost:5000** in your browser.

## How it works

1. Drop a PDF or DOCX resume into the upload zone.
2. Paste a job description.
3. Click **Match Resume**.
4. See the overall score ring, breakdown by Skills / Education /
   Experience / Projects, matched/missing/extra skill badges, and
   tailored suggestions.
5. Download the parsed resume JSON or the full match report JSON.
6. Click **History** (top right) to see past matches — stored in a
   local SQLite database (`models/database.db`, created on first run).

## Extending the skill dictionary

Add new skills in `matcher/skills.py` inside `SKILL_DISPLAY_NAMES`
(key = lowercase match term, value = how it should be displayed).
No other code changes are needed — extraction and matching pick it
up automatically.

## API Endpoints

| Method | Endpoint              | Purpose                                  |
|--------|------------------------|-------------------------------------------|
| POST   | `/upload`              | Upload a resume file                     |
| POST   | `/parse`               | Parse an uploaded resume into JSON        |
| POST   | `/match`               | Match a parsed resume against a JD        |
| GET    | `/dashboard`           | List past match results                  |
| GET    | `/download/<filename>` | Download a generated JSON report          |

## Notes

- Scanned/image-only PDFs without a text layer can't be parsed (no OCR
  in this version) — you'll get a clear error message if that happens.
- The skills score blends exact skill-dictionary matches (70%) with
  TF-IDF cosine text similarity (30%), so wording differences are
  accounted for without letting them mask a missing hard requirement.
