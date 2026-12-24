export default function ProtectedLoading() {
  return (
    <div
      aria-busy="true"
      aria-label="Memuat halaman..."
      className="flex h-full flex-col gap-5 p-6"
    >
      <div className="flex items-center justify-between gap-4">
        <div className="flex flex-col gap-2">
          <div className="h-7 w-48 animate-pulse rounded-lg bg-surface-tonal" />
          <div className="h-4 w-72 animate-pulse rounded-md bg-surface-tonal" />
        </div>
        <div className="h-11 w-36 animate-pulse rounded-full bg-surface-tonal" />
      </div>

      <div className="h-11 w-full max-w-md animate-pulse rounded-full bg-surface-tonal" />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 6 }).map((_, idx) => (
          <div
            key={idx}
            className="h-36 animate-pulse rounded-2xl border border-border-subtle bg-surface"
          />
        ))}
      </div>
    </div>
  );
}
