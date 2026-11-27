import react from "@vitejs/plugin-react";
import { defineConfig, type Plugin } from "vite";

/**
 * Content-Security-Policy for the built app. Injected at build time only: the dev server needs
 * an inline React-refresh preamble and an HMR websocket, which this policy blocks.
 * connect-src 'none' blocks fetch/XHR/WebSocket/beacons from the page. Note: a same-origin
 * worker takes its CSP from its own response headers, not from this meta tag, so the worker's
 * no-network guarantee rests on the source scan test and on pdf.js options that never fetch.
 */
export const CSP = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self'",
  "connect-src 'none'",
  "worker-src 'self' blob:",
  "object-src 'none'",
  "base-uri 'none'",
  "form-action 'none'",
].join("; ");

function cspMeta(): Plugin {
  return {
    name: "resume-lens-csp",
    apply: "build",
    transformIndexHtml(html) {
      return html.replace(
        "<head>",
        `<head>\n    <meta http-equiv="Content-Security-Policy" content="${CSP}" />`,
      );
    },
  };
}

export default defineConfig({
  plugins: [react(), cspMeta()],
  worker: { format: "es" },
  build: { target: "es2022", sourcemap: false },
});
