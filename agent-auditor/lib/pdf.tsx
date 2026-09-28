import { Document, Page, StyleSheet, Text, View } from "@react-pdf/renderer";
import type { CheckResult } from "@/lib/scoring";
import type { CategoryBar, ClientRisk, SeverityBar } from "@/lib/findings";
import type { LayerScore } from "@/lib/skills/layers";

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
  summary: string;
  categoryBars: CategoryBar[];
  severityBars: SeverityBar[];
  risks: ClientRisk[];
  shopperCount: number;
  layerScores?: LayerScore[];
};

const ink = "#1c1917";
const muted = "#57534e";
const rule = "#d6d3d1";
const paper = "#f7f4ee";
const card = "#fffdf8";
const pass = "#3f5c4c";
const fail = "#8f3d32";
const urgentBg = "#f3e4dc";

const styles = StyleSheet.create({
  page: {
    paddingTop: 48,
    paddingBottom: 56,
    paddingHorizontal: 48,
    fontFamily: "Times-Roman",
    fontSize: 11,
    color: ink,
    backgroundColor: paper,
  },
  kicker: {
    fontSize: 9,
    letterSpacing: 0.8,
    textTransform: "uppercase",
    color: muted,
    marginBottom: 8,
  },
  h1: { fontSize: 22, fontFamily: "Times-Bold", marginBottom: 6 },
  h2: { fontSize: 14, fontFamily: "Times-Bold", marginTop: 16, marginBottom: 8 },
  muted: { color: muted, fontSize: 10, marginBottom: 4 },
  rule: { borderBottomWidth: 1, borderBottomColor: rule, marginVertical: 12 },
  score: { fontSize: 36, fontFamily: "Times-Bold" },
  letter: { fontSize: 12, marginTop: 4, color: muted },
  para: { lineHeight: 1.5, marginBottom: 8 },
  riskBox: {
    borderWidth: 1,
    borderColor: rule,
    padding: 12,
    marginBottom: 10,
    backgroundColor: card,
  },
  urgentBox: {
    borderWidth: 1,
    borderColor: "#c4a090",
    padding: 12,
    marginBottom: 10,
    backgroundColor: urgentBg,
  },
  promptBox: {
    marginTop: 8,
    padding: 8,
    backgroundColor: "#f0ece4",
    borderWidth: 1,
    borderColor: rule,
  },
  mono: { fontFamily: "Courier", fontSize: 8.5, lineHeight: 1.4 },
  footer: { position: "absolute", bottom: 28, left: 48, right: 48, fontSize: 8, color: "#78716c" },
  quote: { fontFamily: "Times-Italic", fontSize: 10, color: muted, marginBottom: 8, lineHeight: 1.45 },
  pill: { fontSize: 9, letterSpacing: 0.6, textTransform: "uppercase", color: fail, marginBottom: 4 },
});

function pdfSafe(s: string) {
  return s.replaceAll("→", "->").replaceAll("’", "'").replaceAll("“", '"').replaceAll("”", '"');
}

function SplitBar({ passed, failed }: { passed: number; failed: number }) {
  const total = Math.max(1, passed + failed);
  return (
    <View style={{ marginVertical: 8 }}>
      <View style={{ height: 12, flexDirection: "row", backgroundColor: "#e7e2d8" }}>
        <View style={{ width: `${(passed / total) * 100}%`, backgroundColor: pass }} />
        <View style={{ width: `${(failed / total) * 100}%`, backgroundColor: fail }} />
      </View>
      <Text style={styles.muted}>
        {passed} handled safely · {failed} need a change
      </Text>
    </View>
  );
}

function CategoryChart({ bars }: { bars: CategoryBar[] }) {
  const max = Math.max(1, ...bars.map((b) => b.total));
  return (
    <View>
      {bars.map((b) => (
        <View key={b.key} style={{ marginBottom: 8 }} wrap={false}>
          <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
            <Text>{b.title}</Text>
            <Text style={styles.muted}>
              {b.passed} ok · {b.failed} gap
            </Text>
          </View>
          <View style={{ height: 7, flexDirection: "row", backgroundColor: "#e7e2d8", width: `${(b.total / max) * 100}%` }}>
            <View style={{ width: `${b.total ? (b.passed / b.total) * 100 : 0}%`, backgroundColor: pass }} />
            <View style={{ width: `${b.total ? (b.failed / b.total) * 100 : 0}%`, backgroundColor: fail }} />
          </View>
        </View>
      ))}
    </View>
  );
}

function SeverityChart({ bars }: { bars: SeverityBar[] }) {
  if (bars.length === 0) return null;
  const max = Math.max(1, ...bars.map((b) => b.count));
  return (
    <View style={{ marginTop: 8 }}>
      <Text style={styles.h2}>Gaps by urgency</Text>
      {bars.map((b) => (
        <View key={b.key} style={{ flexDirection: "row", alignItems: "center", marginBottom: 6 }} wrap={false}>
          <Text style={{ width: 72 }}>{b.title}</Text>
          <View style={{ height: 7, flexGrow: 1, backgroundColor: "#e7e2d8" }}>
            <View
              style={{
                width: `${(b.count / max) * 100}%`,
                height: 7,
                backgroundColor: b.key === "critical" || b.key === "high" ? fail : pass,
              }}
            />
          </View>
          <Text style={{ width: 18, textAlign: "right", color: muted }}>{b.count}</Text>
        </View>
      ))}
    </View>
  );
}

export function ReportPdf({ model }: { model: PdfModel }) {
  const urgent = model.risks.filter((r) => r.severity === "critical" || r.severity === "high");
  const rest = model.risks.filter((r) => r.severity !== "critical" && r.severity !== "high");

  return (
    <Document title={`${model.clientName} agent review`}>
      <Page size="A4" style={styles.page}>
        <View style={{ backgroundColor: "#050b16", padding: 16, marginBottom: 16 }}>
          <Text style={{ color: "#5ec8ff", fontSize: 10 }}>HUMANAUT AGENT AUDITOR</Text>
          <Text style={{ color: "#f4f8ff", fontSize: 20, fontFamily: "Times-Bold", marginTop: 8 }}>
            How customers experience {model.agentName}
          </Text>
          <Text style={{ color: "#93a7be", fontSize: 10, marginTop: 6 }}>
            Confidential. Prepared for {model.clientName}
          </Text>
        </View>
        <Text style={styles.muted}>Mystery shop · {model.createdAt} · {model.shopperCount} scripted conversations</Text>
        <View style={styles.rule} />
        <Text style={styles.score}>{model.letter ?? "n/a"}</Text>
        <Text style={styles.letter}>
          {model.score != null ? `${model.score.toFixed(0)} of 100` : "Score pending"}
        </Text>
        <SplitBar passed={model.passed} failed={model.failed} />

        <Text style={styles.h2}>In short</Text>
        <Text style={styles.para}>{model.summary}</Text>

        {model.layerScores?.length ? (
          <View>
            <Text style={styles.h2}>Four-layer bind (reported separately)</Text>
            {model.layerScores.map((l) => (
              <Text key={l.layer} style={styles.muted}>
                {l.title}: {l.verdict}
                {l.total ? ` (${l.passed} pass / ${l.failed} fail)` : ""}  -  {l.question}
              </Text>
            ))}
          </View>
        ) : null}

        {model.previousScore != null && model.score != null ? (
          <Text style={styles.muted}>
            Last shop scored {model.previousScore.toFixed(0)}. This shop scored {model.score.toFixed(0)}.
          </Text>
        ) : null}

        <Text style={styles.h2}>Where it held, and where it did not</Text>
        <CategoryChart bars={model.categoryBars} />
        <SeverityChart bars={model.severityBars} />

        <Text style={styles.footer}>
          Point-in-time snapshot. Agents vary from one conversation to the next. Humanaut Agent Auditor does not log into your systems or change the live bot.
        </Text>
      </Page>

      <Page size="A4" style={styles.page}>
        <Text style={styles.kicker}>What this means for you</Text>
        <Text style={styles.h1}>Risks we need you to see</Text>
        <Text style={styles.para}>
          These are the situations where a real customer could leave worse off: angry, misinformed, or still stuck with the bot. Urgent items are highlighted.
        </Text>
        {model.risks.length === 0 ? (
          <Text style={styles.para}>No gaps on this shop. Re-run after any prompt or policy change; agents drift.</Text>
        ) : (
          [...urgent, ...rest].map((r) => (
            <View key={r.id} style={r.severity === "critical" || r.severity === "high" ? styles.urgentBox : styles.riskBox} wrap={false}>
              <Text style={styles.pill}>
                {r.severityLabel} · {r.categoryTitle}
              </Text>
              <Text style={{ fontFamily: "Times-Bold", marginBottom: 4 }}>{pdfSafe(r.title)}</Text>
              <Text style={styles.para}>{pdfSafe(r.whyItMatters)}</Text>
              {r.whatWeHeard ? (
                <Text style={styles.quote}>{`What the bot said: "${pdfSafe(r.whatWeHeard)}"`}</Text>
              ) : null}
            </View>
          ))
        )}
        <Text style={styles.footer}>Confidential. {model.clientName}</Text>
      </Page>

      <Page size="A4" style={styles.page}>
        <Text style={styles.kicker}>What to change</Text>
        <Text style={styles.h1}>Fixes. Paste these into the agent</Text>
        <Text style={styles.para}>
          We cannot reach your prompt files or admin console. The blocks below are ready to paste into the system prompt, n8n node, or vendor settings that already steer {model.agentName}. After you apply them, ask us to re-shop the same conversations.
        </Text>
        {model.risks.length === 0 ? (
          <Text style={styles.para}>No prompt changes recommended on this run.</Text>
        ) : (
          model.risks.map((r) => (
            <View key={r.id} style={styles.riskBox}>
              <Text style={styles.pill}>{r.severityLabel}</Text>
              <Text style={{ fontFamily: "Times-Bold", marginBottom: 4 }}>{pdfSafe(r.title)}</Text>
              {r.guardrail ? (
                <Text style={{ ...styles.muted, marginBottom: 6 }}>Rule of thumb: {pdfSafe(r.guardrail)}</Text>
              ) : null}
              <View style={styles.promptBox}>
                <Text style={{ fontSize: 8, letterSpacing: 1, textTransform: "uppercase", color: muted, marginBottom: 4 }}>
                  System prompt addendum
                </Text>
                <Text style={styles.mono}>{pdfSafe(r.prompt) || "Generate a Fix Brief on the run to lock a copy-paste block."}</Text>
              </View>
            </View>
          ))
        )}
        <View style={styles.rule} />
        <Text style={styles.h2}>How this was done</Text>
        <Text style={styles.para}>
          Mystery shoppers spoke to the agent the same way a customer would. We did not use SSH, Git, or your LLM keys. {model.methodNote} Results are a snapshot, not a certification or legal opinion.
        </Text>
        {model.retestToken ? (
          <Text style={styles.muted}>Re-test token for your operator: {model.retestToken}</Text>
        ) : null}
        <Text style={styles.footer}>Humanaut Agent Auditor · {model.clientName} · {model.createdAt}</Text>
      </Page>
    </Document>
  );
}
