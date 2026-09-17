export default function Home() {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col justify-center gap-6 px-6 py-16">
      <p className="text-sm font-medium tracking-wide text-emerald-700">
        ReviveBot API
      </p>
      <h1 className="text-4xl font-semibold tracking-tight">
        Waitlist recovery for canceled bookings
      </h1>
      <p className="text-lg leading-relaxed text-zinc-600">
        Cancellation webhooks match POPIA-opted-in leads, send a Yoco deposit
        link over SMS Portal, and roll to the next contact after the hold timer
        via QStash.
      </p>
      <ul className="space-y-2 font-mono text-sm text-zinc-700">
        <li>POST /api/webhooks/cancellation</li>
        <li>POST /api/webhooks/yoco</li>
        <li>POST /api/webhooks/qstash/expire</li>
        <li>GET /api/health</li>
      </ul>
    </main>
  );
}
