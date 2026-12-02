import { ClerkProvider } from "@clerk/nextjs";
import type { Metadata, Viewport } from "next";
import AppProviders from "@/components/providers/AppProviders";
import "./globals.css";

export const metadata: Metadata = {
  title: "AV Care | Human-Centered Healthcare & Clinic Coordination",
  description:
    "Explore medical departments, find the right specialist, schedule appointments step by step, and manage your care clearly with AV Care.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="scroll-smooth">
      <body className="antialiased text-[#0F1F2E] bg-[#F7F9FB] font-sans selection:bg-[#1B56DB]/15 selection:text-[#1B56DB]">
        <ClerkProvider>
          <AppProviders>{children}</AppProviders>
        </ClerkProvider>
      </body>
    </html>
  );
}