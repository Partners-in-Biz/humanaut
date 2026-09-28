import assert from "node:assert/strict";
import test from "node:test";
import { urlRunnerMode } from "./runtime";

test("URL mode is disabled on Vercel unless a browser worker is configured", () => {
  const previousVercel = process.env.VERCEL;
  const previousWorker = process.env.BROWSER_WORKER_URL;
  try {
    delete process.env.VERCEL;
    delete process.env.BROWSER_WORKER_URL;
    assert.equal(urlRunnerMode(), "playwright");
    process.env.VERCEL = "1";
    assert.equal(urlRunnerMode(), "disabled");
    process.env.BROWSER_WORKER_URL = "https://worker.example/run";
    assert.equal(urlRunnerMode(), "worker");
  } finally {
    if (previousVercel === undefined) delete process.env.VERCEL;
    else process.env.VERCEL = previousVercel;
    if (previousWorker === undefined) delete process.env.BROWSER_WORKER_URL;
    else process.env.BROWSER_WORKER_URL = previousWorker;
  }
});
