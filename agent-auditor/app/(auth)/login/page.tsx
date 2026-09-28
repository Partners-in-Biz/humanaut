import { BrandMark } from "@/components/brand";
import { LoginForm } from "@/components/login-form";

export default function LoginPage() {
  return (
    <div className="flex flex-1 items-center justify-center px-6 py-16">
      <div className="w-full max-w-md">
        <BrandMark href="/login" />
        <p className="mt-10 font-mono text-[11px] tracking-[0.16em] text-primary uppercase">Humanaut</p>
        <h1 className="mt-3 font-heading text-3xl tracking-tight">Operator sign-in</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          One shared password for this workspace. Client transcripts and target credentials stay behind it. We never ask for the client&apos;s LLM keys.
        </p>
        <div className="mt-8 rounded-xl border border-border bg-card p-6">
          <LoginForm />
        </div>
      </div>
    </div>
  );
}
