# Privacy

This is a project policy for resume-lens. It is not legal advice, and it is not a compliance
certification of any kind.

## The app

The app in `app/` is a static, browser-only web page:

- The resume PDF you choose is parsed in your browser, in a Web Worker. The file is not uploaded,
  stored or logged.
- The app makes no network calls. For the page, this is enforced by a Content-Security-Policy
  with `connect-src 'none'` that is injected into the production build. For all app source,
  including the Web Worker (which does not inherit the page's CSP), it is enforced by a test
  (`app/tests/no-network.test.ts`) that scans the source for network APIs (`fetch(`,
  `XMLHttpRequest`, `sendBeacon`, `WebSocket`, `EventSource`), and by pdf.js options that never
  fetch fonts, CMaps or a worker script.
- The app has no analytics and sets no cookies.

`reference/python/` holds the frozen Phase 1 Python parser and FastAPI service, kept only as a
behavioural reference. It is not deployed. If you run it yourself, it receives the uploaded PDF
on your own machine, handles it in memory, and logs only sizes, page counts, timings and error
codes.

## Data in this repository

- The repository holds only synthetic or openly licensed material and no real person's data.
- Real resumes may be used for evaluation only with the owner's written consent. They stay in
  `eval/private/`, which is gitignored, and are never committed. Their scores are never written to
  `eval/results/`.
- Templates whose licence does not allow redistribution, or whose redistribution is not
  confirmed, stay in `eval/local-only/`, which is gitignored.

## Contributors

Do not attach real resumes, or anything else containing a real person's data, to issues or pull
requests. Maintainers will delete any that appear.

## Removal requests

To ask for something to be removed from this repository, open a GitHub issue. Do not include
the personal data itself in the issue.
