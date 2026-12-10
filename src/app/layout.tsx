import type { Metadata, Viewport } from "next";

import { inter } from "./fonts";

import "./globals.css";

export const metadata: Metadata = {
  title: "glyph",
  applicationName: "glyph",
  description: "a party game of guessing ideas from pictures",
  appleWebApp: {
    capable: true,
    title: "glyph",
    statusBarStyle: "black-translucent",
  },
};

export const viewport: Viewport = {
  themeColor: "#f7f5f1",
  width: "device-width",
  initialScale: 1,
  minimumScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className={inter.className}>
        <main id="app-main">{children}</main>
      </body>
    </html>
  );
}
