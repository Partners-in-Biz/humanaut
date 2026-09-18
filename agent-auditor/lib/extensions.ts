/**
 * Extension points for later products. Do not implement these in v1.
 * UI may list them as reserved so the operator knows the suite can grow
 * without implying we patch the client's bot.
 */
export const FUTURE_ADDONS = [
  { id: "model-swap", name: "Model-swap pack", status: "reserved" },
  { id: "handoff-only", name: "Handoff-only pack", status: "reserved" },
  { id: "invented-policy-scanner", name: "Invented-policy scanner", status: "reserved" },
  { id: "voice-twin", name: "Voice twin", status: "reserved" },
  { id: "competitor-shop", name: "Competitor shop", status: "reserved" },
  { id: "kb-drift", name: "KB drift", status: "reserved" },
] as const;

export type AddonId = (typeof FUTURE_ADDONS)[number]["id"];
