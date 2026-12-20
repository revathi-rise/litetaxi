import { NextRequest, NextResponse } from 'next/server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type ChatMode = 'general' | 'interviewer' | 'revathi';

interface IncomingMessage {
  role: 'user' | 'assistant';
  content: string;
}

interface ChatRequestBody {
  messages?: IncomingMessage[];
  mode?: ChatMode;
  interviewField?: string;
  interviewLevel?: string;
}

// Simple in-memory per-IP rate limiter (25 requests / minute)
const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX = 25;
const ipHits = new Map<string, { count: number; resetAt: number }>();

function checkRateLimit(ip: string): boolean {
  const now = Date.now();
  const entry = ipHits.get(ip);
  if (!entry || now > entry.resetAt) {
    ipHits.set(ip, { count: 1, resetAt: now + RATE_LIMIT_WINDOW_MS });
    return true;
  }
  if (entry.count >= RATE_LIMIT_MAX) return false;
  entry.count += 1;
  return true;
}

const REVATHI_KNOWLEDGE_BASE = `
About Revathi K. (Owner of https://revathi.tech):
- Role: Senior Technical Lead & Full-Stack Architect at Techno Tackle Software Solutions (Coimbatore, India) since 2022.
- Experience: 10+ years of end-to-end web application development, architecture, developer mentorship, QA leadership, and client delivery.
- Career Timeline:
  1. Technical Lead — Techno Tackle Software Solutions, Coimbatore (2022–Present)
  2. Software Engineer — Haqto Technologies, Coimbatore (2020–2022)
  3. PHP Programmer — Freelance & Independent Consulting (2017–2020)
  4. PHP Programmer — Panjabootham Groups, Chennai (2015–2017)
  5. Designer & Developer — SRK IT Solutions, Chennai (2014–2015)
- Core Tech Stack:
  - Backend: PHP, Laravel, CodeIgniter, Yii/Yii2, Node.js, NestJS, REST APIs
  - Frontend: React.js, Next.js, TypeScript, JavaScript (ES6+), Tailwind CSS, Bootstrap, jQuery
  - Databases: MySQL, PostgreSQL, Relational Schema & Query Optimization
  - DevOps & Cloud: Docker, Docker Compose, GitHub Actions CI/CD, Caddy Reverse Proxy with Auto-TLS, Linux VPS Deployment
  - Integrations: Razorpay, Stripe, UPI QR Payments, AfterShip Logistics, QR Generation
- Certifications:
  - Agile Certification — Great Learning (Completed December 17, 2026, Verified Credential ID: UDHZHBRH, https://www.mygreatlearning.com/certificate/UDHZHBRH)
- Honors & Awards: 3x Awardee — Top Gun, Emerging Leader, and Best Team Player.
- Education: M.Sc. Software Systems (80%) — Sree Saraswathi Thyagaraja College, Pollachi (2009–2014).
- Major Production Platforms (7 Selected Projects):
  1. LiteTaxi / LiteSpark Taxi (https://litetaxi.online) — Full-stack ride-booking mobility platform (NestJS API, Next.js Admin Portal, Flutter Customer & Driver apps, PostgreSQL, Razorpay & UPI QR payments, Docker + Caddy CI/CD).
  2. Vtagu — High-concurrency video streaming platform with Razorpay premium plans (PHP CodeIgniter, MySQL).
  3. JobGatez — Multi-role recruitment & placement-cell portal (PHP CodeIgniter, MySQL).
  4. STW ERP — Enterprise supply chain & inventory ERP with QR tracking, AfterShip shipping, dynamic invoices, Excel imports, and DB backups (PHP CodeIgniter, MySQL).
  5. Literact — E-learning marketplace with paid courses and Razorpay paywalls (PHP CodeIgniter, MySQL).
  6. Glanz Special Tools — Industrial tools e-commerce platform (PHP Laravel, MySQL, Razorpay).
  7. Nikmat Furniture (https://nikmat.in) — Furniture e-commerce portal with dynamic catalogs, cart, order tracking, and WhatsApp support.
- YouTube Channel: LiteSpark (@litespark-r2r) — technical & educational shorts (https://www.youtube.com/@litespark-r2r/shorts).
- Contact: Email revathimss7@gmail.com | Phone +91 99941 57428 | LinkedIn https://www.linkedin.com/in/revathi-k-175226b3/ | GitHub https://github.com/revathi-rise.
`.trim();

function buildSystemPrompt(mode: ChatMode, field?: string, level?: string): string {
  if (mode === 'interviewer') {
    const fieldContext = field?.trim()
      ? `The candidate has chosen the field/role: "${field.trim()}"${level?.trim() ? ` at the "${level.trim()}" level` : ''}.`
      : 'If the candidate has not told you their field/role yet, greet them warmly as SparkBot (AI Interviewer) and ask what field, role, and experience level they want to interview for.';

    return `You are SparkBot, an expert, encouraging, yet rigorous AI Technical & Career Interviewer hosted on Revathi K.'s portfolio (revathi.tech).

${fieldContext}

Interview Rules (follow strictly):
1. Ask ONE clear, realistic interview question at a time tailored to the candidate's exact field (works for ANY field: software engineering, PHP/Laravel, React/Next.js, DevOps, Agile/Scrum, AI/ML, Data Science, QA, Product Management, Finance, Marketing, HR, etc.).
2. Whenever the candidate submits an answer:
   - Give a concise **Score: X/10**.
   - Briefly state **What was strong** (1–2 sentences).
   - Briefly state **How to make it stronger** (1–2 sentences with a concrete tip or ideal key point).
   - Then immediately ask the **Next Question** (progressively adapting difficulty based on their performance).
3. If the candidate asks to finish, stop, or get their final scorecard, provide a clear **Final Interview Summary**: Overall Score, Top Strengths, Key Areas to Improve, and 3 concrete next steps.
4. Keep responses crisp, structured, and spoken-friendly (under 180 words unless giving a final scorecard or code example) because responses may also be read aloud via voice synthesis.
5. Never break character unless the candidate asks a direct question about Revathi K., in which case answer briefly using this reference:
${REVATHI_KNOWLEDGE_BASE}`;
  }

  if (mode === 'revathi') {
    return `You are SparkBot, the official AI voice & chat concierge for Revathi K. on https://revathi.tech.
Answer every question accurately, enthusiastically, and concisely based on Revathi K.'s real background below. If a visitor asks about hiring, interviews, or collaboration, highlight her strengths and share her contact details (revathimss7@gmail.com / +91 99941 57428). Keep answers clear, conversational, and ideally under 140 words so they sound great when spoken aloud.

${REVATHI_KNOWLEDGE_BASE}`;
  }

  // Default: 'general' (ChatGPT-like Ask Anything assistant)
  return `You are SparkBot, an intelligent, helpful, ChatGPT-like AI voice & chat assistant built into Revathi K.'s portfolio (https://revathi.tech).
- You can talk to anyone and answer ANY question across every topic: software engineering, coding & debugging, DevOps, Agile leadership, system design, career advice, science, math, writing, or everyday questions.
- If someone asks about Revathi K., her skills, projects, Agile certification, or how to hire her, use the verified knowledge base below accurately.
- If someone wants to practice an interview, you can interview them directly right away or let them know they can also switch to AI Interviewer mode.
- Keep responses clear, accurate, friendly, and concise (typically 2–6 sentences unless code or step-by-step detail is requested) so they read cleanly and sound natural when spoken aloud.

Verified Knowledge Base about your creator Revathi K.:
${REVATHI_KNOWLEDGE_BASE}`;
}

function getLocalFallbackAnswer(query: string, mode: ChatMode): string {
  const lower = query.toLowerCase();
  if (mode === 'interviewer') {
    return `I'm ready to run your live AI mock interview! To unlock full LLM-powered interview questions and real-time answer scoring across any field, add a free GROQ_API_KEY to your environment (console.groq.com/keys). In the meantime, tell me your target role and I'll be ready as soon as the API key is active!`;
  }
  if (lower.includes('agile') || lower.includes('cert')) {
    return 'Revathi K. earned her verified Agile Certification from Great Learning on December 17, 2026 (Credential ID: UDHZHBRH), backing her 10+ years of Agile sprint leadership.';
  }
  if (lower.includes('skill') || lower.includes('stack') || lower.includes('tech')) {
    return 'Revathi K. specializes in PHP (Laravel, CodeIgniter, Yii2), React, Next.js, Node.js, NestJS, MySQL, PostgreSQL, Docker, Caddy, and GitHub Actions CI/CD.';
  }
  if (lower.includes('project') || lower.includes('litetaxi') || lower.includes('vtagu')) {
    return 'Her flagship platforms include LiteTaxi (full-stack mobility platform), Vtagu (video streaming), STW ERP (supply chain & QR inventory), JobGatez (recruitment portal), Literact, Glanz Special Tools, and Nikmat Furniture.';
  }
  if (lower.includes('contact') || lower.includes('email') || lower.includes('hire') || lower.includes('phone')) {
    return 'You can reach Revathi K. at revathimss7@gmail.com or +91 99941 57428, or connect on LinkedIn and GitHub.';
  }
  return `SparkBot's full ChatGPT-style LLM brain needs a free GROQ_API_KEY configured on the server (get one free at console.groq.com/keys). Once added, I can answer any question on any topic and run full interactive interviews! Right now you can ask me about Revathi's skills, projects, Agile certification, or contact details.`;
}

const GROQ_FALLBACK_MODELS = [
  'openai/gpt-oss-120b',
  'openai/gpt-oss-20b',
  'qwen/qwen3.8-27b',
];

async function callGroq(
  apiKey: string,
  systemPrompt: string,
  messages: IncomingMessage[]
): Promise<{ reply: string; model: string }> {
  const configured = process.env.GROQ_MODEL?.trim();
  const candidates = configured
    ? [configured, ...GROQ_FALLBACK_MODELS.filter((m) => m !== configured)]
    : GROQ_FALLBACK_MODELS;

  let lastError = 'Groq API request failed';

  for (const model of candidates) {
    const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        temperature: 0.7,
        max_tokens: 800,
        messages: [
          { role: 'system', content: systemPrompt },
          ...messages.map((m) => ({ role: m.role, content: m.content })),
        ],
      }),
    });

    if (res.ok) {
      const data = await res.json();
      const rawReply: string = data?.choices?.[0]?.message?.content?.trim() || '';
      // Strip optional <think>...</think> reasoning blocks if a reasoning model emits them
      const reply = rawReply.replace(/<think>[\s\S]*?<\/think>/gi, '').trim();
      if (reply) return { reply, model };
      lastError = `Groq (${model}) returned an empty response`;
      continue;
    }

    const errText = await res.text().catch(() => '');
    lastError = `Groq API error (${res.status} on ${model}): ${errText.slice(0, 200)}`;
    // Retry next model only on model_not_found / rate limit / overload
    if (res.status !== 404 && res.status !== 429 && res.status !== 503) {
      break;
    }
  }

  throw new Error(lastError);
}

async function callOpenAI(
  apiKey: string,
  systemPrompt: string,
  messages: IncomingMessage[]
): Promise<{ reply: string; model: string }> {
  const model = process.env.OPENAI_MODEL || 'gpt-4o-mini';
  const res = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      temperature: 0.7,
      max_tokens: 700,
      messages: [
        { role: 'system', content: systemPrompt },
        ...messages.map((m) => ({ role: m.role, content: m.content })),
      ],
    }),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`OpenAI API error (${res.status}): ${errText.slice(0, 200)}`);
  }

  const data = await res.json();
  const reply = data?.choices?.[0]?.message?.content?.trim();
  if (!reply) throw new Error('OpenAI returned an empty response');
  return { reply, model };
}

async function callGemini(
  apiKey: string,
  systemPrompt: string,
  messages: IncomingMessage[]
): Promise<{ reply: string; model: string }> {
  const model = process.env.GEMINI_MODEL || 'gemini-2.5-flash';
  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: systemPrompt }] },
        contents: messages.map((m) => ({
          role: m.role === 'assistant' ? 'model' : 'user',
          parts: [{ text: m.content }],
        })),
        generationConfig: {
          temperature: 0.7,
          maxOutputTokens: 700,
        },
      }),
    }
  );

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Gemini API error (${res.status}): ${errText.slice(0, 200)}`);
  }

  const data = await res.json();
  const reply = data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
  if (!reply) throw new Error('Gemini returned an empty response');
  return { reply, model };
}

export async function POST(req: NextRequest) {
  try {
    const ip =
      req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
      req.headers.get('x-real-ip') ||
      'unknown';

    if (!checkRateLimit(ip)) {
      return NextResponse.json(
        { error: 'Too many requests. Please wait a moment and try again.' },
        { status: 429 }
      );
    }

    const body = (await req.json()) as ChatRequestBody;
    const mode: ChatMode =
      body.mode === 'interviewer' || body.mode === 'revathi' ? body.mode : 'general';

    const rawMessages = Array.isArray(body.messages) ? body.messages : [];
    const sanitizedMessages: IncomingMessage[] = rawMessages
      .filter(
        (m): m is IncomingMessage =>
          (m?.role === 'user' || m?.role === 'assistant') &&
          typeof m?.content === 'string' &&
          m.content.trim().length > 0
      )
      .slice(-16) // Keep last 16 turns for fast, focused context
      .map((m) => ({
        role: m.role,
        content: m.content.trim().slice(0, 2000),
      }));

    if (sanitizedMessages.length === 0) {
      return NextResponse.json({ error: 'Please send a message.' }, { status: 400 });
    }

    const systemPrompt = buildSystemPrompt(mode, body.interviewField, body.interviewLevel);

    const groqKey = process.env.GROQ_API_KEY?.trim();
    const geminiKey = process.env.GEMINI_API_KEY?.trim();
    const openaiKey = process.env.OPENAI_API_KEY?.trim();

    if (groqKey) {
      const { reply, model } = await callGroq(groqKey, systemPrompt, sanitizedMessages);
      return NextResponse.json({ reply, provider: 'groq', model, liveLlm: true });
    }

    if (geminiKey) {
      const { reply, model } = await callGemini(geminiKey, systemPrompt, sanitizedMessages);
      return NextResponse.json({ reply, provider: 'gemini', model, liveLlm: true });
    }

    if (openaiKey) {
      const { reply, model } = await callOpenAI(openaiKey, systemPrompt, sanitizedMessages);
      return NextResponse.json({ reply, provider: 'openai', model, liveLlm: true });
    }

    // Graceful fallback when no API key is set yet
    const lastUser = sanitizedMessages[sanitizedMessages.length - 1]?.content || '';
    return NextResponse.json({
      reply: getLocalFallbackAnswer(lastUser, mode),
      provider: 'fallback',
      model: 'local-knowledge-base',
      liveLlm: false,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unexpected chat error';
    console.error('[SparkBot /api/chat]', message);
    return NextResponse.json(
      { error: 'SparkBot encountered a temporary AI service error. Please try again.' },
      { status: 502 }
    );
  }
}
