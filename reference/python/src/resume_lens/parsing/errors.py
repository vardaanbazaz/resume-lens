"""Parser errors. Messages are fixed strings and never contain document content."""

from __future__ import annotations


class ParseError(Exception):
    code = "invalid_pdf"
    message = "The file could not be read as a PDF."

    def __init__(self) -> None:
        super().__init__(self.message)


class NotAPDFError(ParseError):
    code = "not_a_pdf"
    message = "The file is not a PDF."


class EncryptedPDFError(ParseError):
    code = "encrypted_pdf"
    message = "Encrypted or password-protected PDFs are not supported."


class InvalidPDFError(ParseError):
    code = "invalid_pdf"
    message = "The file could not be read as a PDF."


class TooManyPagesError(ParseError):
    code = "too_many_pages"
    message = "The PDF has more pages than allowed."


class EmptyPDFError(ParseError):
    code = "empty_pdf"
    message = "The PDF has no pages."
