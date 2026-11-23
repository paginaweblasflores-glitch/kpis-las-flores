export default function Loading() {
  return (
    <div className="mx-auto max-w-[1400px]" aria-label="Cargando página">
      <div className="mb-6 h-16 animate-pulse rounded-2xl border border-line bg-white" />
      <div className="mb-6 flex gap-2">
        <div className="h-10 w-36 animate-pulse rounded-xl border border-line bg-white" />
        <div className="h-10 w-32 animate-pulse rounded-xl border border-line bg-white" />
      </div>
      <div className="space-y-4">
        {[0, 1, 2].map((i) => (
          <div key={i} className="h-32 animate-pulse rounded-2xl border border-line bg-white" />
        ))}
      </div>
    </div>
  );
}
