"""
DOCX text extraction using python-docx.
"""

import docx


def extract_text_from_docx(filepath: str) -> str:
    """
    Extract all text content from a DOCX file, including paragraphs
    and table cells (resumes often use tables for layout).
    """
    document = docx.Document(filepath)
    text_chunks = []

    for para in document.paragraphs:
        if para.text.strip():
            text_chunks.append(para.text)

    for table in document.tables:
        for row in table.rows:
            for cell in row.cells:
                if cell.text.strip():
                    text_chunks.append(cell.text)

    full_text = "\n".join(text_chunks).strip()

    if not full_text:
        raise ValueError("No extractable text found in DOCX file.")

    return full_text
