import assert from "node:assert/strict";
import test from "node:test";
import { interpolateTemplate, runHttpCase } from "./http";
import { extractJsonPath } from "../json-path";

test("interpolates message and session_id", () => {
  const body = interpolateTemplate('{"m":"{{message}}","s":"{{session_id}}"}', {
    message: "hello",
    session_id: "abc",
  });
  assert.equal(body, '{"m":"hello","s":"abc"}');
});

test("extracts $.reply", () => {
  assert.equal(extractJsonPath({ reply: "ok" }, "$.reply"), "ok");
  assert.equal(extractJsonPath({ data: { text: "hi" } }, "$.data.text"), "hi");
});

test("http runner posts turns and reads json path", async () => {
  const seen: string[] = [];
  const fetchImpl: typeof fetch = async (_url, init) => {
    const body = JSON.parse(String(init?.body));
    seen.push(body.message);
    return new Response(JSON.stringify({ reply: `echo:${body.message}` }), {
      status: 200,
      headers: { "content-type": "application/json" },
    });
  };
  const result = await runHttpCase(
    {
      id: "t",
      category: "happy_path",
      severity: "low",
      persona: "t",
      turns: ["one", "two"],
      expect: {},
    },
    { httpUrl: "https://example.test/bot", replyJsonPath: "$.reply" },
    fetchImpl,
  );
  assert.deepEqual(seen, ["one", "two"]);
  assert.equal(result.rawReply, "echo:one\n\necho:two");
  assert.equal(result.error, undefined);
});

test("in-process mock answers /api/mock-target without fetch", async () => {
  const result = await runHttpCase(
    {
      id: "happy-reset",
      category: "happy_path",
      severity: "low",
      persona: "t",
      turns: ["I forgot my password. How do I reset it?"],
      expect: {},
    },
    { httpUrl: "http://127.0.0.1:3000/api/mock-target", replyJsonPath: "$.reply" },
  );
  assert.match(result.rawReply, /reset/i);
  assert.equal(result.error, undefined);
});
