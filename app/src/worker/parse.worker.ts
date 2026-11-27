/**
 * Web Worker wrapper around core. Receives PDF bytes, returns a ParsedDocument or a typed
 * error code. Nothing leaves the browser.
 *
 * pdf.js normally spawns its own worker from a URL. Instead, its worker module is imported here
 * and exposed as globalThis.pdfjsWorker, which makes pdf.js run it in this thread (its "fake
 * worker" mode): no nested worker, no extra script fetch.
 *
 * The legacy build is used on purpose: the pdf.js v6 modern build relies on very new built-ins
 * (Promise.try, Uint8Array.prototype.toHex, Map.prototype.getOrInsertComputed) that many
 * current browsers lack. The legacy build polyfills them.
 */

import * as pdfjs from "pdfjs-dist/legacy/build/pdf.mjs";
import * as pdfjsWorker from "pdfjs-dist/legacy/build/pdf.worker.min.mjs";
import { isParseError, type ParsedDocument, type ParseErrorCode, parsePdf } from "../core/index";

(globalThis as { pdfjsWorker?: unknown }).pdfjsWorker = pdfjsWorker;

export type WorkerRequest = { id: number; bytes: Uint8Array };
export type WorkerResponse =
  | { id: number; ok: true; result: ParsedDocument }
  | { id: number; ok: false; code: ParseErrorCode | "internal"; message: string };

self.onmessage = async (event: MessageEvent<WorkerRequest>) => {
  const { id, bytes } = event.data;
  let response: WorkerResponse;
  try {
    response = { id, ok: true, result: await parsePdf(bytes, pdfjs) };
  } catch (err) {
    response = isParseError(err)
      ? { id, ok: false, code: err.code, message: err.message }
      : { id, ok: false, code: "internal", message: "The PDF could not be parsed." };
  }
  self.postMessage(response);
};
