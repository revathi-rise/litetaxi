'use client';

import { useState, useEffect } from 'react';
import {
  Award,
  BadgeCheck,
  Calendar,
  Download,
  ExternalLink,
  ShieldCheck,
  X,
  ZoomIn,
} from 'lucide-react';

interface Certificate {
  id: string;
  title: string;
  issuer: string;
  issuedDate: string;
  credentialId: string;
  signatory: string;
  verifyUrl: string;
  imageUrl: string;
  pdfUrl: string;
  summary: string;
  competencies: string[];
}

const certificates: Certificate[] = [
  {
    id: 'agile-great-learning',
    title: 'Agile Certification',
    issuer: 'Great Learning',
    issuedDate: 'December 17, 2026',
    credentialId: 'UDHZHBRH',
    signatory: 'Harish Subramanian · Academic Director, Great Learning',
    verifyUrl: 'https://www.mygreatlearning.com/certificate/UDHZHBRH',
    imageUrl: '/certificates/agile-certification-great-learning.jpg',
    pdfUrl: '/certificates/agile-certification-great-learning.pdf',
    summary:
      'Verified certification covering Agile principles, iterative sprint planning, Scrum ceremonies, cross-functional developer & QA collaboration, and continuous delivery workflows.',
    competencies: [
      'Agile Methodologies',
      'Scrum & Sprint Planning',
      'Iterative Delivery',
      'Cross-Functional Leadership',
      'Continuous Improvement',
    ],
  },
];

export default function Certifications() {
  const [activeCert, setActiveCert] = useState<Certificate | null>(null);

  useEffect(() => {
    if (!activeCert) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setActiveCert(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeCert]);

  return (
    <section id="certifications" className="py-24 relative overflow-hidden">
      {/* Subtle ambient background accents */}
      <div className="absolute top-1/2 left-1/4 -translate-y-1/2 w-[420px] h-[420px] bg-cyan-500/10 rounded-full blur-[130px] pointer-events-none -z-10" />
      <div className="absolute top-1/3 right-1/4 w-[380px] h-[380px] bg-purple-600/10 rounded-full blur-[130px] pointer-events-none -z-10" />

      <div className="max-w-7xl mx-auto px-6 sm:px-8">
        {/* Section Header */}
        <div className="text-center max-w-3xl mx-auto mb-14">
          <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-cyan-500/10 border border-cyan-500/25 text-cyan-300 text-xs font-semibold mb-3">
            <BadgeCheck className="w-3.5 h-3.5 text-cyan-400" />
            <span>Verified Credentials</span>
          </div>
          <h2 className="text-3xl sm:text-4xl font-extrabold text-white tracking-tight mb-4">
            Certifications &amp; <span className="gradient-text">Accreditations</span>
          </h2>
          <p className="text-slate-400 text-base sm:text-lg">
            Industry-verified credentials backing hands-on Agile engineering leadership and software delivery.
          </p>
        </div>

        {/* Featured Certificate Cards */}
        <div className="max-w-5xl mx-auto space-y-8">
          {certificates.map((cert) => (
            <div
              key={cert.id}
              className="glass-card rounded-3xl p-6 sm:p-8 lg:p-10 border border-cyan-500/25 hover:border-cyan-400/50 transition-all shadow-2xl shadow-purple-950/30 relative overflow-hidden"
            >
              {/* Top Highlight Strip */}
              <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-purple-500 via-cyan-400 to-indigo-500" />

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
                {/* Left: Clickable Certificate Preview */}
                <div className="lg:col-span-6">
                  <button
                    type="button"
                    onClick={() => setActiveCert(cert)}
                    className="group relative block w-full rounded-2xl overflow-hidden border border-white/15 bg-white shadow-2xl shadow-black/50 focus:outline-none focus:ring-2 focus:ring-cyan-400"
                    aria-label={`Inspect ${cert.title} certificate`}
                  >
                    <img
                      src={cert.imageUrl}
                      alt={`${cert.title} certificate awarded to Revathi K. by ${cert.issuer}`}
                      className="w-full h-auto object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                    />
                    <div className="absolute inset-0 bg-slate-950/0 group-hover:bg-slate-950/45 transition-colors flex items-center justify-center">
                      <span className="opacity-0 group-hover:opacity-100 translate-y-2 group-hover:translate-y-0 transition-all inline-flex items-center gap-2 px-4 py-2 rounded-full bg-slate-950/90 border border-cyan-400/50 text-white text-xs font-bold shadow-xl">
                        <ZoomIn className="w-4 h-4 text-cyan-400" />
                        <span>Click to View Full Certificate</span>
                      </span>
                    </div>
                  </button>
                </div>

                {/* Right: Credential Details & Actions */}
                <div className="lg:col-span-6 flex flex-col items-start text-left">
                  <div className="flex flex-wrap items-center gap-2 mb-3">
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-xs font-bold">
                      <ShieldCheck className="w-3.5 h-3.5" />
                      <span>Verified Certificate</span>
                    </span>
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-purple-500/15 border border-purple-500/30 text-purple-300 text-xs font-semibold">
                      <Award className="w-3.5 h-3.5" />
                      <span>{cert.issuer}</span>
                    </span>
                  </div>

                  <h3 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight mb-2">
                    {cert.title}
                  </h3>

                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-slate-400 mb-4 font-mono">
                    <span className="inline-flex items-center gap-1.5 text-cyan-300">
                      <Calendar className="w-3.5 h-3.5" />
                      <span>Completed {cert.issuedDate}</span>
                    </span>
                    <span className="text-slate-600">•</span>
                    <span>
                      ID: <strong className="text-slate-200">{cert.credentialId}</strong>
                    </span>
                  </div>

                  <p className="text-sm text-slate-300 leading-relaxed mb-5">
                    {cert.summary}
                  </p>

                  {/* Competencies */}
                  <div className="flex flex-wrap gap-2 mb-6">
                    {cert.competencies.map((item) => (
                      <span
                        key={item}
                        className="px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-slate-900/90 border border-slate-700/80 text-slate-300"
                      >
                        {item}
                      </span>
                    ))}
                  </div>

                  {/* Action Buttons */}
                  <div className="flex flex-wrap items-center gap-3 w-full">
                    <button
                      type="button"
                      onClick={() => setActiveCert(cert)}
                      className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl font-bold text-xs sm:text-sm text-white bg-gradient-to-r from-purple-600 via-indigo-600 to-cyan-600 hover:from-purple-500 hover:to-cyan-500 shadow-lg shadow-purple-600/25 transition-all hover:-translate-y-0.5"
                    >
                      <ZoomIn className="w-4 h-4" />
                      <span>View Certificate</span>
                    </button>

                    <a
                      href={cert.verifyUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl font-bold text-xs sm:text-sm text-cyan-300 border border-cyan-500/40 bg-cyan-500/10 hover:bg-cyan-500/20 hover:text-white transition-all"
                    >
                      <BadgeCheck className="w-4 h-4" />
                      <span>Verify Online</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>

                    <a
                      href={cert.pdfUrl}
                      download="Revathi-K-Agile-Certification.pdf"
                      className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl font-bold text-xs sm:text-sm text-slate-300 border border-slate-700 bg-slate-900/70 hover:border-purple-500/50 hover:text-white transition-all"
                    >
                      <Download className="w-4 h-4 text-purple-400" />
                      <span>PDF</span>
                    </a>
                  </div>

                  <p className="text-[11px] text-slate-500 mt-4">
                    Authorized by {cert.signatory}
                  </p>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Full-Screen Certificate Lightbox Modal */}
      {activeCert && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-black/90 backdrop-blur-md animate-in fade-in duration-200"
          onClick={() => setActiveCert(null)}
          role="dialog"
          aria-modal="true"
          aria-label={activeCert.title}
        >
          <div
            className="bg-slate-900 border border-cyan-500/40 rounded-3xl max-w-5xl w-full max-h-[94vh] overflow-y-auto p-4 sm:p-6 shadow-2xl relative"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Top Bar */}
            <div className="flex flex-wrap items-center justify-between gap-3 pb-4 mb-4 border-b border-slate-800 pr-10">
              <div>
                <div className="flex items-center gap-2 text-xs font-bold text-cyan-400">
                  <BadgeCheck className="w-4 h-4" />
                  <span>{activeCert.issuer} · Credential ID {activeCert.credentialId}</span>
                </div>
                <h3 className="text-lg sm:text-xl font-extrabold text-white mt-0.5">
                  {activeCert.title}
                </h3>
              </div>

              <div className="flex items-center gap-2.5">
                <a
                  href={activeCert.verifyUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold text-cyan-300 border border-cyan-500/40 bg-cyan-500/10 hover:bg-cyan-500/20 hover:text-white transition-all"
                >
                  <span>Verify on Great Learning</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
                <a
                  href={activeCert.pdfUrl}
                  download="Revathi-K-Agile-Certification.pdf"
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold text-white bg-purple-600 hover:bg-purple-500 transition-all"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download PDF</span>
                </a>
              </div>
            </div>

            {/* Close Button */}
            <button
              type="button"
              onClick={() => setActiveCert(null)}
              className="absolute top-4 right-4 w-9 h-9 rounded-full bg-slate-800 border border-slate-700 flex items-center justify-center text-slate-400 hover:text-white hover:bg-red-500/80 transition-all"
              aria-label="Close certificate preview"
            >
              <X className="w-5 h-5" />
            </button>

            {/* Full-Resolution Certificate Image */}
            <div className="rounded-2xl overflow-hidden border border-white/10 bg-white shadow-inner">
              <img
                src={activeCert.imageUrl}
                alt={`${activeCert.title} certificate awarded to Revathi K.`}
                className="w-full h-auto block"
              />
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
