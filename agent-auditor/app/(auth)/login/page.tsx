import { BrandMark } from "@/components/brand";
import { LoginForm } from "@/components/login-form";

export default function LoginPage() {
  return (
    <div className="flex flex-1 items-center justify-center px-6 py-16">
      <div className="w-full max-w-md">
        <BrandMark href="/login" />
        <h1 className="mt-10 font-heading text-3xl tracking-tight">Operator sign-in</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Single-operator access for v1. Uses <code>OPERATOR_PASSWORD</code>. We never ask for the client&apos;s LLM keys.
        </p>
        <div className="mt-8 rounded-xl border border-border bg-card p-6">
          <LoginForm />
        </div>
      </div>
    </div>
  );
}
