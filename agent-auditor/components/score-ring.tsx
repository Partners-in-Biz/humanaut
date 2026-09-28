export function ScoreRing({
  score,
  letter,
  size = 132,
}: {
  score: number | null;
  letter: string | null;
  size?: number;
}) {
  const value = score ?? 0;
  const r = 42;
  const c = 2 * Math.PI * r;
  const offset = c - (Math.max(0, Math.min(100, value)) / 100) * c;
  return (
    <div className="flex items-center gap-5">
      <svg width={size} height={size} viewBox="0 0 100 100" aria-label={`Score ${value}`}>
        <circle cx="50" cy="50" r={r} fill="none" stroke="var(--border)" strokeWidth="6" />
        <circle
          cx="50"
          cy="50"
          r={r}
          fill="none"
          stroke="var(--primary)"
          strokeWidth="6"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={offset}
          transform="rotate(-90 50 50)"
        />
        <text
          x="50"
          y="48"
          textAnchor="middle"
          className="fill-foreground"
          fontSize="18"
          fontFamily="var(--font-serif), serif"
        >
          {letter ?? "n/a"}
        </text>
        <text x="50" y="64" textAnchor="middle" fontSize="8" fill="#93a7be">
          {score == null ? "pending" : `${score.toFixed(1)}%`}
        </text>
      </svg>
    </div>
  );
}
