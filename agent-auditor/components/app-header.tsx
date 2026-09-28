import { BrandMark } from "@/components/brand";
import { logoutAction } from "@/lib/actions/auth";
import { Button } from "@/components/ui/button";

export function AppHeader({ email }: { email?: string }) {
  return (
    <header className="border-b border-border/80 bg-background/90">
      <div className="mx-auto flex h-14 w-full max-w-6xl items-center justify-between px-6">
        <BrandMark />
        <div className="flex items-center gap-4 text-sm text-muted-foreground">
          <span className="hidden sm:inline" title={email}>
            Operator
          </span>
          <form action={logoutAction}>
            <Button type="submit" variant="ghost" size="sm">
              Sign out
            </Button>
          </form>
        </div>
      </div>
    </header>
  );
}
