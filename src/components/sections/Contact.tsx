"use client";

import { MapPin, Phone, Mail, Clock, Sparkles, Navigation, Send, LucideIcon } from "lucide-react";

interface ContactDetail {
  title: string;
  value: string;
  subValue?: string;
  icon: LucideIcon;
  actionText?: string;
  actionLink?: string;
}


const contactDetails: ContactDetail[] = [
  {
    title: "Hospital Address",
    value: "Adhritverse Technologies",
    subValue: "Indore, Madhya Pradesh, India",
    icon: MapPin,
    actionText: "Get Directions",
    actionLink: "https://maps.google.com/?q=Adhritverse+technologies+Indore",
  },
  {
    title: "Helplines & ER Desk",
    value: "+91 9926961969",
    subValue: "Direct helpline: 9926961969",
    icon: Phone,
    actionText: "Call ER Direct",
    actionLink: "tel:9926961969",
  },
  {
    title: "Electronic Mail Support",
    value: "anmoldiscord4328@gmail.com",
    subValue: "Billing & Queries: anmoldiscord4328@gmail.com",
    icon: Mail,
    actionText: "Email Support Desk",
    actionLink: "mailto:anmoldiscord4328@gmail.com",
  },
];

export default function Contact() {
  return (
    <section id="contact" className="py-24 md:py-32 bg-hospital-bg relative overflow-hidden">
      <div className="absolute inset-0 medical-pattern-bg opacity-30 -z-10" />

      <div className="max-w-7xl mx-auto px-6 md:px-12">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-16 items-stretch">
          
          {/* Left Column: Contact Cards */}
          <div className="lg:col-span-5 flex flex-col justify-between text-left select-none">
            <div>
              <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-primary/10 rounded-full text-primary font-bold text-xs uppercase tracking-wider mb-4">
                <Sparkles className="w-3.5 h-3.5" />
                <span>Contact Channels</span>
              </span>

              <h2 className="font-serif text-4xl md:text-5xl font-bold text-navy-dark tracking-tight leading-[1.1] mb-6">
                Get in Touch With
                <br />
                <span className="text-transparent bg-clip-text bg-gradient-to-r from-primary to-secondary font-sans font-medium italic">
                  Our Support Wings.
                </span>
              </h2>

              <p className="text-xs md:text-sm text-navy-light leading-relaxed mb-8">
                Reach out to our information desk. If you are experiencing a life-threatening situation, please call our 24/7 ER hotline directly.
              </p>
            </div>

            {/* Quick Details Cards */}
            <div className="space-y-6 mb-8">
              {contactDetails.map((detail) => {
                const Icon = detail.icon;
                return (
                  <div key={detail.title} className="flex gap-4 p-5 bg-white border border-slate-100 rounded-2xl shadow-sm hover:shadow-md transition-all">
                    <div className="p-3 bg-primary/10 rounded-xl h-fit text-primary">
                      <Icon className="w-5 h-5" />
                    </div>
                    <div>
                      <h4 className="text-xs font-bold text-navy-dark">{detail.title}</h4>
                      <p className="text-xs font-bold text-navy-light mt-1.5">{detail.value}</p>
                      {detail.subValue && <p className="text-[10px] text-slate-400 font-semibold mt-0.5">{detail.subValue}</p>}
                      {detail.actionText && detail.actionLink && (
                        <a
                          href={detail.actionLink}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-[10px] font-bold text-primary hover:text-secondary mt-2.5 transition-colors"
                        >
                          <span>{detail.actionText}</span>
                          <Navigation className="w-3 h-3" />
                        </a>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Clinical Operating Hours Card */}
            <div className="p-5 bg-slate-50 border border-slate-150 rounded-2xl flex flex-col gap-4">
              <div className="flex items-center gap-2 text-navy-dark">
                <Clock className="w-4 h-4 text-primary" />
                <span className="text-xs font-bold uppercase tracking-wider">Clinical Working Hours</span>
              </div>
              <div className="grid grid-cols-2 gap-4 text-left">
                <div>
                  <span className="text-[10px] text-slate-400 font-semibold block">Trauma & ER</span>
                  <span className="text-[11px] font-bold text-red-500 uppercase">24/7 (Always Open)</span>
                </div>
                <div>
                  <span className="text-[10px] text-slate-400 font-semibold block">Radiology & Labs</span>
                  <span className="text-[11px] font-bold text-navy-dark">Mon-Sat (6am - 10pm)</span>
                </div>
                <div className="col-span-2 pt-1 border-t border-slate-200/55">
                  <span className="text-[10px] text-slate-400 font-semibold block">Outpatient Clinics</span>
                  <span className="text-[11px] font-bold text-navy-dark">Monday - Friday (8:00 AM - 6:00 PM)</span>
                </div>
              </div>
            </div>
          </div>

          {/* Right Column: Google Maps Embed Dashboard */}
          <div className="lg:col-span-7 flex flex-col justify-center">
            <div className="bg-white border border-slate-100 rounded-[20px] shadow-lg p-3 flex flex-col h-[520px] md:h-[550px] relative overflow-hidden">
              
              {/* Map Header details */}
              <div className="p-4 bg-slate-50 rounded-xl border border-slate-100 flex items-center justify-between z-10 relative">
                <div>
                  <h4 className="text-xs font-bold text-navy-dark">AV-Care Main Campus Location Map</h4>
                  <p className="text-[10px] text-slate-400 font-semibold mt-0.5">Adhritverse Technologies &bull; Indore, MP</p>
                </div>
                <a
                  href="https://maps.google.com/?q=Adhritverse+technologies+Indore"
                  target="_blank"
                  rel="noreferrer"
                  className="px-4 py-2 bg-primary hover:bg-secondary text-white font-bold text-[10px] uppercase tracking-wider rounded-lg shadow-sm flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <Send className="w-3 h-3" />
                  <span>Navigate</span>
                </a>
              </div>

              {/* Embedded Interactive Google Map */}
              <div className="flex-grow relative rounded-xl mt-3 overflow-hidden border border-slate-100">
                <iframe
                  src="https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d3679.113760173543!2d75.88322737534669!3d22.761159126033267!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x396303f2cbbf14d7%3A0x43489a58f7f43af1!2sAdhritverse%20technologies!5e0!3m2!1sen!2sin!4v1795165691836!5m2!1sen!2sin"
                  width="100%"
                  height="100%"
                  style={{ border: 0 }}
                  allowFullScreen={true}
                  loading="lazy"
                  referrerPolicy="strict-origin-when-cross-origin"
                  title="AV-Care Hospital Location Map"
                  className="w-full h-full"
                />
              </div>

              {/* Map Footer status */}
              <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-100 flex items-center gap-2 mt-3 select-none text-left">
                <span className="relative flex h-2 w-2">
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
                </span>
                <span className="text-[10px] font-bold text-navy-light">Direct Google Maps navigation online. On-site visitor & valet parking available.</span>
              </div>

            </div>
          </div>

        </div>
      </div>
    </section>
  );
}
