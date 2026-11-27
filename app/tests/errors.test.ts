import { describe, expect, it } from "vitest";
import { MAX_BYTES, ParseError } from "../src/core/errors";
import { parsePdf } from "../src/core/parse";
import { fixture, pdfjs } from "./helpers";

async function errorCode(bytes: Uint8Array): Promise<string> {
  try {
    await parsePdf(bytes, pdfjs);
  } catch (err) {
    expect(err).toBeInstanceOf(ParseError);
    return (err as ParseError).code;
  }
  throw new Error("expected a ParseError");
}

const enc = new TextEncoder();

describe("limits and errors", () => {
  it("rejects an empty file", async () => {
    expect(await errorCode(new Uint8Array())).toBe("empty");
  });

  it("rejects non-PDF bytes by magic number", async () => {
    expect(await errorCode(enc.encode("PK\u0003\u0004 not a pdf at all"))).toBe("not_pdf");
    expect(await errorCode(enc.encode("<html><body>hello</body></html>"))).toBe("not_pdf");
  });

  it("rejects files over the size limit before parsing", async () => {
    const big = new Uint8Array(MAX_BYTES + 1);
    big.set(enc.encode("%PDF-1.7\n"));
    expect(await errorCode(big)).toBe("too_large");
  });

  it("rejects more than five pages", async () => {
    expect(await errorCode(fixture("six_pages.pdf"))).toBe("too_many_pages");
  });

  it("rejects password-protected PDFs", async () => {
    expect(await errorCode(fixture("encrypted.pdf"))).toBe("encrypted");
  });

  it("rejects corrupt PDFs with a fixed message", async () => {
    const bytes = enc.encode("%PDF-1.7\nthis is not really a pdf body\n%%EOF\n");
    expect(await errorCode(bytes)).toBe("invalid_pdf");
  });

  it("uses fixed messages that carry no file content", async () => {
    try {
      await parsePdf(enc.encode("%PDF-1.7\nsecret-looking-content\n"), pdfjs);
    } catch (err) {
      expect((err as Error).message).toBe("The PDF could not be read.");
    }
  });

  it("does not detach or modify the caller's buffer", async () => {
    const bytes = fixture("single_column.pdf");
    const copy = bytes.slice();
    await parsePdf(bytes, pdfjs);
    expect(bytes.byteLength).toBe(copy.byteLength);
    expect(bytes).toEqual(copy);
  });
});
