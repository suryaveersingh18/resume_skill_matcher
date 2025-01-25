"""
Central skill dictionary used for extracting skills from resumes and
job descriptions. Kept as a flat, lower-cased set for O(1) lookups,
plus a display-name map so badges show proper casing (e.g. "MySQL"
instead of "mysql").

To add a new skill, just add it to SKILL_DISPLAY_NAMES below --
everything else (matching, extraction) picks it up automatically.
"""

import re

# Canonical skill name -> how it should be displayed in the UI
SKILL_DISPLAY_NAMES = {
    "python": "Python",
    "java": "Java",
    "c++": "C++",
    "c#": "C#",
    "sql": "SQL",
    "mysql": "MySQL",
    "postgresql": "PostgreSQL",
    "sqlite": "SQLite",
    "mongodb": "MongoDB",
    "django": "Django",
    "flask": "Flask",
    "fastapi": "FastAPI",
    "react": "React",
    "angular": "Angular",
    "vue": "Vue.js",
    "node.js": "Node.js",
    "express": "Express",
    "docker": "Docker",
    "kubernetes": "Kubernetes",
    "git": "Git",
    "linux": "Linux",
    "aws": "AWS",
    "azure": "Azure",
    "gcp": "GCP",
    "tensorflow": "TensorFlow",
    "pytorch": "PyTorch",
    "pandas": "Pandas",
    "numpy": "NumPy",
    "scikit-learn": "Scikit-learn",
    "machine learning": "Machine Learning",
    "deep learning": "Deep Learning",
    "html": "HTML",
    "css": "CSS",
    "javascript": "JavaScript",
    "typescript": "TypeScript",
    "rest api": "REST API",
    "graphql": "GraphQL",
    "redis": "Redis",
    "rabbitmq": "RabbitMQ",
    "spark": "Spark",
    "hadoop": "Hadoop",
    # A few extra common ones for a more useful out-of-the-box matcher
    "nlp": "NLP",
    "spacy": "spaCy",
    "opencv": "OpenCV",
    "power bi": "Power BI",
    "tableau": "Tableau",
    "excel": "Excel",
    "jenkins": "Jenkins",
    "ci/cd": "CI/CD",
    "microservices": "Microservices",
    "html5": "HTML5",
    "css3": "CSS3",
    "bootstrap": "Bootstrap",
    "tailwind": "Tailwind CSS",
    "jquery": "jQuery",
    "unit testing": "Unit Testing",
    "agile": "Agile",
    "scrum": "Scrum",
}

# Sorted longest-first so multi-word skills (e.g. "machine learning")
# are matched before their substrings.
SKILL_LIST = sorted(SKILL_DISPLAY_NAMES.keys(), key=len, reverse=True)


def get_display_name(skill: str) -> str:
    """Return the canonical display name for a lower-cased skill key."""
    return SKILL_DISPLAY_NAMES.get(skill, skill.title())


def extract_skills(text: str) -> set:
    """
    Extract known skills from a block of text using word-boundary
    regex matching against the skill dictionary. Case-insensitive,
    and robust to skills separated by newlines, commas, bullets, or
    any other punctuation -- not just spaces.

    Returns a set of canonical (lower-case) skill keys.
    """
    if not text:
        return set()

    # Collapse all whitespace (newlines, tabs, multiple spaces) into
    # single spaces so multi-word skills like "rest api" match
    # regardless of how the source document wrapped them.
    normalized = re.sub(r"\s+", " ", text.lower())

    found = set()
    for skill in SKILL_LIST:
        # \b doesn't work well around "+" / "#" (c++, c#), so build a
        # boundary that tolerates common separators instead of relying
        # purely on \b for those special-character skills.
        escaped = re.escape(skill)
        pattern = r"(?<![a-z0-9])" + escaped + r"(?![a-z0-9])"
        if re.search(pattern, normalized):
            found.add(skill)

    return found
