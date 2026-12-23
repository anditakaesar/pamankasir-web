import type { Metadata } from "next";
import "@/app/globals.css";

export const metadata: Metadata = {
  title: "Paman Kasir Web - Sales Page",
  description: "POS on the web",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en">
      <body className="flex flex-col">
        <nav className="flex min-h-16 w-full items-center bg-background px-2 shadow-sm">
          <div className="flex-none">
            <button
              type="button"
              className="inline-flex size-10 cursor-pointer items-center justify-center rounded-lg text-foreground transition-colors hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 dark:hover:bg-slate-800"
            >
              <svg
                aria-label="Menu"
                xmlns="http://www.w3.org/2000/svg"
                fill="none"
                viewBox="0 0 24 24"
                className="inline-block h-5 w-5 stroke-current"
              >
                {" "}
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth="2"
                  d="M4 6h16M4 12h16M4 18h16"
                ></path>{" "}
              </svg>
            </button>
          </div>
          <div className="flex-1">
            <a className="inline-flex items-center rounded-lg px-3 py-2 text-xl font-semibold text-foreground transition-colors hover:bg-slate-100 dark:hover:bg-slate-800">
              Paman Kasir Web
            </a>
          </div>
          <div className="flex-none">
            <button
              type="button"
              className="inline-flex size-10 cursor-pointer items-center justify-center rounded-lg text-foreground transition-colors hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 dark:hover:bg-slate-800"
            >
              <svg
                aria-label="More"
                xmlns="http://www.w3.org/2000/svg"
                fill="none"
                viewBox="0 0 24 24"
                className="inline-block h-5 w-5 stroke-current"
              >
                {" "}
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth="2"
                  d="M5 12h.01M12 12h.01M19 12h.01M6 12a1 1 0 11-2 0 1 1 0 012 0zm7 0a1 1 0 11-2 0 1 1 0 012 0zm7 0a1 1 0 11-2 0 1 1 0 012 0z"
                ></path>{" "}
              </svg>
            </button>
          </div>
        </nav>
        {children}
      </body>
    </html>
  );
}
