export default async function PaymentCancelPage({
  searchParams,
}: {
  searchParams: Promise<{ offer?: string }>;
}) {
  const { offer } = await searchParams;
  return (
    <main className="mx-auto flex max-w-lg flex-1 flex-col justify-center gap-3 px-6 py-16">
      <h1 className="text-2xl font-semibold">Payment canceled</h1>
      <p className="text-zinc-600">
        No charge was made. The slot may be offered to the next person on the
        waitlist when this hold expires.
      </p>
      {offer ? (
        <p className="font-mono text-xs text-zinc-500">Offer {offer}</p>
      ) : null}
    </main>
  );
}
