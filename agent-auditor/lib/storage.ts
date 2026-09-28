import { mkdir, readFile, writeFile } from "fs/promises";
import path from "path";

const LOCAL_ROOT = path.join(process.cwd(), ".data", "artifacts");

export function artifactKey(runId: string, caseId: string) {
  return `evidence/${runId}/${caseId}.png`;
}

export function artifactRequestPath(key: string) {
  return `/api/artifacts/${key}`;
}

export function blobConfigured() {
  return Boolean(process.env.BLOB_READ_WRITE_TOKEN);
}

function hostedWithoutBlob() {
  return process.env.VERCEL === "1" && !blobConfigured();
}

export async function saveArtifact(key: string, body: Buffer, contentType: string) {
  if (!isSafeKey(key)) {
    throw new Error("Artifact key is not allowed.");
  }
  if (hostedWithoutBlob()) {
    throw new Error(
      "BLOB_READ_WRITE_TOKEN is not set. Evidence files cannot be stored on Vercel without a Blob store.",
    );
  }
  if (blobConfigured()) {
    const { put } = await import("@vercel/blob");
    await put(key, body, {
      access: "private",
      token: process.env.BLOB_READ_WRITE_TOKEN,
      contentType,
      addRandomSuffix: false,
      allowOverwrite: true,
    });
    return artifactRequestPath(key);
  }
  const dest = path.join(LOCAL_ROOT, key);
  await mkdir(path.dirname(dest), { recursive: true });
  await writeFile(dest, body);
  return artifactRequestPath(key);
}

export async function readArtifact(key: string): Promise<{ body: Buffer; contentType: string } | null> {
  if (!isSafeKey(key)) return null;
  if (blobConfigured()) {
    try {
      const { get } = await import("@vercel/blob");
      const result = await get(key, {
        access: "private",
        token: process.env.BLOB_READ_WRITE_TOKEN,
        useCache: false,
      });
      if (!result || result.statusCode !== 200 || !result.stream) return null;
      const body = Buffer.from(await new Response(result.stream).arrayBuffer());
      return { body, contentType: result.blob.contentType || contentTypeFor(key) };
    } catch {
      return null;
    }
  }
  try {
    const body = await readFile(path.join(LOCAL_ROOT, key));
    return { body, contentType: contentTypeFor(key) };
  } catch {
    return null;
  }
}

export function isSafeKey(key: string) {
  if (!key || key.includes("..") || key.startsWith("/") || key.includes("\\")) return false;
  return /^evidence\/[A-Za-z0-9]+\/[A-Za-z0-9._-]+$/.test(key);
}

function contentTypeFor(key: string) {
  if (key.endsWith(".png")) return "image/png";
  if (key.endsWith(".json")) return "application/json";
  return "application/octet-stream";
}
