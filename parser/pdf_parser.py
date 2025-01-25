"""
PDF text extraction using pdfplumber.
"""

import pdfplumber


def extract_text_from_pdf(filepath: str) -> str:
    """
    Extract all text content from a PDF file, page by page.
    Raises a ValueError if no extractable text is found (e.g. a
    scanned/image-only PDF with no OCR layer).
    """
    text_chunks = []

    with pdfplumber.open(filepath) as pdf:
        for page in pdf.pages:
            page_text = page.extract_text()
            if page_text:
                text_chunks.append(page_text)

    full_text = "\n".join(text_chunks).strip()

    if not full_text:
        raise ValueError(
            "No extractable text found in PDF. It may be a scanned "
            "image without an OCR text layer."
        )

    return full_text
