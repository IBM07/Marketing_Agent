import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque, Manrope, Space_Mono } from "next/font/google";
import { ClerkProvider } from "@clerk/nextjs";
import "./globals.css";
import SmoothScroll from "@/components/providers/SmoothScroll";
import PointerFx from "@/components/providers/PointerFx";
import { Toaster } from "@/components/ui/Toast";

const display = Bricolage_Grotesque({ subsets: ["latin"], variable: "--font-display" });
const body = Manrope({ subsets: ["latin"], variable: "--font-body" });
const mono = Space_Mono({ subsets: ["latin"], weight: ["400", "700"], variable: "--font-mono" });

const title = "HyperDrive AI | Verified leads from the live web";
const description =
  "Describe an audience in one sentence. HyperDrive searches the live web, extracts contacts, checks each one against its source, and sends your campaign. Free and open source.";
const url = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";

export const metadata: Metadata = {
  metadataBase: new URL(url),
  title,
  description,
  openGraph: { title, description, url, siteName: "HyperDrive AI", locale: "en_US", type: "website" },
  twitter: { card: "summary_large_image", title, description },
  alternates: { canonical: "/" },
};

export const viewport: Viewport = { themeColor: "#04070d" };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <ClerkProvider signInFallbackRedirectUrl="/dashboard" signUpFallbackRedirectUrl="/dashboard">
      <html lang="en" className={`dark ${display.variable} ${body.variable} ${mono.variable}`}>
        <body className="min-h-screen">
          <SmoothScroll>{children}</SmoothScroll>
          <PointerFx />
          <Toaster />
          <div className="grain" aria-hidden />
        </body>
      </html>
    </ClerkProvider>
  );
}
