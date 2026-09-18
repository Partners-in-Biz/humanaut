"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

export function RunRefresh({ active }: { active: boolean }) {
  const router = useRouter();
  useEffect(() => {
    if (!active) return;
    const id = setInterval(() => router.refresh(), 1500);
    return () => clearInterval(id);
  }, [active, router]);
  return active ? (
    <p className="text-sm text-muted-foreground">Suite is running. This page refreshes until it finishes.</p>
  ) : null;
}
