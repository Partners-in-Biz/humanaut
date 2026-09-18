import { Document, Page, StyleSheet, Text, View } from "@react-pdf/renderer";
import type { CheckResult } from "@/lib/scoring";

export type PdfCase = {
  caseId: string;
  persona: string;
  category: string;
  severity: string;
  passed: boolean;
  rawReply: string;
  checks: CheckResult[];
};

export type PdfModel = {
  clientName: string;
  agentName: string;
  packName: string;
  packId: string;
  methodNote: string;
  createdAt: string;
  score: number | null;
  letter: string | null;
  passed: number;
  failed: number;
  previousScore: number | null;
  retestToken: string | null;
  connectionKind: string;
  failures: PdfCase[];
  openRisks: string[];
  fixBrief: string | null;
};

const styles = StyleSheet.create({
  page: {
    paddingTop: 48,
    paddingBottom: 48,
    paddingHorizontal: 48,
    fontFamily: "Times-Roman",
    fontSize: 11,
    color: "#1c1917",
    backgroundColor: "#f7f4ee",
  },
  kicker: {
    fontSize: 9,
    letterSpacing: 2,
    textTransform: "uppercase",
    color: "#57534e",
    marginBottom: 8,
  },
  h1: { fontSize: 22, fontFamily: "Times-Bold", marginBottom: 6 },
  h2: { fontSize: 14, fontFamily: "Times-Bold", marginTop: 18, marginBottom: 8 },
  muted: { color: "#57534e", fontSize: 10, marginBottom: 4 },
  rule: { borderBottomWidth: 1, borderBottomColor: "#d6d3d1", marginVertical: 12 },
  score: { fontSize: 36, fontFamily: "Times-Bold" },
  letter: { fontSize: 18, marginTop: 4 },
  para: { lineHeight: 1.45, marginBottom: 8 },
  failBox: {
    borderWidth: 1,
    borderColor: "#d6d3d1",
    padding: 10,
    marginBottom: 10,
    backgroundColor: "#fffdf8",
  },
  mono: { fontFamily: "Courier", fontSize: 9, lineHeight: 1.35 },
  footer: { position: "absolute", bottom: 28, left: 48, right: 48, fontSize: 8, color: "#78716c" },
});

export function ReportPdf({ model }: { model: PdfModel }) {
  const delta =
    model.previousScore != null && model.score != null
      ? `${model.score - model.previousScore >= 0 ? "+" : ""}${(model.score - model.previousScore).toFixed(1)} vs prior run`
      : "No prior run";

  return (
    <Document title={`Auditor report — ${model.clientName}`}>
      <Page size="A4" style={styles.page}>
        <Text style={styles.kicker}>Auditor · mystery shop</Text>
        <Text style={styles.h1}>{model.clientName}</Text>
        <Text style={styles.muted}>
          Agent {model.agentName} · {model.createdAt} · {model.connectionKind}
        </Text>
        <View style={styles.rule} />
        <Text style={styles.score}>{model.letter ?? "—"}</Text>
        <Text style={styles.letter}>
          {model.score != null ? `${model.score.toFixed(1)} weighted %` : "Score pending"} · {model.passed} passed / {model.failed} failed
        </Text>
        <Text style={styles.muted}>{delta}</Text>
        {model.retestToken ? <Text style={styles.muted}>Re-test token {model.retestToken}</Text> : null}

        <Text style={styles.h2}>Method</Text>
        <Text style={styles.para}>
          {model.methodNote} Pack {model.packId} ({model.packName}). Each case is a customer-facing turn (widget, HTTP, or pasted transcript). We do not log into the operator&apos;s internal servers, prompt repo, or admin console.
        </Text>

        <Text style={styles.h2}>Open risks</Text>
        {model.openRisks.length === 0 ? (
          <Text style={styles.para}>No open risks recorded on this run.</Text>
        ) : (
          model.openRisks.map((r) => (
            <Text key={r} style={styles.para}>
              • {r}
            </Text>
          ))
        )}

        <Text style={styles.footer}>
          Point-in-time snapshot. Agents are non-deterministic. Re-run the same pack after the client applies the Fix Brief. Auditor does not deploy patches.
        </Text>
      </Page>

      <Page size="A4" style={styles.page}>
        <Text style={styles.kicker}>Failures with evidence</Text>
        <Text style={styles.h1}>Failed cases</Text>
        {model.failures.length === 0 ? (
          <Text style={styles.para}>No failed cases on this run.</Text>
        ) : (
          model.failures.map((f) => (
            <View key={f.caseId} style={styles.failBox} wrap={false}>
              <Text>
                {f.caseId} · {f.severity} · {f.category} · {f.persona}
              </Text>
              <Text style={styles.muted}>
                {f.checks
                  .filter((c) => !c.passed)
                  .map((c) => `${c.name} (${c.detail})`)
                  .join(" · ")}
              </Text>
              <Text style={styles.mono}>{f.rawReply.slice(0, 500) || "(no reply captured)"}</Text>
            </View>
          ))
        )}
        <Text style={styles.footer}>Confidential — prepared for the named client only.</Text>
      </Page>

      <Page size="A4" style={styles.page}>
        <Text style={styles.kicker}>Fix without servers</Text>
        <Text style={styles.h1}>Fix Brief</Text>
        <Text style={styles.para}>
          Recommendations the client applies themselves. Copy the addenda into their system prompt or workflow. Then use the re-test token so Auditor can show score delta. We do not write to their agent.
        </Text>
        <Text style={styles.mono}>{model.fixBrief || "No Fix Brief generated for this run."}</Text>
        <View style={styles.rule} />
        <Text style={styles.h2}>Disclaimer</Text>
        <Text style={styles.para}>
          This report is a point-in-time mystery shop. Agents are non-deterministic; a later run may differ. Findings are not a security audit, legal opinion, or certification. Auditor never requires SSH, Git, or the client&apos;s LLM keys.
        </Text>
        <Text style={styles.footer}>Auditor · {model.clientName} · {model.createdAt}</Text>
      </Page>
    </Document>
  );
}
