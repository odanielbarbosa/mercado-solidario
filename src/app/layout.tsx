import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Mercado Solidário",
  description:
    "Controle mobile de arrecadações, estoque de alimentos, famílias, cestas e relatório anual.",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "Mercado Solidário",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#065f46",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="pt-BR">
      <body className="min-h-dvh bg-stone-200/70 text-stone-900">
        {children}
      </body>
    </html>
  );
}
