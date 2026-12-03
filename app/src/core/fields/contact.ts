/**
 * Contact details: email, phone and profile links. Looked for in the header section (the lines
 * before the first heading) and in the link annotations that overlap those lines, so a
 * project's repository link never takes the GitHub slot.
 */

import type { Contact, ContactLink, Line, LinkAnnotation, LinkKind } from "../models";

const EMAIL_RE = /(?<![\w.+-])[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}(?![\w-])/g;
/** Spaces only (no newlines): a number must never merge with digits on another line. */
const PHONE_CANDIDATE_RE = /(?<![\w+])\+?\(?\d[\d \t().·•∙‧-]{7,}\d(?![\w])/g;
const YEAR_TOKEN_RE = /^(?:19|20)\d{2}$/;

export function findEmail(text: string): string | null {
  const m = text.match(EMAIL_RE);
  return m?.[0]?.replace(/\.$/, "") ?? null;
}

function validPhone(candidate: string): boolean {
  const digits = candidate.replace(/\D/g, "");
  if (digits.length < 10 || digits.length > 13) return false;
  const groups = candidate.match(/\d+/g) ?? [];
  // Date shapes: "2019 - 2023", "05/2021 - 08/2023", "01.2020 - 12.2022".
  if (groups.some((g) => YEAR_TOKEN_RE.test(g)) && groups.every((g) => g.length <= 4)) {
    if (groups.filter((g) => YEAR_TOKEN_RE.test(g)).length >= 2) return false;
    if (/\d\s*[/.]\s*(?:19|20)\d{2}/.test(candidate)) return false;
  }
  if (/\d\.\d{1,2}\s*\/\s*\d/.test(candidate)) return false; // a score like "9.1/10"
  return true;
}

/**
 * First phone number on a single line, as digits with a leading "+" when written with one.
 * India ("+91 12345 06789", "012345 06789") and US ("+1 (555) 010-0123", "555.010.0123")
 * layouts are covered by the same digit-group pattern.
 */
export function findPhone(lineText: string): string | null {
  for (const m of lineText.matchAll(PHONE_CANDIDATE_RE)) {
    const cand = m[0].trim().replace(/[.-]+$/, "");
    if (!validPhone(cand)) continue;
    const digits = cand.replace(/\D/g, "");
    return cand.startsWith("+") ? `+${digits}` : digits;
  }
  return null;
}

const TLDS = "com|in|io|dev|org|net|me|app|ai|co|tech|site|xyz|page|info|codes|blog";
const TEXT_URL_RE = new RegExp(
  `(?:https?:\\/\\/|www\\.)[^\\s,;|<>"'()]+|(?<![@\\w.-])(?:[a-z0-9-]+\\.)+(?:${TLDS})(?![a-z0-9-])(?:\\/[^\\s,;|<>"'()]*)?`,
  "giu",
);

/** "LinkedIn: /in/handle": a profile path without its domain. */
const LINKEDIN_PATH_RE = /(?<![\w/.])\/in\/[\w%-]+/g;

/** URLs written in the text (emails excluded), as written. */
export function findTextUrls(text: string): string[] {
  const withoutEmails = text.replace(EMAIL_RE, " ");
  const out: string[] = [];
  for (const m of withoutEmails.matchAll(TEXT_URL_RE)) {
    const url = m[0].replace(/[.,;:]+$/, "");
    if (/[a-z]/i.test(url)) out.push(url);
  }
  for (const m of withoutEmails.matchAll(LINKEDIN_PATH_RE)) out.push(`linkedin.com${m[0]}`);
  return out;
}

const PORTFOLIO_LABEL_RE = /portfolio|web\s?site|personal|blog|home\s?page/i;
const PORTFOLIO_HOST_RE = /\.(github\.io|vercel\.app|netlify\.app|pages\.dev|carrd\.co)$/i;

function hostOf(url: string): string {
  return (
    url
      .replace(/^[a-z]+:\/\//i, "")
      .replace(/^www\./i, "")
      .split(/[/?#]/)[0]
      ?.toLowerCase() ?? ""
  );
}

export function classifyLink(url: string, label: string): LinkKind {
  const host = hostOf(url);
  if (host === "linkedin.com" || host.endsWith(".linkedin.com")) return "linkedin";
  if (host === "github.com") return "github";
  if (PORTFOLIO_HOST_RE.test(host) || PORTFOLIO_LABEL_RE.test(label)) return "portfolio";
  return "other";
}

function linkKey(url: string): string {
  return url
    .toLowerCase()
    .replace(/^[a-z]+:\/\//, "")
    .replace(/^www\./, "")
    .replace(/\/+$/, "");
}

function withScheme(url: string): string {
  return /^[a-z]+:\/\//i.test(url) ? url : `https://${url}`;
}

function overlaps(a: LinkAnnotation, line: Line): boolean {
  if (a.page !== line.page) return false;
  const v = Math.min(a.rect.bottom, line.bottom) - Math.max(a.rect.top, line.top);
  const h = Math.min(a.rect.x1, line.x1) - Math.max(a.rect.x0, line.x0);
  return v > 0 && h > 0;
}

/** Contact details from the header lines and the annotations overlapping them. */
export function extractContact(
  headerLines: Line[],
  allLines: Line[],
  annotations: LinkAnnotation[],
): Contact {
  let email: string | null = null;
  let phone: string | null = null;
  const links: ContactLink[] = [];
  const seen = new Map<string, ContactLink>();
  const add = (link: ContactLink) => {
    const key = linkKey(link.url);
    const prev = seen.get(key);
    if (prev) {
      // The same target written as text and as an annotation: keep the full annotation URL.
      if (link.source === "annotation") prev.url = link.url;
      return;
    }
    seen.set(key, link);
    links.push(link);
  };

  for (const line of headerLines) {
    email ??= findEmail(line.text);
    phone ??= findPhone(line.text);
  }
  const headerAnnotations = annotations.filter((a) => headerLines.some((l) => overlaps(a, l)));
  for (const a of headerAnnotations) {
    if (/^mailto:/i.test(a.url)) {
      email ??= findEmail(decodeURIComponent(a.url.slice(7).split("?")[0] ?? ""));
      continue;
    }
    add({ kind: classifyLink(a.url, a.label), url: a.url, label: a.label, source: "annotation" });
  }
  for (const line of headerLines) {
    for (const raw of findTextUrls(line.text)) {
      add({ kind: classifyLink(raw, raw), url: withScheme(raw), label: raw, source: "text" });
    }
  }
  // An email is unambiguous, so it may also come from anywhere else in the document.
  if (email === null) {
    for (const line of allLines) {
      email = findEmail(line.text);
      if (email) break;
    }
  }
  return { email, phone, links };
}
