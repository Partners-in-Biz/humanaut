import Link from "next/link";

export function BrandMark({ href = "/projects" }: { href?: string }) {
  return (
    <Link href={href} className="flex items-center gap-3 text-foreground">
      <span className="flex h-8 w-8 items-center justify-center border border-foreground/20 text-[11px] font-medium tracking-[0.18em]">
        A
      </span>
      <span className="font-heading text-lg tracking-tight">Auditor</span>
    </Link>
  );
}
