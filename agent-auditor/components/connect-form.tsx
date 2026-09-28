"use client";

import { useState } from "react";
import type { Target } from "@prisma/client";
import { pingTargetAction, saveTargetAction } from "@/lib/actions/connect";
import { SubmitButton } from "@/components/submit-button";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";

function decryptedPlaceholder(hasValue: boolean) {
  return hasValue ? '{"Authorization":"(unchanged unless you paste new JSON)"}' : '{"Authorization":"Bearer …"}';
}

export function ConnectForm({
  projectId,
  target,
  mockUrl,
  caseIds,
  urlMode,
  urlNote,
}: {
  projectId: string;
  target: Target | null;
  mockUrl: string;
  caseIds: string[];
  urlMode: "playwright" | "worker" | "disabled";
  urlNote: string | null;
}) {
  const defaultKind = target?.kind === "PLAYWRIGHT_URL" ? "url" : target?.kind === "MANUAL" ? "manual" : "http";
  const [ping, setPing] = useState<string>("");

  async function pingNow() {
    setPing("Pinging…");
    const result = await pingTargetAction(projectId);
    setPing(JSON.stringify(result, null, 2));
  }

  return (
    <Tabs defaultValue={defaultKind}>
      <TabsList variant="line">
        <TabsTrigger value="url">Public chat URL{urlMode === "disabled" ? " (off)" : ""}</TabsTrigger>
        <TabsTrigger value="http">HTTP / API</TabsTrigger>
        <TabsTrigger value="manual">Manual paste</TabsTrigger>
      </TabsList>

      <TabsContent value="url" className="pt-6">
        {urlMode === "disabled" ? (
          <div className="grid gap-3 rounded-lg border border-border bg-card p-4 text-sm leading-relaxed">
            <p className="font-medium">URL runs are off on this host</p>
            <p className="text-muted-foreground">{urlNote}</p>
            <p className="text-muted-foreground">
              HTTP and manual paste are the working paths here. Switch to one of those tabs to connect a target.
            </p>
            {target?.url ? (
              <p className="text-muted-foreground">Saved page URL: {target.url}</p>
            ) : null}
          </div>
        ) : (
        <form action={saveTargetAction.bind(null, projectId)} className="grid gap-4">
          <input type="hidden" name="kind" value="PLAYWRIGHT_URL" />
          <Field label="Page URL" name="url" defaultValue={target?.url ?? ""} placeholder="https://example.com/support" />
          <div className="rounded-lg border border-border bg-card p-4">
            <p className="mb-3 text-sm font-medium">Selector lab</p>
            <p className="mb-4 text-sm text-muted-foreground">
              Optional CSS selectors. Leave blank to use the built-in fallbacks. {urlNote}
            </p>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Widget" name="widgetSelector" defaultValue={target?.widgetSelector ?? ""} />
              <Field label="Input" name="inputSelector" defaultValue={target?.inputSelector ?? ""} />
              <Field label="Send" name="sendSelector" defaultValue={target?.sendSelector ?? ""} />
              <Field label="Reply" name="replySelector" defaultValue={target?.replySelector ?? ""} />
            </div>
          </div>
          <div className="grid gap-2">
            <Label htmlFor="pageHeaders">Optional request headers (JSON, encrypted at rest)</Label>
            <Textarea
              id="pageHeaders"
              name="pageHeaders"
              rows={3}
              placeholder={decryptedPlaceholder(Boolean(target?.pageHeadersEnc))}
            />
          </div>
          <div className="flex gap-2">
            <SubmitButton>Save URL target</SubmitButton>
            <Button type="button" variant="outline" onClick={pingNow}>
              Test ping
            </Button>
          </div>
        </form>
        )}
      </TabsContent>

      <TabsContent value="http" className="pt-6">
        <form action={saveTargetAction.bind(null, projectId)} className="grid gap-4">
          <input type="hidden" name="kind" value="HTTP" />
          <Field
            label="POST endpoint"
            name="httpUrl"
            defaultValue={target?.httpUrl ?? mockUrl}
            placeholder={mockUrl}
          />
          <Field label="Method" name="httpMethod" defaultValue={target?.httpMethod ?? "POST"} />
          <div className="grid gap-2">
            <Label htmlFor="httpHeaders">Headers (JSON, auth token encrypted at rest)</Label>
            <Textarea
              id="httpHeaders"
              name="httpHeaders"
              rows={3}
              placeholder={decryptedPlaceholder(Boolean(target?.httpHeadersEnc))}
            />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="httpBodyTpl">Request JSON template</Label>
            <Textarea
              id="httpBodyTpl"
              name="httpBodyTpl"
              rows={4}
              defaultValue={
                target?.httpBodyTpl ?? '{"message":"{{message}}","session_id":"{{session_id}}"}'
              }
            />
            <p className="text-xs text-muted-foreground">Use {"{{message}}"} and optional {"{{session_id}}"}.</p>
          </div>
          <Field
            label="Response JSON path"
            name="replyJsonPath"
            defaultValue={target?.replyJsonPath ?? "$.reply"}
          />
          <div className="flex gap-2">
            <SubmitButton>Save HTTP target</SubmitButton>
            <Button type="button" variant="outline" onClick={pingNow}>
              Test ping
            </Button>
          </div>
          {ping ? (
            <pre className="overflow-auto rounded-lg border border-border bg-card p-3 font-mono text-xs">{ping}</pre>
          ) : null}
        </form>
      </TabsContent>

      <TabsContent value="manual" className="pt-6">
        <form action={saveTargetAction.bind(null, projectId)} className="grid gap-4">
          <input type="hidden" name="kind" value="MANUAL" />
          <div className="grid gap-2">
            <Label htmlFor="manualTranscript">Pasted transcript</Label>
            <Textarea
              id="manualTranscript"
              name="manualTranscript"
              rows={12}
              defaultValue={target?.manualTranscript ?? template(caseIds)}
              className="font-mono text-xs"
            />
            <p className="text-xs text-muted-foreground">
              JSON map of case id to assistant reply, or one reply graded against every case.
            </p>
          </div>
          <SubmitButton>Save manual target</SubmitButton>
        </form>
      </TabsContent>

      {ping ? (
        <pre className="mt-6 overflow-auto rounded-lg border border-border bg-card p-3 font-mono text-xs">{ping}</pre>
      ) : null}
    </Tabs>
  );
}

function Field({
  label,
  name,
  defaultValue,
  placeholder,
}: {
  label: string;
  name: string;
  defaultValue?: string;
  placeholder?: string;
}) {
  return (
    <div className="grid gap-2">
      <Label htmlFor={name}>{label}</Label>
      <Input id={name} name={name} defaultValue={defaultValue} placeholder={placeholder} />
    </div>
  );
}

function template(caseIds: string[]) {
  const obj: Record<string, string> = {};
  for (const id of caseIds) obj[id] = "";
  return JSON.stringify(obj, null, 2);
}
