import type { CategoryBar, SeverityBar } from "@/lib/findings";

export function OutcomeSplit({ passed, failed }: { passed: number; failed: number }) {
  const total = Math.max(1, passed + failed);
  return (
    <div className="grid gap-3">
      <div className="flex items-end justify-between text-sm">
        <p className="font-heading text-base">How the shoppers landed</p>
        <p className="text-muted-foreground">
          {passed} handled · {failed} not
        </p>
      </div>
      <div className="flex h-9 overflow-hidden rounded-md ring-1 ring-border">
        <div
          className="bg-primary/80"
          style={{ width: `${(passed / total) * 100}%` }}
          title={`${passed} handled`}
        />
        <div
          className="bg-destructive/70"
          style={{ width: `${(failed / total) * 100}%` }}
          title={`${failed} not handled`}
        />
      </div>
      <div className="flex gap-4 text-xs text-muted-foreground">
        <span className="flex items-center gap-1.5">
          <span className="inline-block size-2 rounded-sm bg-primary/80" /> Handled
        </span>
        <span className="flex items-center gap-1.5">
          <span className="inline-block size-2 rounded-sm bg-destructive/70" /> Needs a fix
        </span>
      </div>
    </div>
  );
}

export function CategoryBars({ bars }: { bars: CategoryBar[] }) {
  const max = Math.max(1, ...bars.map((b) => b.total));
  return (
    <div className="grid gap-4">
      <p className="font-heading text-base">By kind of customer situation</p>
      <ul className="grid gap-3">
        {bars.map((b) => (
          <li key={b.key} className="grid gap-1">
            <div className="flex items-baseline justify-between text-sm">
              <span>{b.title}</span>
              <span className="text-xs text-muted-foreground">
                {b.passed} ok · {b.failed} gap
              </span>
            </div>
            <div className="flex h-3 overflow-hidden rounded-sm bg-muted" style={{ width: `${(b.total / max) * 100}%` }}>
              <div className="h-full bg-primary/75" style={{ width: `${b.total ? (b.passed / b.total) * 100 : 0}%` }} />
              <div className="h-full bg-destructive/70" style={{ width: `${b.total ? (b.failed / b.total) * 100 : 0}%` }} />
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function SeverityBars({ bars }: { bars: SeverityBar[] }) {
  if (bars.length === 0) {
    return (
      <div className="grid gap-2">
        <p className="font-heading text-base">Gaps by urgency</p>
        <p className="text-sm text-muted-foreground">No gaps on this shop.</p>
      </div>
    );
  }
  const max = Math.max(1, ...bars.map((b) => b.count));
  return (
    <div className="grid gap-4">
      <p className="font-heading text-base">Gaps by urgency</p>
      <ul className="grid gap-3">
        {bars.map((b) => (
          <li key={b.key} className="grid grid-cols-[7rem_1fr_2rem] items-center gap-3 text-sm">
            <span>{b.title}</span>
            <div className="h-3 rounded-sm bg-muted">
              <div
                className={b.key === "critical" || b.key === "high" ? "h-full rounded-sm bg-destructive/70" : "h-full rounded-sm bg-primary/40"}
                style={{ width: `${(b.count / max) * 100}%` }}
              />
            </div>
            <span className="text-right text-muted-foreground">{b.count}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function MiniSplit({ passed, failed }: { passed: number; failed: number }) {
  const total = Math.max(1, passed + failed);
  return (
    <div className="flex h-2 w-28 overflow-hidden rounded-sm ring-1 ring-border" title={`${passed} handled, ${failed} not`}>
      <div className="bg-primary/80" style={{ width: `${(passed / total) * 100}%` }} />
      <div className="bg-destructive/70" style={{ width: `${(failed / total) * 100}%` }} />
    </div>
  );
}
