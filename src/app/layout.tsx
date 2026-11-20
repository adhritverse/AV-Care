import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "AV-Care Hospital | Advanced Healthcare, Compassionate Care",
  description: "Experience luxury, modern, and production-quality healthcare at AV-Care Hospital. Featuring advanced medical technologies, world-class specialists, and customized treatment programs.",
  keywords: ["AV-Care Hospital", "luxury healthcare", "advanced medical technology", "best cardiologists", "modern surgery clinic", "private hospital", "expert doctors"],
  authors: [{ name: "AV-Care Hospital Editorial Team" }],
  creator: "AV-Care Hospital",
  publisher: "AV-Care Hospital Group",
  formatDetection: {
    email: false,
    address: true,
    telephone: true,
  },
  openGraph: {
    title: "AV-Care Hospital | Advanced Healthcare & Compassionate Care",
    description: "Welcome to AV-Care Hospital, offering state-of-the-art diagnostics, treatments, and compassionate patient recovery plans. Discover our departments, elite doctors, and custom checkup packages.",
    url: "https://av-care.vercel.app",
    siteName: "AV-Care Hospital",
    locale: "en_US",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "AV-Care Hospital | Modern Private Healthcare",
    description: "Experience premium, state-of-the-art medical services at AV-Care Hospital.",
  },
  robots: {
    index: true,
    follow: true,
  },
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
      <body
        className="antialiased text-navy-dark bg-hospital-bg font-sans selection:bg-primary/20 selection:text-secondary"
      >
        {children}
      </body>
    </html>
  );
}
