import { Users, Server, Code2, Database, Wrench, ShieldCheck, Sparkles } from 'lucide-react';

export default function Skills() {
  const aiFeatured = {
    icon: <Sparkles className="w-5 h-5 text-cyan-300" />,
    title: 'AI, LLM & Voice Engineering',
    badge: 'Featured Stack',
    skills: [
      'LLM Integration (Groq / OpenAI / Gemini)',
      'Prompt Engineering & System Grounding',
      'Multi-Turn Conversational AI',
      'Speech-to-Text (Groq Whisper AI)',
      'Neural Text-to-Speech (Azure / Edge TTS)',
      'AI Mock Interview Agents',
      'Web Audio & MediaRecorder APIs',
      'API Rate Limiting & Model Fallback',
    ],
  };

  const categories = [
    {
      icon: <Users className="w-5 h-5 text-purple-400" />,
      title: 'Leadership & Management',
      skills: [
        'Team Leadership',
        'Agile / Scrum (Certified)',
        'Client Communication',
        'Project Coordination',
        'Delivery Management',
        'Developer Mentorship',
        'QA Coordination',
        'Sprint Planning',
        'Requirements Analysis',
        'Release & CI/CD Governance',
      ],
    },
    {
      icon: <Server className="w-5 h-5 text-cyan-400" />,
      title: 'Backend Engineering',
      skills: [
        'PHP',
        'Laravel',
        'CodeIgniter',
        'Yii / Yii2',
        'Node.js',
        'NestJS',
        'Next.js API Routes',
        'RESTful APIs & OpenAPI',
        'TypeORM',
        'JWT Auth & RBAC',
        'Razorpay & UPI QR Payments',
        'Webhook Processing',
      ],
    },
    {
      icon: <Code2 className="w-5 h-5 text-indigo-400" />,
      title: 'Frontend & Mobile',
      skills: [
        'TypeScript',
        'JavaScript (ES6+)',
        'React.js',
        'Next.js (App Router)',
        'Flutter / Dart',
        'Tailwind CSS',
        'HTML5 & CSS3',
        'Bootstrap',
        'jQuery & AJAX',
        'Responsive Design',
      ],
    },
    {
      icon: <Database className="w-5 h-5 text-emerald-400" />,
      title: 'Databases & Storage',
      skills: [
        'MySQL',
        'PostgreSQL',
        'Relational Schema Design',
        'Query Optimization',
        'Database Backups',
        'Table Indexing',
        'Data Migrations',
        'Excel Bulk Ingestion',
      ],
    },
    {
      icon: <Wrench className="w-5 h-5 text-amber-400" />,
      title: 'DevOps & Cloud',
      skills: [
        'Docker & Docker Compose',
        'CI/CD (GitHub Actions)',
        'GHCR Container Registry',
        'Caddy Reverse Proxy & Auto-TLS',
        'Linux / VPS Deployment',
        'DevOps Automation',
        'Git & GitHub',
        'WordPress & Magento',
        'Hardhat / Thirdweb',
        'AfterShip Logistics',
      ],
    },
    {
      icon: <ShieldCheck className="w-5 h-5 text-rose-400" />,
      title: 'Domain Expertise',
      skills: [
        'AI Voice Assistants & Chatbots',
        'Ride-Hailing & Mobility (OSRM)',
        'Video Streaming (VOD)',
        'ERP & Supply Chain',
        'Recruitment & Job Portals',
        'E-Learning (EdTech)',
        'E-Commerce Portals',
        'Technical Content (LiteSpark)',
      ],
    },
  ];

  return (
    <section id="skills" className="py-24 bg-slate-950/50 border-y border-white/5 relative">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">

        <div className="text-center max-w-3xl mx-auto mb-16">
          <span className="text-xs font-extrabold uppercase tracking-widest text-purple-400 mb-2 block">
            Technical Skills
          </span>
          <h2 className="text-3xl sm:text-4xl font-extrabold text-white tracking-tight mb-4">
            Core Competencies & Tooling
          </h2>
          <p className="text-slate-400 text-base sm:text-lg">
            Over a decade of practical expertise across modern frameworks, relational databases, and engineering team leadership.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {/* Featured Full-Width AI & LLM Engineering Card */}
          <div className="md:col-span-2 lg:col-span-3 glass-card rounded-2xl p-6 sm:p-7 border border-cyan-500/30 hover:border-cyan-400/60 transition-all shadow-lg shadow-cyan-950/20 relative overflow-hidden group">
            <div className="absolute top-0 left-0 right-0 h-0.5 bg-gradient-to-r from-purple-500 via-cyan-400 to-indigo-500" />
            <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-purple-600/30 to-cyan-500/30 border border-cyan-400/30 flex items-center justify-center group-hover:scale-105 transition-transform">
                  {aiFeatured.icon}
                </div>
                <h3 className="text-lg font-bold text-white">{aiFeatured.title}</h3>
              </div>
              <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-cyan-500/15 border border-cyan-400/30 text-cyan-300">
                {aiFeatured.badge}
              </span>
            </div>

            <div className="flex flex-wrap gap-2">
              {aiFeatured.skills.map((skill, sIdx) => (
                <span
                  key={sIdx}
                  className="text-xs font-semibold px-3 py-1.5 rounded-lg bg-cyan-500/10 text-cyan-100 border border-cyan-400/20 hover:border-cyan-300/60 hover:bg-cyan-500/20 transition-all cursor-default"
                >
                  {skill}
                </span>
              ))}
            </div>
          </div>

          {categories.map((cat, idx) => (
            <div
              key={idx}
              className="glass-card rounded-2xl p-6 sm:p-7 border border-white/5 hover:border-purple-500/30 transition-all hover:-translate-y-1.5 shadow-lg group"
            >
              <div className="flex items-center gap-3 mb-5">
                <div className="w-10 h-10 rounded-xl bg-slate-900 border border-white/10 flex items-center justify-center group-hover:scale-105 transition-transform">
                  {cat.icon}
                </div>
                <h3 className="text-lg font-bold text-white">{cat.title}</h3>
              </div>

              <div className="flex flex-wrap gap-2">
                {cat.skills.map((skill, sIdx) => (
                  <span
                    key={sIdx}
                    className="text-xs font-semibold px-2.5 py-1 rounded-md bg-white/[0.04] text-slate-300 border border-white/5 hover:border-purple-500/40 hover:bg-purple-500/10 hover:text-white transition-all cursor-default"
                  >
                    {skill}
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>

      </div>
    </section>
  );
}
