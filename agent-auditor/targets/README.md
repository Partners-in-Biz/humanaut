# Targets (per-customer gold + connector)

Company phones, people, and overlays belong here (or on the Project record in the operator UI), **not** in `skills/`.

Suggested per-target folder:

```
targets/<client-slug>/
  gold.json          # frozen GoldFacts snapshot
  connector.json     # optional notes for HTTP / URL selectors
  overlays.json      # e.g. ["construction.principal"]
```

For the next audit: set **site URL** (or paste `gold.json`) on the project, leave overlays empty unless the sector needs extra probes, then run **core-v1**.
