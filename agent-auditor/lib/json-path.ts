import { JSONPath } from "jsonpath-plus";

export function extractJsonPath(data: unknown, pathExpr: string | null | undefined): string {
  const path = pathExpr?.trim() || "$.reply";
  try {
    const values = JSONPath({ path, json: data as object }) as unknown[];
    const first = values[0];
    if (typeof first === "string") return first;
    if (first == null) return "";
    return typeof first === "object" ? JSON.stringify(first) : String(first);
  } catch {
    return "";
  }
}
