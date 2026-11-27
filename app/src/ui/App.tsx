/**
 * Bare development page: choose a PDF, see the parse result and warnings. No styling work
 * (Phase 2A). The file is read in memory and handed to the parse worker; nothing is uploaded
 * or stored.
 */

import { type ChangeEvent, useEffect, useRef, useState } from "react";
import type { ParsedDocument } from "../core/models";
import type { WorkerRequest, WorkerResponse } from "../worker/parse.worker";

type State =
  | { status: "idle" }
  | { status: "parsing" }
  | { status: "error"; message: string }
  | { status: "done"; result: ParsedDocument };

export function App() {
  const workerRef = useRef<Worker | null>(null);
  const nextId = useRef(0);
  const [state, setState] = useState<State>({ status: "idle" });

  useEffect(() => {
    const worker = new Worker(new URL("../worker/parse.worker.ts", import.meta.url), {
      type: "module",
    });
    worker.onmessage = (event: MessageEvent<WorkerResponse>) => {
      const msg = event.data;
      if (msg.id !== nextId.current) return; // a newer file was chosen meanwhile
      setState(
        msg.ok ? { status: "done", result: msg.result } : { status: "error", message: msg.message },
      );
    };
    workerRef.current = worker;
    return () => worker.terminate();
  }, []);

  async function onFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file || !workerRef.current) return;
    setState({ status: "parsing" });
    const bytes = new Uint8Array(await file.arrayBuffer());
    nextId.current += 1;
    const request: WorkerRequest = { id: nextId.current, bytes };
    workerRef.current.postMessage(request, [bytes.buffer]);
  }

  return (
    <main>
      <h1>resume-lens (dev)</h1>
      <p>Parsed locally in your browser. The file is never uploaded or stored.</p>
      <input type="file" accept="application/pdf,.pdf" onChange={onFile} />
      {state.status === "parsing" && <p>Parsing…</p>}
      {state.status === "error" && <p role="alert">{state.message}</p>}
      {state.status === "done" && (
        <>
          <h2>Warnings</h2>
          {state.result.warnings.length === 0 ? (
            <p>None</p>
          ) : (
            <ul>
              {state.result.warnings.map((w) => (
                <li key={w.code}>
                  <code>{w.code}</code>: {w.message}
                </li>
              ))}
            </ul>
          )}
          <h2>Result</h2>
          <pre>{JSON.stringify(state.result, null, 2)}</pre>
        </>
      )}
    </main>
  );
}
