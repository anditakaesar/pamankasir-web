import type { Metadata } from "next";
import "@/app/globals.css";

export const metadata: Metadata = {
  title: "Paman Kasir Web",
  description: "POS on the web",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en">
      <body className="flex min-h-full flex-col">{children}</body>
    </html>
  );
}
