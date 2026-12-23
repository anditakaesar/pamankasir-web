export default function SalesPage() {
  return (
    <main className="flex min-h-screen flex-col gap-2 bg-background p-6 text-foreground">
      <div className="flex basis-1/2 flex-row gap-2">
        <label className="flex h-10.5 flex-1 items-center gap-2 rounded-lg border border-slate-300 bg-background px-3 text-sm text-foreground focus-within:border-indigo-600 focus-within:ring-2 focus-within:ring-indigo-600/20">
          <svg
            className="size-4 shrink-0 text-slate-400"
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 24 24"
          >
            <g
              strokeLinejoin="round"
              strokeLinecap="round"
              strokeWidth="2.5"
              fill="none"
              stroke="currentColor"
            >
              <circle cx="11" cy="11" r="8"></circle>
              <path d="m21 21-4.3-4.3"></path>
            </g>
          </svg>
          <input
            className="w-full bg-transparent text-foreground placeholder:text-slate-400 focus:outline-none"
            type="search"
            required
            placeholder="Search"
          />
        </label>
        <button
          type="button"
          className="inline-flex h-10.5 cursor-pointer items-center justify-center rounded-lg bg-indigo-600 px-4 text-sm/5 font-medium text-white transition-colors hover:bg-indigo-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 disabled:pointer-events-none disabled:opacity-50"
        >
          Change View
        </button>
      </div>

      <div className="flex flex-col gap-4">
        {/* item */}
        <div className="flex flex-row rounded-lg bg-slate-100 p-4 text-slate-900 shadow-xl dark:bg-slate-800 dark:text-slate-100">
          <div className="flex size-32 flex-row items-center justify-center rounded-md bg-indigo-100 text-indigo-700 shadow-2xl dark:bg-indigo-900/50 dark:text-indigo-200">
            Image
          </div>
          <div className="flex flex-col p-6">
            <p className="text-4xl font-bold">Aromanina Mix 15</p>
            <p className="text-2xl font-semibold">
              <span>Rp 38.000</span> . Opsi
            </p>
          </div>
        </div>

        <div className="flex flex-row rounded-lg bg-slate-100 p-4 text-slate-900 shadow-xl dark:bg-slate-800 dark:text-slate-100">
          <div className="flex size-32 flex-row items-center justify-center rounded-md bg-indigo-100 text-indigo-700 shadow-2xl dark:bg-indigo-900/50 dark:text-indigo-200">
            Image
          </div>
          <div className="flex flex-col p-6">
            <p className="text-4xl font-bold">Aromanina Mix 10</p>
            <p className="text-2xl">Rp 28.000 | Opsi</p>
          </div>
        </div>
      </div>
    </main>
  );
}
