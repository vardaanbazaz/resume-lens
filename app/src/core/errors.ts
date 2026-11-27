/**
 * Typed parse errors with fixed, user-safe messages. Messages never include text from the
 * file or from the underlying PDF library.
 */

export const MAX_BYTES = 10 * 1024 * 1024;
export const MAX_PAGES = 5;

export type ParseErrorCode =
  | "empty"
  | "not_pdf"
  | "too_large"
  | "too_many_pages"
  | "encrypted"
  | "invalid_pdf";

const MESSAGES: Record<ParseErrorCode, string> = {
  empty: "The file is empty.",
  not_pdf: "The file is not a PDF.",
  too_large: `The file is larger than ${MAX_BYTES / (1024 * 1024)} MB.`,
  too_many_pages: `The PDF has more than ${MAX_PAGES} pages.`,
  encrypted: "The PDF is password-protected.",
  invalid_pdf: "The PDF could not be read.",
};

export class ParseError extends Error {
  readonly code: ParseErrorCode;

  constructor(code: ParseErrorCode) {
    super(MESSAGES[code]);
    this.name = "ParseError";
    this.code = code;
  }
}

export function isParseError(value: unknown): value is ParseError {
  return value instanceof ParseError;
}
