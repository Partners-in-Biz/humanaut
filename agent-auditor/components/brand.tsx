import Image from "next/image";
import Link from "next/link";

export function BrandMark({ href = "/projects" }: { href?: string }) {
  return (
    <Link href={href} className="flex items-center gap-3 text-foreground">
      <Image
        src="/logo.png"
        width={32}
        height={32}
        alt=""
        className="size-8 rounded-full shadow-[0_0_0_1px_rgba(94,196,255,0.35)]"
      />
      <span className="font-heading text-base font-semibold tracking-tight">Humanaut Agent Auditor</span>
    </Link>
  );
}
