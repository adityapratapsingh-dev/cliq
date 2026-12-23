import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { CliqProvider } from "@/components/CliqProvider";
import { Providers } from "@/components/Providers";
import { ThemeProvider, themeBootstrapScript } from "@/components/ThemeProvider";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Cliq — Find Your Cliq",
  description:
    "Cliq is where teens share videos, photos and thoughts, upgrade the best posts, and find friends who match their vibe. Find your Cliq. Share your vibe.",
  applicationName: "Cliq",
  manifest: "/manifest.webmanifest",
  appleWebApp: { capable: true, title: "Cliq", statusBarStyle: "black-translucent" },
  icons: { icon: [{ url: "/icon.svg", type: "image/svg+xml" }], apple: "/icon.svg" },
  keywords: ["Cliq", "teen social app", "share videos", "make friends", "social feed"],
};

export const viewport: Viewport = {
  themeColor: "#0B0C0E",
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
  viewportFit: "cover",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" data-theme="dark" className="dark" suppressHydrationWarning>
      <head>
        {/* Applies the saved theme before first paint — no flash of the wrong theme. */}
        <script dangerouslySetInnerHTML={{ __html: themeBootstrapScript }} />
      </head>
      <body className={`${geistSans.variable} ${geistMono.variable} min-h-dvh bg-canvas text-ink antialiased`}>
        <Providers>
          <ThemeProvider>
            <CliqProvider>{children}</CliqProvider>
          </ThemeProvider>
        </Providers>
      </body>
    </html>
  );
}
