"""
Text-similarity utilities using TF-IDF + Cosine Similarity.
Used as a secondary signal alongside exact skill-dictionary matching,
so the matcher isn't fooled by wording differences between a resume
and a job description.
"""

from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity


def compute_text_similarity(text_a: str, text_b: str) -> float:
    """
    Compute cosine similarity between two texts using TF-IDF vectors.
    Returns a float between 0 and 1 (0 = no overlap, 1 = identical).
    """
    text_a = (text_a or "").strip()
    text_b = (text_b or "").strip()

    if not text_a or not text_b:
        return 0.0

    try:
        vectorizer = TfidfVectorizer(stop_words="english")
        tfidf_matrix = vectorizer.fit_transform([text_a, text_b])
        score = cosine_similarity(tfidf_matrix[0:1], tfidf_matrix[1:2])[0][0]
        return round(float(score), 4)
    except ValueError:
        # Happens if, after removing stopwords, one document is empty
        return 0.0


def compute_skill_set_similarity(resume_skills: set, jd_skills: set) -> float:
    """
    Compute a simple overlap-based similarity between two skill sets
    (Jaccard-style, but weighted toward JD coverage since that's what
    recruiters care about: "does the candidate cover what we asked for").
    """
    if not jd_skills:
        return 0.0

    matched = resume_skills.intersection(jd_skills)
    return round(len(matched) / len(jd_skills), 4)
