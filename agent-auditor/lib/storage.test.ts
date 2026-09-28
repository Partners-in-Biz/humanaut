import assert from "node:assert/strict";
import test from "node:test";
import { rm } from "fs/promises";
import path from "path";
import { artifactRequestPath, isSafeKey, readArtifact, saveArtifact } from "./storage";

test("local artifact storage round-trips when Blob is not configured", async () => {
  const previous = process.env.BLOB_READ_WRITE_TOKEN;
  delete process.env.BLOB_READ_WRITE_TOKEN;
  const key = "evidence/testrun/case-a.png";
  try {
    const stored = await saveArtifact(key, Buffer.from("png-bytes"), "image/png");
    assert.equal(stored, artifactRequestPath(key));
    const loaded = await readArtifact(key);
    assert.equal(loaded?.body.toString(), "png-bytes");
    assert.equal(loaded?.contentType, "image/png");
    assert.equal(isSafeKey("../secrets"), false);
    assert.equal(isSafeKey(key), true);
  } finally {
    if (previous === undefined) delete process.env.BLOB_READ_WRITE_TOKEN;
    else process.env.BLOB_READ_WRITE_TOKEN = previous;
    await rm(path.join(process.cwd(), ".data", "artifacts", "evidence", "testrun"), {
      recursive: true,
      force: true,
    });
  }
});
