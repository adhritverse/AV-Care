import React from "react";
import PublicNavbar from "@/components/layout/PublicNavbar";
import PublicFooter from "@/components/layout/PublicFooter";
import FloatingEmergency from "@/components/FloatingEmergency";
import ScrollToTop from "@/components/ScrollToTop";

export default function PublicPageLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen flex flex-col bg-[#F6FAFD]">
      <PublicNavbar />
      <main className="flex-1">{children}</main>
      <PublicFooter />
      <FloatingEmergency />
      <ScrollToTop />
    </div>
  );
}
