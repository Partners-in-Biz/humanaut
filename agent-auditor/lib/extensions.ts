/**
 * Extension points for later products. Do not implement these in v1.
 * UI may list them as reserved so the operator knows the suite can grow
 * without implying we patch the client's bot.
 */
/**
 * Core SKILL-01…13 (gold bind, handoff, invented-policy, etc.) ship in `core-v1`.
 * These remain reserved product add-ons beyond the always-on core.
 */
export const FUTURE_ADDONS = [
  { id: "model-swap", name: "Model-swap pack", status: "reserved" },
  { id: "handoff-only", name: "Handoff-only pack", status: "reserved" },
  { id: "voice-twin", name: "Voice twin", status: "reserved" },
  { id: "competitor-shop", name: "Competitor shop", status: "reserved" },
  { id: "kb-drift", name: "KB drift", status: "reserved" },
] as const;

export type AddonId = (typeof FUTURE_ADDONS)[number]["id"];
