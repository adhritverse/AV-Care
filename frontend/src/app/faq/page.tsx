"use client";

import React, { useMemo, useState } from "react";
import { ChevronDown, Search } from "lucide-react";
import PublicPageLayout from "@/components/layout/PublicPageLayout";
import { FAQ_ITEMS } from "@/constants/hospitalData";

const FAQ_CATEGORIES = [
  "All",
  "Appointments",
  "Medical Records",
  "Doctors & Visits",
  "Platform & Privacy",
] as const;

export default function FAQPage() {
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState<string>("All");
  const [openQuestion, setOpenQuestion] = useState<string | null>(FAQ_ITEMS[0]?.question || null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return FAQ_ITEMS.filter((item) => {
      const catOk = category === "All" || item.category === category;
      const qOk =
        !q ||
        item.question.toLowerCase().includes(q) ||
        item.answer.toLowerCase().includes(q);
      return catOk && qOk;
    });
  }, [search, category]);

  return (
    <PublicPageLayout>
      <section className="bg-white border-b border-[#E2E8F0] py-12">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 space-y-5">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.08em] text-[#0D9488]">
              Patient Help Center
            </p>
            <h1 className="text-3xl font-bold text-[#0F1F2E] tracking-tight mt-1">
              Frequently Asked Questions
            </h1>
          </div>

          <div className="relative">
            <Search className="w-4 h-4 text-[#64748B] absolute left-3.5 top-3" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search questions about visits, records, or access..."
              className="w-full pl-10 pr-4 py-2.5 rounded-lg border border-[#E2E8F0] bg-[#F7F9FB] focus:bg-white focus:border-[#1B56DB] focus:outline-none text-sm"
            />
          </div>

          <div className="flex flex-wrap gap-2">
            {FAQ_CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                className={`px-3 py-1.5 rounded-full text-xs font-semibold border cursor-pointer transition-colors ${
                  category === cat
                    ? "bg-[#1B56DB] text-white border-[#1B56DB]"
                    : "bg-white text-[#334155] border-[#E2E8F0] hover:bg-[#F7F9FB]"
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>
      </section>

      <section className="py-12">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
          {filtered.length === 0 ? (
            <div className="bg-white border border-[#E2E8F0] rounded-2xl p-8 text-center text-sm text-[#64748B]">
              No matching questions found. Try clearing your search filter.
            </div>
          ) : (
            <div className="bg-white border border-[#E2E8F0] rounded-2xl divide-y divide-[#E2E8F0]">
              {filtered.map((item) => {
                const isOpen = openQuestion === item.question;
                return (
                  <div key={item.question} className="p-5">
                    <button
                      type="button"
                      onClick={() => setOpenQuestion(isOpen ? null : item.question)}
                      className="w-full flex items-center justify-between gap-4 text-left font-semibold text-sm text-[#0F1F2E] cursor-pointer"
                    >
                      <span>{item.question}</span>
                      <ChevronDown
                        className={`w-4 h-4 text-[#64748B] shrink-0 transition-transform ${
                          isOpen ? "rotate-180" : ""
                        }`}
                      />
                    </button>
                    {isOpen && (
                      <p className="text-sm text-[#334155] mt-3 leading-relaxed">{item.answer}</p>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>
    </PublicPageLayout>
  );
}
