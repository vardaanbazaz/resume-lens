/**
 * The slice of the pdf.js API that core uses, as plain structural types.
 *
 * Core never imports pdf.js itself: the browser worker passes the regular build and Node (CLI,
 * tests) passes the legacy build. Both satisfy these interfaces. Declaring them here avoids the
 * two builds' class types (which carry private fields) being treated as incompatible.
 */

export interface PdfTextItem {
  str: string;
  transform: number[];
  width: number;
  height: number;
  fontName: string;
  hasEOL: boolean;
}

export interface PdfTextMarkedContent {
  type: string;
}

export interface PdfTextContent {
  items: Array<PdfTextItem | PdfTextMarkedContent>;
}

export interface PdfOperatorList {
  fnArray: number[];
}

export interface PdfObjs {
  has(objId: string): boolean;
  get(objId: string): unknown;
}

export interface PdfPage {
  view: number[];
  rotate: number;
  getTextContent(params?: { includeMarkedContent?: boolean }): Promise<PdfTextContent>;
  getOperatorList(): Promise<PdfOperatorList>;
  /** Annotation data parsed from the page dictionary (in memory; nothing is fetched). */
  getAnnotations(params?: { intent?: string }): Promise<unknown[]>;
  commonObjs: PdfObjs;
  cleanup(): boolean;
}

export interface PdfDocument {
  numPages: number;
  getPage(pageNumber: number): Promise<PdfPage>;
}

export interface PdfLoadingTask {
  promise: Promise<PdfDocument>;
  destroy(): Promise<void>;
}

export interface PdfDocumentParams {
  data: Uint8Array;
  isEvalSupported: boolean;
  useWorkerFetch: boolean;
  fontExtraProperties: boolean;
  disableFontFace: boolean;
  stopAtErrors: boolean;
  verbosity: number;
}

export interface PdfjsLib {
  getDocument(params: PdfDocumentParams): PdfLoadingTask;
  OPS: Record<string, number>;
}
