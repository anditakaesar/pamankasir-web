import Image from "next/image";

export default function Home() {
  return (
    <main className="flex min-h-screen items-center justify-center p-6">
      <section
        aria-labelledby="login-heading"
        className="flex w-full max-w-105 flex-col gap-6 rounded-2xl border border-slate-200 bg-background p-8 shadow-xs"
      >
        <header className="flex flex-col items-center gap-3 text-center">
          <div
            className="flex size-10 items-center justify-center rounded-xl bg-indigo-600 text-white"
            aria-hidden="true"
          >
            <svg
              className="size-5"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M12 2L2 7l10 5 10-5-10-5z" />
              <path d="M2 17l10 5 10-5" />
              <path d="M2 12l10 5 10-5" />
            </svg>
          </div>

          <div className="flex flex-col gap-1">
            <h1
              id="login-heading"
              className="text-2xl/8 font-semibold tracking-tight text-indigo-600"
            >
              Sign in to your account
            </h1>
          </div>
        </header>

        <form action="#" method="post" className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="email"
              className="text-sm/5 font-medium text-slate-700 dark:text-slate-300"
            >
              Email address
            </label>
            <input
              id="email"
              name="email"
              type="email"
              autoComplete="email"
              required
              placeholder="you@example.com"
              className="h-10.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 text-sm/5 text-slate-900 transition-colors placeholder:text-slate-400 focus:border-indigo-600 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600/20"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between">
              <label
                htmlFor="password"
                className="text-sm/5 font-medium text-slate-700 dark:text-slate-300"
              >
                Password
              </label>
            </div>
            <input
              id="password"
              name="password"
              type="password"
              autoComplete="current-password"
              required
              placeholder="••••••••"
              className="h-10.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 text-sm/5 text-slate-900 transition-colors placeholder:text-slate-400 focus:border-indigo-600 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600/20"
            />
          </div>

          <button
            type="submit"
            className="inline-flex h-10.5 cursor-pointer items-center justify-center rounded-lg bg-indigo-600 px-4 text-sm/5 font-medium text-white transition-colors hover:bg-indigo-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 disabled:pointer-events-none disabled:opacity-50"
          >
            Sign in
          </button>
        </form>

        <div
          className="flex items-center gap-3"
          role="separator"
          aria-label="Or continue with"
        >
          <div className="h-px flex-1 bg-slate-200"></div>
          <span className="text-xs/4 font-medium text-slate-500">
            Or continue with
          </span>
          <div className="h-px flex-1 bg-slate-200"></div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            className="inline-flex h-10.5 cursor-pointer items-center justify-center rounded-lg bg-indigo-600 px-4 text-sm/5 font-medium text-white transition-colors hover:bg-indigo-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 disabled:pointer-events-none disabled:opacity-50"
          >
            Google
          </button>
          <button
            type="button"
            className="inline-flex h-10.5 cursor-pointer items-center justify-center rounded-lg bg-indigo-600 px-4 text-sm/5 font-medium text-white transition-colors hover:bg-indigo-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 disabled:pointer-events-none disabled:opacity-50"
          >
            GitHub
          </button>
        </div>
      </section>
    </main>
  );
}
