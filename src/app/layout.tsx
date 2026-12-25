import type { Metadata, Viewport } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import { cookies } from "next/headers";
import "@/app/globals.css";
import { ToastProvider } from "@/components/ui/toast";
import { I18nProvider } from "@/lib/i18n/i18n-provider";
import {
  getHtmlLang,
  LANGUAGE_COOKIE_NAME,
  parseAppLanguage,
} from "@/lib/i18n/types";
import { ThemeProvider } from "@/lib/theme/theme-provider";
import {
  getThemeDataAttribute,
  getThemeDefinition,
  parseAppTheme,
  THEME_COOKIE_NAME,
} from "@/lib/theme/themes";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-mono-receipt",
  display: "swap",
});

export async function generateViewport(): Promise<Viewport> {
  const cookieStore = await cookies();
  const initialTheme = parseAppTheme(
    cookieStore.get(THEME_COOKIE_NAME)?.value,
  );
  return {
    width: "device-width",
    initialScale: 1,
    viewportFit: "cover",
    themeColor: getThemeDefinition(initialTheme).themeColor,
  };
}

export const metadata: Metadata = {
  title: "Paman Kasir Web",
  description:
    "Sistem kasir web & tablet modern untuk F&B dan retail — cetak struk thermal 58mm.",
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const cookieStore = await cookies();
  const initialLanguage = parseAppLanguage(
    cookieStore.get(LANGUAGE_COOKIE_NAME)?.value,
  );
  const initialTheme = parseAppTheme(
    cookieStore.get(THEME_COOKIE_NAME)?.value,
  );

  return (
    <html
      lang={getHtmlLang(initialLanguage)}
      data-theme={getThemeDataAttribute(initialTheme)}
      className={`${inter.variable} ${jetbrainsMono.variable}`}
    >
      <body className="min-h-dvh bg-canvas font-sans text-ink-primary antialiased">
        <ThemeProvider initialTheme={initialTheme}>
          <I18nProvider initialLanguage={initialLanguage}>
            <ToastProvider>{children}</ToastProvider>
          </I18nProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
