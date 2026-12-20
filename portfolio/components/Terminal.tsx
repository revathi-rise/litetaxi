'use client';

import { useState, useRef, useEffect } from 'react';
import {
  Terminal as TermIcon,
  Sparkles,
  Volume2,
  VolumeX,
  Mic,
  MicOff,
  Send,
  Square,
  Maximize2,
  Minimize2,
  RotateCcw,
  Briefcase,
  MessageSquare,
  UserCheck,
  Loader2,
  Award,
  Bot,
} from 'lucide-react';

interface HistoryItem {
  command: string;
  output: string | React.ReactNode;
}

type ChatMode = 'general' | 'interviewer' | 'revathi';

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  model?: string;
}

const INTERVIEW_FIELDS = [
  'Full-Stack Dev',
  'PHP / Laravel',
  'React / Next.js',
  'DevOps & Docker',
  'Agile / Tech Lead',
  'System Design',
  'Data Science / AI',
  'HR & Behavioral',
];

const NEURAL_VOICES = [
  { id: 'jenny', label: 'Jenny (Fast Natural US)' },
  { id: 'aria', label: 'Aria (Natural US)' },
  { id: 'emma', label: 'Emma (Friendly US)' },
  { id: 'neerja', label: 'Neerja (Indian EN)' },
  { id: 'andrew', label: 'Andrew (Warm Male)' },
] as const;

type VoicePersona = (typeof NEURAL_VOICES)[number]['id'];

const INTERVIEW_LEVELS = ['Junior', 'Mid-Level', 'Senior / Lead'] as const;

const MODE_WELCOME: Record<ChatMode, string> = {
  general:
    "Hi! I'm SparkBot, an LLM-powered AI assistant on Revathi's portfolio. Ask me anything — coding, architecture, DevOps, career advice, daily questions, or anything about Revathi!",
  interviewer:
    "Welcome to AI Mock Interview mode! Pick a field below (or type any field/role you want) and I'll ask you realistic interview questions one by one, score your answers out of 10, and coach you live.",
  revathi:
    "Hello! I'm SparkBot, Revathi K.'s portfolio concierge. Ask me anything about her 10+ years of experience, Agile Certification, flagship projects, tech stack, or how to hire her!",
};

const QUICK_PROMPTS: Record<ChatMode, string[]> = {
  general: [
    'Explain Docker vs Kubernetes simply',
    'Write a clean REST API error handler in Node.js',
    'How do I prepare for a Tech Lead interview?',
  ],
  interviewer: [],
  revathi: [
    "Summarize Revathi's 10+ years experience",
    'Tell me about her Agile Certification & projects',
    'Why should we hire Revathi as a Technical Lead?',
  ],
};

// Strip markdown symbols so text-to-speech sounds crisp & human
function cleanTextForSpeech(raw: string): string {
  return raw
    .replace(/```[\s\S]*?```/g, ' (see code example on screen) ')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/\*([^*]+)\*/g, '$1')
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/[-•▸]\s+/g, '')
    .replace(/https?:\/\/\S+/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

// Lightweight safe inline renderer for **bold**, `code`, and paragraphs
function renderFormattedMessage(content: string) {
  const lines = content.split('\n');
  return (
    <div className="space-y-1.5 leading-relaxed break-words">
      {lines.map((line, lineIdx) => {
        if (!line.trim()) return <div key={lineIdx} className="h-1" />;
        const tokens = line.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
        return (
          <p key={lineIdx} className="whitespace-pre-wrap">
            {tokens.map((tok, i) => {
              if (tok.startsWith('**') && tok.endsWith('**') && tok.length > 4) {
                return (
                  <strong key={i} className="font-bold text-white">
                    {tok.slice(2, -2)}
                  </strong>
                );
              }
              if (tok.startsWith('`') && tok.endsWith('`') && tok.length > 2) {
                return (
                  <code
                    key={i}
                    className="px-1.5 py-0.5 rounded bg-slate-800/90 text-cyan-300 font-mono text-[11px]"
                  >
                    {tok.slice(1, -1)}
                  </code>
                );
              }
              return <span key={i}>{tok}</span>;
            })}
          </p>
        );
      })}
    </div>
  );
}

export default function Terminal() {
  // ==========================================
  // RIGHT SIDE: CLI Terminal State & Logic
  // ==========================================
  const [inputVal, setInputVal] = useState('');
  const [history, setHistory] = useState<HistoryItem[]>([
    {
      command: 'whoami',
      output: 'Revathi K. — Technical Lead | Full-Stack Web Development (10+ Years Experience)',
    },
    {
      command: 'help',
      output:
        'Available commands: whoami, skills, projects, experience, certifications, awards, education, youtube, contact, cat resume.txt, sudo hire-me, clear',
    },
  ]);

  const terminalScrollRef = useRef<HTMLDivElement>(null);

  const executeCliCommand = (cmdStr: string) => {
    const cmd = cmdStr.trim();
    if (!cmd) return;
    const lower = cmd.toLowerCase();

    if (lower === 'clear') {
      setHistory([]);
      return;
    }

    let result: string | React.ReactNode = '';

    switch (lower) {
      case 'help':
        result = (
          <div className="space-y-1 text-slate-300">
            <div className="text-purple-400 font-bold mb-1">Available CLI Commands:</div>
            <div>• <span className="text-white font-semibold">whoami</span> : Profile summary</div>
            <div>• <span className="text-white font-semibold">skills</span> : Core technical competencies</div>
            <div>• <span className="text-white font-semibold">projects</span> : List of 7 production platforms</div>
            <div>• <span className="text-white font-semibold">experience</span> : Decade-long career milestones</div>
            <div>• <span className="text-white font-semibold">certifications</span> : Verified Agile &amp; tech credentials</div>
            <div>• <span className="text-white font-semibold">awards</span> : Honors and industry recognitions</div>
            <div>• <span className="text-white font-semibold">education</span> : Academic background &amp; degrees</div>
            <div>• <span className="text-white font-semibold">youtube</span> : LiteSpark tech channel link</div>
            <div>• <span className="text-white font-semibold">contact</span> : Direct email and phone coordinates</div>
            <div>• <span className="text-white font-semibold">cat resume.txt</span> : Quick CV overview</div>
            <div>• <span className="text-white font-semibold">sudo hire-me</span> : Instant leadership interview invite</div>
            <div>• <span className="text-white font-semibold">clear</span> : Clear console</div>
          </div>
        );
        break;

      case 'whoami':
        result = (
          <div className="text-emerald-400">
            Revathi K. — Technical Lead at Techno Tackle Software Solutions. 10+ years driving web application development, developer mentorship, QA coordination, Agile sprint delivery, and architectural governance.
          </div>
        );
        break;

      case 'skills':
        result = (
          <div className="space-y-1 text-slate-300">
            <div><span className="text-cyan-400 font-bold">[Leadership]</span>: Team leadership, client communication, Agile/Scrum (Certified), CI/CD governance</div>
            <div><span className="text-cyan-400 font-bold">[Backend]</span>: PHP, Laravel, CodeIgniter, Yii/Yii2, Node.js, NestJS, REST APIs</div>
            <div><span className="text-cyan-400 font-bold">[Frontend]</span>: React.js, Next.js, JavaScript (ES6+), Tailwind CSS, Bootstrap</div>
            <div><span className="text-cyan-400 font-bold">[Databases]</span>: MySQL, PostgreSQL, Relational Schema Design</div>
            <div><span className="text-cyan-400 font-bold">[DevOps]</span>: Docker, GitHub Actions CI/CD, Caddy Auto-TLS, Linux / VPS Deployment</div>
          </div>
        );
        break;

      case 'certifications':
        result = (
          <div className="space-y-1 text-cyan-300">
            <div>
              ✅ <span className="font-bold text-white">Agile Certification</span> — Great Learning (Dec 17, 2026 · ID: UDHZHBRH) ·{' '}
              <a
                href="https://www.mygreatlearning.com/certificate/UDHZHBRH"
                target="_blank"
                rel="noreferrer"
                className="underline text-purple-300"
              >
                Verify ↗
              </a>
            </div>
          </div>
        );
        break;

      case 'projects':
        result = (
          <div className="space-y-1 text-slate-300">
            <div>1. <span className="text-purple-400 font-bold">Vtagu · Video Streaming</span> [PHP CodeIgniter, MySQL, Razorpay]</div>
            <div>2. <span className="text-purple-400 font-bold">LiteTaxi · Mobility Platform</span> [NestJS, React, PostgreSQL, Docker]</div>
            <div>3. <span className="text-purple-400 font-bold">JobGatez · Recruitment Portal</span> [PHP CodeIgniter, MySQL, jQuery]</div>
            <div>4. <span className="text-purple-400 font-bold">STW ERP · Supply Chain</span> [PHP CodeIgniter, MySQL, QR Codes, AfterShip]</div>
            <div>5. <span className="text-purple-400 font-bold">Literact · E-Learning</span> [PHP CodeIgniter, MySQL, Razorpay Paywalls]</div>
            <div>6. <span className="text-purple-400 font-bold">Glanz Special Tools · Industrial Tools</span> [PHP Laravel, MySQL]</div>
            <div>7. <span className="text-purple-400 font-bold">Nikmat Furniture · E-Commerce</span> [PHP, MySQL, Catalog &amp; Cart]</div>
          </div>
        );
        break;

      case 'experience':
        result = (
          <div className="space-y-1 text-slate-300">
            <div>• <span className="text-cyan-400 font-semibold">2022 — Present</span>: Technical Lead @ Techno Tackle Software Solutions</div>
            <div>• <span className="text-cyan-400 font-semibold">2020 — 2022</span>: Software Engineer @ Haqto Technologies</div>
            <div>• <span className="text-cyan-400 font-semibold">2017 — 2020</span>: PHP Programmer @ Independent Consultant</div>
            <div>• <span className="text-cyan-400 font-semibold">2015 — 2017</span>: PHP Programmer @ Panjabootham Groups</div>
            <div>• <span className="text-cyan-400 font-semibold">2014 — 2015</span>: Designer &amp; Developer @ SRK IT Solutions</div>
          </div>
        );
        break;

      case 'awards':
        result = (
          <div className="space-y-1 text-amber-300">
            <div>🏆 <span className="font-bold">Top Gun</span> — Recognized for superior delivery performance and execution.</div>
            <div>🏆 <span className="font-bold">Emerging Leader</span> — Honored for team mentorship, ownership, and coordination.</div>
            <div>🏆 <span className="font-bold">Best Team Player</span> — Celebrated for cross-functional collaboration and empathy.</div>
          </div>
        );
        break;

      case 'education':
        result = (
          <div className="space-y-1 text-slate-300">
            <div>• <span className="text-white font-bold">M.Sc. Software Systems</span> — Sree Saraswathi Thyagaraja College (2009–2014) · <span className="text-emerald-400 font-semibold">80%</span></div>
            <div>• <span className="text-white font-bold">Higher Secondary (12th)</span> — V.R.T. Govt Girls HSS (2008–2009) · <span className="text-emerald-400 font-semibold">82%</span></div>
          </div>
        );
        break;

      case 'youtube':
        result = (
          <div className="text-slate-300">
            LiteSpark YouTube Channel: <a href="https://www.youtube.com/@litespark-r2r/shorts" target="_blank" rel="noreferrer" className="text-rose-400 underline font-semibold">@litespark-r2r</a>
          </div>
        );
        break;

      case 'contact':
        result = (
          <div className="text-slate-300">
            Email: <a href="mailto:revathimss7@gmail.com" className="text-purple-400 underline">revathimss7@gmail.com</a> | Phone: <a href="tel:+919994157428" className="text-cyan-400 underline">+91 99941 57428</a>
          </div>
        );
        break;

      case 'cat resume.txt':
        result = (
          <div className="text-slate-300 border-l-2 border-purple-500 pl-3 space-y-1">
            <div className="text-purple-400 font-bold">REVATHI K. — TECHNICAL LEAD &amp; ARCHITECT</div>
            <div>Experience: 10+ Years in Web Application Engineering &amp; Team Governance</div>
            <div>Certification: Agile Certification (Great Learning · ID: UDHZHBRH)</div>
            <div>Email: revathimss7@gmail.com • Phone: +91 99941 57428</div>
            <div>Stack: PHP, Laravel, Yii2, Next.js, React, Node.js, MySQL, PostgreSQL, Docker</div>
          </div>
        );
        break;

      case 'sudo hire-me':
        result = (
          <div className="text-emerald-400 font-bold flex items-center gap-2">
            <Sparkles className="w-4 h-4" />
            <span>ACCESS GRANTED! Dispatching leadership interview invitation to: revathimss7@gmail.com</span>
          </div>
        );
        break;

      default:
        result = (
          <div className="text-red-400">
            zsh: command not found: {cmd}. Type <span className="text-white underline">help</span> for a list of commands.
          </div>
        );
        break;
    }

    setHistory((prev) => [...prev, { command: cmd, output: result }]);
    setTimeout(() => {
      if (terminalScrollRef.current) {
        terminalScrollRef.current.scrollTop = terminalScrollRef.current.scrollHeight;
      }
    }, 50);
  };

  const handleCommand = (e: React.FormEvent) => {
    e.preventDefault();
    executeCliCommand(inputVal);
    setInputVal('');
  };

  // ==========================================
  // LEFT SIDE: LLM-Powered Voice SparkBot
  // ==========================================
  const [mode, setMode] = useState<ChatMode>('general');
  const [interviewField, setInterviewField] = useState<string>('');
  const [interviewLevel, setInterviewLevel] = useState<(typeof INTERVIEW_LEVELS)[number]>('Mid-Level');
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome-general',
      role: 'assistant',
      content: MODE_WELCOME.general,
    },
  ]);
  const [customQuery, setCustomQuery] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [speechEnabled, setSpeechEnabled] = useState(true);
  const voicePersona: VoicePersona = 'jenny';
  const [isListening, setIsListening] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const [isExpanded, setIsExpanded] = useState(false);
  const [activeModelBadge, setActiveModelBadge] = useState<string>('Groq · GPT-OSS 120B');
  const [naturalFemaleVoice, setNaturalFemaleVoice] = useState<SpeechSynthesisVoice | null>(null);

  const chatScrollRef = useRef<HTMLDivElement>(null);
  const modalChatScrollRef = useRef<HTMLDivElement>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const recordTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const audioPlayerRef = useRef<HTMLAudioElement | null>(null);
  const audioUrlRef = useRef<string | null>(null);
  const ttsAbortRef = useRef<AbortController | null>(null);

  // Scroll chat thread smoothly whenever messages or loading state updates
  useEffect(() => {
    const scrollEl = isExpanded ? modalChatScrollRef.current : chatScrollRef.current;
    if (scrollEl) {
      scrollEl.scrollTop = scrollEl.scrollHeight;
    }
  }, [messages, isLoading, isExpanded]);

  // Close full-screen modal with Escape
  useEffect(() => {
    if (!isExpanded) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsExpanded(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isExpanded]);

  const pickNaturalFemaleVoice = (): SpeechSynthesisVoice | null => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return null;
    const voices = window.speechSynthesis.getVoices();
    if (!voices || voices.length === 0) return null;

    const preferredFemaleNames = [
      'Jenny',
      'Aria',
      'Google US English',
      'Zira',
      'Samantha',
      'Victoria',
      'Karen',
      'Sonia',
      'Neerja',
      'Heera',
    ];

    for (const name of preferredFemaleNames) {
      const match = voices.find(
        (v) => v.name.toLowerCase().includes(name.toLowerCase()) && v.lang.startsWith('en')
      );
      if (match) return match;
    }

    const femaleFallback = voices.find(
      (v) =>
        v.lang.startsWith('en') &&
        (v.name.toLowerCase().includes('female') || v.name.toLowerCase().includes('woman'))
    );
    if (femaleFallback) return femaleFallback;

    const maleNames = ['david', 'guy', 'mark', 'george', 'male', 'ravi', 'richard'];
    const nonMale = voices.find(
      (v) =>
        v.lang.startsWith('en') &&
        !maleNames.some((m) => v.name.toLowerCase().includes(m))
    );
    if (nonMale) return nonMale;

    return voices.find((v) => v.lang.startsWith('en')) || voices[0] || null;
  };

  useEffect(() => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    const updateVoice = () => {
      const v = pickNaturalFemaleVoice();
      if (v) setNaturalFemaleVoice(v);
    };
    updateVoice();
    window.speechSynthesis.onvoiceschanged = updateVoice;
    return () => {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.onvoiceschanged = null;
      }
    };
  }, []);

  const stopSpeaking = () => {
    if (ttsAbortRef.current) {
      ttsAbortRef.current.abort();
      ttsAbortRef.current = null;
    }
    if (audioPlayerRef.current) {
      try {
        audioPlayerRef.current.pause();
        audioPlayerRef.current.currentTime = 0;
      } catch (_) {}
      audioPlayerRef.current = null;
    }
    if (audioUrlRef.current) {
      URL.revokeObjectURL(audioUrlRef.current);
      audioUrlRef.current = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch (_) {}
    }
    setIsSpeaking(false);
  };

  // Fallback browser TTS (used only if Neural /api/tts is unavailable)
  const speakWithBrowserFallback = (clean: string) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      setIsSpeaking(false);
      return;
    }
    try {
      window.speechSynthesis.cancel();
      window.speechSynthesis.resume();
      const utterance = new SpeechSynthesisUtterance(clean);
      utterance.rate = 1.0;
      utterance.pitch = 1.02;
      const voice = naturalFemaleVoice || pickNaturalFemaleVoice();
      if (voice) utterance.voice = voice;
      setIsSpeaking(true);
      utterance.onend = () => setIsSpeaking(false);
      utterance.onerror = () => setIsSpeaking(false);
      window.speechSynthesis.speak(utterance);
    } catch (_) {
      setIsSpeaking(false);
    }
  };

  // Split long replies so the first sentence starts streaming & playing in ~0.4s
  const splitIntoSpeechChunks = (text: string): string[] => {
    const sentences = text.match(/[^.!?]+[.!?]+|[^.!?]+$/g) || [text];
    const chunks: string[] = [];
    let current = '';

    for (const s of sentences) {
      const part = s.trim();
      if (!part) continue;
      // Keep first chunk short (~140 chars) for instant playback start; subsequent chunks up to ~420 chars
      const maxLen = chunks.length === 0 ? 150 : 420;
      if (current && (current.length + part.length + 1) > maxLen) {
        chunks.push(current);
        current = part;
      } else {
        current = current ? `${current} ${part}` : part;
      }
    }
    if (current) chunks.push(current);
    return chunks.slice(0, 4); // Keep spoken output crisp & responsive
  };

  // Progressive Streaming Human Neural Voice via GET /api/tts (plays as bytes stream in!)
  const speakAloud = async (rawText: string, force = false, voiceOverride?: VoicePersona) => {
    const clean = cleanTextForSpeech(rawText);
    if (!clean) return;
    if (!speechEnabled && !force) return;

    stopSpeaking();
    const controller = new AbortController();
    ttsAbortRef.current = controller;
    setIsSpeaking(true);

    const voice = voiceOverride ?? voicePersona;
    const chunks = splitIntoSpeechChunks(clean);

    const playStreamChunk = (chunkText: string) =>
      new Promise<void>((resolve, reject) => {
        if (controller.signal.aborted) {
          resolve();
          return;
        }
        const streamUrl = `/api/tts?voice=${encodeURIComponent(voice)}&text=${encodeURIComponent(chunkText)}`;
        const audio = new Audio(streamUrl);
        audioPlayerRef.current = audio;

        audio.onended = () => resolve();
        audio.onerror = () => reject(new Error('Audio stream playback failed'));

        audio.play().catch(reject);
      });

    try {
      for (const chunk of chunks) {
        if (controller.signal.aborted) return;
        await playStreamChunk(chunk);
      }
      if (!controller.signal.aborted) {
        setIsSpeaking(false);
      }
    } catch (err) {
      if (controller.signal.aborted) return;
      if (err instanceof DOMException && err.name === 'AbortError') return;
      // Graceful fallback to browser speech synthesis if network/autoplay fails
      speakWithBrowserFallback(clean);
    }
  };

  const handleModeSwitch = (nextMode: ChatMode) => {
    stopSpeaking();
    setMode(nextMode);
    if (nextMode !== 'interviewer') {
      setInterviewField('');
    }
    setMessages([
      {
        id: `welcome-${nextMode}-${Date.now()}`,
        role: 'assistant',
        content: MODE_WELCOME[nextMode],
      },
    ]);
  };

  const handleResetChat = () => {
    stopSpeaking();
    setMessages([
      {
        id: `reset-${mode}-${Date.now()}`,
        role: 'assistant',
        content: MODE_WELCOME[mode],
      },
    ]);
    if (mode === 'interviewer') {
      setInterviewField('');
    }
  };

  // Send message to /api/chat (Groq Llama 3.3 70B LLM)
  const sendMessageToLlm = async (
    text: string,
    overrides?: { mode?: ChatMode; field?: string; level?: string; freshHistory?: boolean }
  ) => {
    const trimmed = text.trim();
    if (!trimmed || isLoading) return;

    const targetMode = overrides?.mode ?? mode;
    const targetField = overrides?.field ?? interviewField;
    const targetLevel = overrides?.level ?? interviewLevel;

    stopSpeaking();
    const userMsg: ChatMessage = {
      id: `user-${Date.now()}`,
      role: 'user',
      content: trimmed,
    };

    const baseHistory = overrides?.freshHistory
      ? []
      : messages.filter((m) => !m.id.startsWith('welcome-') && !m.id.startsWith('reset-'));

    const nextMessages = [...baseHistory, userMsg];
    setMessages((prev) => (overrides?.freshHistory ? [userMsg] : [...prev, userMsg]));
    setCustomQuery('');
    setIsLoading(true);

    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: targetMode,
          interviewField: targetField,
          interviewLevel: targetLevel,
          messages: nextMessages.map((m) => ({ role: m.role, content: m.content })),
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || 'Unable to reach SparkBot AI right now.');
      }

      const replyText: string = data.reply || 'Sorry, I received an empty response. Please try again.';
      if (data.liveLlm && data.model) {
        const shortModel = String(data.model).split('/').pop() || data.model;
        setActiveModelBadge(
          data.provider === 'groq' ? `Groq · ${shortModel}` : `${data.provider} · ${shortModel}`
        );
      } else if (data.liveLlm === false) {
        setActiveModelBadge('Demo Mode (Add GROQ_API_KEY)');
      }

      const botMsg: ChatMessage = {
        id: `bot-${Date.now()}`,
        role: 'assistant',
        content: replyText,
        model: data.model,
      };
      setMessages((prev) => [...prev, botMsg]);
      speakAloud(replyText);
    } catch (err) {
      const errText =
        err instanceof Error
          ? err.message
          : 'Network error while reaching SparkBot AI. Please try again.';
      const errMsg: ChatMessage = {
        id: `err-${Date.now()}`,
        role: 'assistant',
        content: errText,
      };
      setMessages((prev) => [...prev, errMsg]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleStartFieldInterview = (field: string) => {
    setMode('interviewer');
    setInterviewField(field);
    sendMessageToLlm(
      `Start a ${interviewLevel} level interview for the "${field}" field. Greet me briefly and ask Question 1.`,
      { mode: 'interviewer', field, level: interviewLevel, freshHistory: true }
    );
  };

  const handleEndInterview = () => {
    sendMessageToLlm(
      'Please finish the interview now and give me my Final Interview Summary with overall score out of 10, top strengths, key areas to improve, and 3 actionable next steps.'
    );
  };

  const handleAskQuestion = (e: React.FormEvent) => {
    e.preventDefault();
    sendMessageToLlm(customQuery);
  };

  // Cleanup active mic stream/timer & audio player on unmount
  useEffect(() => {
    return () => {
      if (recordTimerRef.current) clearInterval(recordTimerRef.current);
      if (mediaStreamRef.current) {
        mediaStreamRef.current.getTracks().forEach((t) => t.stop());
      }
      stopSpeaking();
    };
  }, []);

  const stopMicRecording = () => {
    if (recordTimerRef.current) {
      clearInterval(recordTimerRef.current);
      recordTimerRef.current = null;
    }
    const rec = mediaRecorderRef.current;
    if (rec && rec.state !== 'inactive') {
      rec.stop();
    }
    setIsListening(false);
  };

  // Universal Microphone Voice Input (MediaRecorder -> Groq Whisper Large v3 Turbo)
  const handleToggleVoiceInput = async () => {
    if (typeof window === 'undefined') return;
    setVoiceError(null);

    // Second click stops recording and sends audio for transcription
    if (isListening) {
      stopMicRecording();
      return;
    }

    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setVoiceError('Microphone recording is not supported in this browser. Please type your message.');
      return;
    }

    try {
      stopSpeaking();
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaStreamRef.current = stream;

      const mimeType = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
        ? 'audio/webm;codecs=opus'
        : MediaRecorder.isTypeSupported('audio/webm')
        ? 'audio/webm'
        : MediaRecorder.isTypeSupported('audio/mp4')
        ? 'audio/mp4'
        : '';

      const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
      mediaRecorderRef.current = recorder;
      audioChunksRef.current = [];

      recorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };

      recorder.onstop = async () => {
        // Release microphone indicator in browser tab
        stream.getTracks().forEach((t) => t.stop());
        mediaStreamRef.current = null;

        const blob = new Blob(audioChunksRef.current, {
          type: recorder.mimeType || 'audio/webm',
        });
        audioChunksRef.current = [];

        if (blob.size < 400) {
          setVoiceError('Recording was too short. Click Mic, speak clearly, then click Stop to send.');
          return;
        }

        setIsTranscribing(true);
        try {
          const form = new FormData();
          form.append('audio', blob, 'speech.webm');
          const res = await fetch('/api/transcribe', { method: 'POST', body: form });
          const data = await res.json();
          if (!res.ok) {
            throw new Error(data?.error || 'Could not transcribe voice.');
          }
          const transcript = (data?.text || '').trim();
          if (!transcript) {
            setVoiceError('No speech detected. Please speak closer to your mic and try again.');
            return;
          }
          sendMessageToLlm(transcript);
        } catch (err) {
          setVoiceError(err instanceof Error ? err.message : 'Voice transcription failed.');
        } finally {
          setIsTranscribing(false);
        }
      };

      recorder.start();
      setIsListening(true);
      setRecordingSeconds(0);

      recordTimerRef.current = setInterval(() => {
        setRecordingSeconds((prev) => {
          if (prev >= 44) {
            stopMicRecording();
            return 45;
          }
          return prev + 1;
        });
      }, 1000);
    } catch (err) {
      setIsListening(false);
      const name = err instanceof DOMException ? err.name : '';
      if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
        setVoiceError('Microphone permission blocked. Click the lock/site icon in your browser address bar and allow Microphone.');
      } else if (name === 'NotFoundError') {
        setVoiceError('No microphone detected on this device.');
      } else {
        setVoiceError('Could not access microphone. Make sure no other app is using it and try again.');
      }
    }
  };

  const userTurnCount = messages.filter((m) => m.role === 'user').length;

  // Shared mode switcher & chat renderer (used in both inline card and full-screen modal)
  const renderSparkBotWorkspace = (expandedView: boolean) => (
    <div
      className={
        expandedView
          ? 'grid grid-cols-1 lg:grid-cols-12 gap-5 flex-1 min-h-0'
          : 'flex flex-col flex-1 min-h-0'
      }
    >
      {/* Robot HUD Panel (Left rail in fullscreen, compact header strip inline) */}
      <div
        className={
          expandedView
            ? 'lg:col-span-4 flex flex-col items-center justify-between bg-slate-950/70 border border-purple-500/25 rounded-2xl p-5 overflow-y-auto'
            : 'flex flex-col sm:flex-row items-center gap-4 py-3 border-b border-slate-800/70'
        }
      >
        <div
          onClick={() => speakAloud(messages[messages.length - 1]?.content || MODE_WELCOME[mode], true)}
          title="Click robot to replay latest answer aloud"
          className={`relative flex flex-col items-center justify-center cursor-pointer select-none flex-shrink-0 ${
            expandedView ? 'w-full max-w-[240px]' : 'w-24 sm:w-28'
          }`}
        >
          <div
            className={`absolute inset-0 rounded-full blur-2xl pointer-events-none transition-all duration-500 ${
              isSpeaking || isLoading
                ? 'bg-gradient-to-tr from-cyan-500/35 via-blue-600/35 to-purple-500/30 opacity-100'
                : 'bg-gradient-to-tr from-cyan-500/15 via-blue-600/15 to-transparent opacity-60'
            }`}
          />
          <img
            src="/robot.png"
            alt="SparkBot LLM Voice Assistant"
            className={`w-full h-auto object-contain relative z-10 drop-shadow-[0_12px_25px_rgba(37,99,235,0.4)] ${
              expandedView ? 'max-h-[230px]' : 'max-h-[108px]'
            }`}
            style={{
              maskImage: 'radial-gradient(ellipse 94% 94% at 50% 50%, black 76%, transparent 100%)',
              WebkitMaskImage:
                'radial-gradient(ellipse 94% 94% at 50% 50%, black 76%, transparent 100%)',
            }}
          />
          {isSpeaking ? (
            <div className="flex items-center gap-1 mt-1 bg-cyan-500/15 border border-cyan-500/40 px-2.5 py-0.5 rounded-full relative z-10">
              <span className="w-1 h-2.5 bg-cyan-400 rounded-full animate-bounce [animation-delay:-0.3s]" />
              <span className="w-1 h-4 bg-purple-400 rounded-full animate-bounce [animation-delay:-0.15s]" />
              <span className="w-1 h-2 bg-pink-400 rounded-full animate-bounce" />
              <span className="text-[10px] text-cyan-300 font-bold ml-1">Speaking</span>
            </div>
          ) : isLoading ? (
            <div className="flex items-center gap-1.5 mt-1 bg-purple-500/15 border border-purple-500/40 px-2.5 py-0.5 rounded-full relative z-10 text-[10px] text-purple-300 font-bold">
              <Loader2 className="w-3 h-3 animate-spin" />
              <span>Thinking...</span>
            </div>
          ) : isTranscribing ? (
            <div className="flex items-center gap-1.5 mt-1 bg-cyan-500/15 border border-cyan-500/40 px-2.5 py-0.5 rounded-full relative z-10 text-[10px] text-cyan-300 font-bold">
              <Loader2 className="w-3 h-3 animate-spin" />
              <span>Transcribing...</span>
            </div>
          ) : isListening ? (
            <div className="flex items-center gap-1.5 mt-1 bg-rose-500/20 border border-rose-500/50 px-2.5 py-0.5 rounded-full relative z-10 text-[10px] text-rose-300 font-bold animate-pulse">
              <Mic className="w-3 h-3" />
              <span>Listening 0:{String(recordingSeconds).padStart(2, '0')}</span>
            </div>
          ) : (
            <span className="text-[10px] text-slate-500 mt-1 font-mono">✦ Click to speak</span>
          )}
        </div>

        {/* Mode Switcher Pills */}
        <div className={`w-full flex flex-col gap-2 ${expandedView ? 'mt-4' : 'flex-1'}`}>
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                { id: 'general', label: 'Ask Anything', icon: MessageSquare },
                { id: 'interviewer', label: 'AI Interviewer', icon: Briefcase },
                { id: 'revathi', label: 'About Revathi', icon: UserCheck },
              ] as const
            ).map((tab) => {
              const Icon = tab.icon;
              const active = mode === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => handleModeSwitch(tab.id)}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-[11px] font-bold transition-all border ${
                    active
                      ? 'bg-gradient-to-r from-purple-600 to-cyan-600 text-white border-cyan-400/50 shadow-md shadow-purple-600/25'
                      : 'bg-slate-900/90 text-slate-400 border-slate-800 hover:border-purple-500/40 hover:text-white'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] text-slate-400">
            <span className="inline-flex items-center gap-1 font-mono text-cyan-300/90">
              <Sparkles className="w-3 h-3 text-purple-400" />
              <span>{activeModelBadge}</span>
            </span>
            {mode === 'interviewer' && interviewField && (
              <span className="px-2 py-0.5 rounded-md bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 font-semibold">
                {interviewField} · {interviewLevel}
              </span>
            )}
          </div>

          {/* Interviewer Setup Panel (Field & Level selector) */}
          {mode === 'interviewer' && (
            <div className="mt-1 p-2.5 rounded-xl bg-slate-950/80 border border-cyan-500/25 space-y-2">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <span className="text-[10px] font-bold uppercase tracking-wider text-cyan-300">
                  Pick Field to Start Interview:
                </span>
                <div className="flex items-center gap-1">
                  {INTERVIEW_LEVELS.map((lvl) => (
                    <button
                      key={lvl}
                      type="button"
                      onClick={() => setInterviewLevel(lvl)}
                      className={`px-2 py-0.5 rounded text-[10px] font-semibold transition-all ${
                        interviewLevel === lvl
                          ? 'bg-cyan-500 text-slate-950 font-bold'
                          : 'bg-slate-900 text-slate-400 hover:text-white border border-slate-800'
                      }`}
                    >
                      {lvl}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {INTERVIEW_FIELDS.map((field) => (
                  <button
                    key={field}
                    type="button"
                    disabled={isLoading}
                    onClick={() => handleStartFieldInterview(field)}
                    className={`px-2 py-1 rounded-lg text-[10px] font-semibold border transition-all disabled:opacity-50 ${
                      interviewField === field
                        ? 'bg-purple-600/30 border-purple-400 text-white'
                        : 'bg-slate-900/90 border-slate-800 text-slate-300 hover:border-cyan-400/50 hover:text-cyan-300'
                    }`}
                  >
                    {field}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* ChatGPT-Style Conversation Column */}
      <div
        className={
          expandedView
            ? 'lg:col-span-8 flex flex-col min-h-0 bg-slate-950/60 border border-slate-800 rounded-2xl p-4'
            : 'flex flex-col flex-1 min-h-0 pt-3'
        }
      >
        {/* Scrollable Chat History */}
        <div
          ref={expandedView ? modalChatScrollRef : chatScrollRef}
          className={`flex-1 overflow-y-auto space-y-3 pr-1 ${
            expandedView ? 'min-h-[360px]' : 'max-h-[260px] min-h-[210px]'
          }`}
        >
          {messages.map((msg) => {
            const isUser = msg.role === 'user';
            return (
              <div
                key={msg.id}
                className={`flex items-start gap-2.5 ${isUser ? 'justify-end' : 'justify-start'}`}
              >
                {!isUser && (
                  <div className="w-7 h-7 rounded-xl bg-gradient-to-br from-purple-600 to-cyan-500 flex items-center justify-center flex-shrink-0 mt-0.5 shadow-md">
                    <Bot className="w-4 h-4 text-white" />
                  </div>
                )}

                <div
                  className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-xs sm:text-[13px] shadow-md ${
                    isUser
                      ? 'bg-gradient-to-r from-purple-600 to-indigo-600 text-white rounded-tr-sm'
                      : 'bg-slate-950/90 border border-slate-800 text-slate-200 rounded-tl-sm'
                  }`}
                >
                  {isUser ? (
                    <p className="whitespace-pre-wrap leading-relaxed">{msg.content}</p>
                  ) : (
                    <>
                      {renderFormattedMessage(msg.content)}
                      <div className="mt-2 pt-1.5 border-t border-slate-800/80 flex items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => speakAloud(msg.content, true)}
                          className="inline-flex items-center gap-1 text-[10px] font-semibold text-slate-400 hover:text-cyan-300 transition-colors"
                          title="Read this response aloud"
                        >
                          <Volume2 className="w-3 h-3" />
                          <span>Listen</span>
                        </button>
                      </div>
                    </>
                  )}
                </div>
              </div>
            );
          })}

          {isLoading && (
            <div className="flex items-start gap-2.5">
              <div className="w-7 h-7 rounded-xl bg-gradient-to-br from-purple-600 to-cyan-500 flex items-center justify-center flex-shrink-0">
                <Loader2 className="w-4 h-4 text-white animate-spin" />
              </div>
              <div className="rounded-2xl rounded-tl-sm px-3.5 py-2.5 bg-slate-950/90 border border-purple-500/30 text-xs text-cyan-300 flex items-center gap-2">
                <span>SparkBot is thinking</span>
                <span className="inline-flex gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-cyan-400 animate-bounce [animation-delay:-0.3s]" />
                  <span className="w-1.5 h-1.5 rounded-full bg-purple-400 animate-bounce [animation-delay:-0.15s]" />
                  <span className="w-1.5 h-1.5 rounded-full bg-cyan-400 animate-bounce" />
                </span>
              </div>
            </div>
          )}
        </div>

        {/* Starter Prompts (when conversation hasn't started) OR End & Score Interview button */}
        {userTurnCount === 0 && QUICK_PROMPTS[mode].length > 0 && (
          <div className="pt-2.5 flex flex-wrap gap-1.5">
            {QUICK_PROMPTS[mode].map((prompt) => (
              <button
                key={prompt}
                type="button"
                disabled={isLoading}
                onClick={() => sendMessageToLlm(prompt)}
                className="text-[11px] px-2.5 py-1 rounded-full bg-slate-950/80 border border-slate-800 hover:border-purple-500/50 text-slate-300 hover:text-cyan-300 transition-all truncate max-w-full"
              >
                {prompt}
              </button>
            ))}
          </div>
        )}

        {mode === 'interviewer' && userTurnCount >= 2 && (
          <div className="pt-2 flex items-center justify-end">
            <button
              type="button"
              disabled={isLoading}
              onClick={handleEndInterview}
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-emerald-500/15 border border-emerald-500/40 text-emerald-300 hover:bg-emerald-500 hover:text-slate-950 text-[11px] font-bold transition-all disabled:opacity-50"
            >
              <Award className="w-3.5 h-3.5" />
              <span>End &amp; Score Interview</span>
            </button>
          </div>
        )}

        {/* Voice Recording / Error Status Banner */}
        {isListening && (
          <div className="mt-2 px-3 py-1.5 rounded-xl bg-rose-500/15 border border-rose-500/40 flex items-center justify-between gap-2 text-[11px] text-rose-200">
            <span className="flex items-center gap-2 font-semibold">
              <span className="w-2 h-2 rounded-full bg-rose-500 animate-ping" />
              <span>Listening (0:{String(recordingSeconds).padStart(2, '0')}) — Speak now, then click Stop &amp; Send</span>
            </span>
            <button
              type="button"
              onClick={handleToggleVoiceInput}
              className="px-2.5 py-0.5 rounded-lg bg-rose-500 hover:bg-rose-400 text-white font-bold text-[10px] flex-shrink-0"
            >
              Stop &amp; Send
            </button>
          </div>
        )}

        {isTranscribing && (
          <div className="mt-2 px-3 py-1.5 rounded-xl bg-cyan-500/15 border border-cyan-500/35 flex items-center gap-2 text-[11px] text-cyan-200 font-semibold">
            <Loader2 className="w-3.5 h-3.5 animate-spin text-cyan-400" />
            <span>Converting your voice to text via Whisper AI...</span>
          </div>
        )}

        {voiceError && (
          <div className="mt-2 px-3 py-1.5 rounded-xl bg-amber-500/15 border border-amber-500/40 flex items-center justify-between gap-2 text-[11px] text-amber-200">
            <span>{voiceError}</span>
            <button
              type="button"
              onClick={() => setVoiceError(null)}
              className="text-amber-300 hover:text-white font-bold px-1"
            >
              ✕
            </button>
          </div>
        )}

        {/* Chat Input Bar + Microphone */}
        <form
          onSubmit={handleAskQuestion}
          className="pt-3 mt-2 flex items-center gap-2 border-t border-slate-800/80"
        >
          <div className="relative flex-1">
            <input
              type="text"
              value={customQuery}
              onChange={(e) => setCustomQuery(e.target.value)}
              disabled={isLoading || isTranscribing}
              placeholder={
                isListening
                  ? 'Listening to your microphone... click red mic to send'
                  : mode === 'interviewer'
                  ? interviewField
                    ? `Type or speak your answer for ${interviewField}...`
                    : 'Type any field to start (e.g. Python, DevOps, Marketing)...'
                  : mode === 'revathi'
                  ? "Ask anything about Revathi's experience, Agile cert, projects..."
                  : 'Ask SparkBot anything — coding, interview prep, career, or general...'
              }
              className="w-full bg-slate-950/90 border border-slate-800 focus:border-purple-500 rounded-xl pl-3.5 pr-10 py-2.5 text-xs sm:text-sm text-white placeholder:text-slate-500 outline-none transition-colors disabled:opacity-60"
            />
            <button
              type="button"
              onClick={handleToggleVoiceInput}
              disabled={isLoading || isTranscribing}
              title={isListening ? 'Stop recording and send' : 'Click to speak into microphone'}
              className={`absolute right-2 top-1/2 -translate-y-1/2 p-1.5 rounded-lg transition-colors ${
                isListening
                  ? 'bg-red-500 text-white animate-pulse'
                  : 'text-slate-400 hover:text-cyan-400'
              }`}
            >
              {isListening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
            </button>
          </div>

          <button
            type="submit"
            disabled={!customQuery.trim() || isLoading || isTranscribing}
            className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 disabled:opacity-40 text-white text-xs font-bold transition-all shadow-md shadow-purple-600/30 flex items-center gap-1.5"
          >
            <span>{isLoading ? '...' : 'Send'}</span>
            <Send className="w-3.5 h-3.5" />
          </button>
        </form>
      </div>
    </div>
  );

  return (
    <section
      id="terminal"
      className="py-24 relative bg-slate-950/70 border-y border-slate-800/80 overflow-hidden"
    >
      {/* Background ambient lighting */}
      <div className="absolute top-1/2 left-1/4 -translate-y-1/2 w-[600px] h-[400px] bg-purple-600/10 rounded-full blur-[160px] pointer-events-none" />
      <div className="absolute top-1/2 right-1/4 -translate-y-1/2 w-[600px] h-[400px] bg-cyan-600/10 rounded-full blur-[160px] pointer-events-none" />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        {/* Section Header */}
        <div className="text-center max-w-3xl mx-auto mb-14">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-purple-500/10 border border-purple-500/20 text-purple-400 text-xs font-semibold mb-3 shadow-sm">
            <span className="w-2 h-2 rounded-full bg-cyan-400 animate-ping" />
            <span>LLM Voice AI Assistant, Mock Interviewer &amp; CLI</span>
          </div>
          <h2 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold text-white tracking-tight mb-4">
            SparkBot AI Assistant &amp; Developer CLI
          </h2>
          <p className="text-slate-400 text-base sm:text-lg">
            Chat or speak aloud with SparkBot — powered by an LLM to answer any question, run live field-specific mock interviews with real-time scoring, or explore Revathi&apos;s background.
          </p>
        </div>

        {/* 2-Column Layout: SparkBot LLM on Left + CLI on Right */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
          {/* ==================================================== */}
          {/* LEFT COLUMN: SparkBot LLM + Voice + Interviewer      */}
          {/* ==================================================== */}
          <div className="lg:col-span-6 flex flex-col bg-gradient-to-b from-slate-900/95 via-slate-900/90 to-purple-950/25 border-2 border-purple-500/40 hover:border-purple-400/80 rounded-3xl p-5 sm:p-6 shadow-2xl shadow-purple-950/40 backdrop-blur-xl relative justify-between transition-all duration-300">
            {/* Top Toolbar */}
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-800/80">
              <div className="flex items-center gap-2">
                <div className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse shadow-sm shadow-emerald-400" />
                <span className="text-xs font-bold text-white tracking-wide uppercase">
                  SparkBot AI
                </span>
                <span className="hidden sm:inline-block px-2 py-0.5 rounded-full bg-cyan-500/15 border border-cyan-500/30 text-[10px] font-bold text-cyan-300">
                  LLM LIVE
                </span>
              </div>

              {/* Voice, Reset & Fullscreen Controls */}
              <div className="flex items-center gap-1.5">
                {isSpeaking && (
                  <button
                    type="button"
                    onClick={stopSpeaking}
                    className="flex items-center gap-1 px-2 py-1.5 rounded-lg bg-rose-500/20 border border-rose-500/40 text-rose-300 hover:bg-rose-500 hover:text-white text-[11px] font-semibold transition-all"
                  >
                    <Square className="w-3 h-3 fill-current" />
                    <span>Stop</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => {
                    if (speechEnabled) stopSpeaking();
                    setSpeechEnabled(!speechEnabled);
                  }}
                  title={speechEnabled ? 'Mute speaker voice' : 'Enable speaker voice'}
                  className={`p-2 rounded-xl border transition-all text-xs flex items-center gap-1 ${
                    speechEnabled
                      ? 'bg-purple-500/20 border-purple-500/50 text-purple-300 hover:bg-purple-500 hover:text-white'
                      : 'bg-slate-800 border-slate-700 text-slate-400 hover:text-white'
                  }`}
                >
                  {speechEnabled ? (
                    <Volume2 className="w-3.5 h-3.5 text-cyan-400" />
                  ) : (
                    <VolumeX className="w-3.5 h-3.5" />
                  )}
                  <span className="hidden xl:inline text-[11px] font-semibold">
                    {speechEnabled ? 'Voice ON' : 'Muted'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={handleResetChat}
                  title="New chat"
                  className="p-2 rounded-xl bg-slate-800/80 border border-slate-700 text-slate-400 hover:text-white hover:border-purple-500/50 transition-all"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>

                <button
                  type="button"
                  onClick={() => setIsExpanded(true)}
                  title="Expand full-screen ChatGPT view"
                  className="p-2 rounded-xl bg-slate-800/80 border border-slate-700 text-cyan-300 hover:text-white hover:bg-cyan-600/30 hover:border-cyan-400/60 transition-all"
                >
                  <Maximize2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {renderSparkBotWorkspace(false)}
          </div>

          {/* ==================================================== */}
          {/* RIGHT COLUMN: Developer CLI Simulator               */}
          {/* ==================================================== */}
          <div className="lg:col-span-6 flex flex-col bg-slate-900/90 border-2 border-slate-800 hover:border-slate-700 rounded-3xl shadow-2xl overflow-hidden font-mono text-xs sm:text-sm backdrop-blur-md transition-all duration-300">
            {/* Title Bar */}
            <div className="bg-slate-950/90 px-5 py-4 border-b border-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="w-3 h-3 rounded-full bg-red-500/80" />
                <span className="w-3 h-3 rounded-full bg-yellow-500/80" />
                <span className="w-3 h-3 rounded-full bg-emerald-500/80" />
              </div>
              <div className="text-slate-400 text-xs font-semibold flex items-center gap-1.5">
                <TermIcon className="w-3.5 h-3.5 text-purple-400" />
                <span>revathi@cloud: ~/resume</span>
              </div>
              <div className="text-emerald-400 text-xs font-semibold">● bash 5.2</div>
            </div>

            {/* Terminal Body */}
            <div
              ref={terminalScrollRef}
              className="p-5 sm:p-6 max-h-[500px] min-h-[420px] overflow-y-auto space-y-4 flex-1"
            >
              <div className="text-slate-500 text-xs">
                Type &apos;<span className="text-slate-300">help</span>&apos; to view all interactive commands.
              </div>

              {history.map((item, idx) => (
                <div key={idx} className="space-y-1">
                  <div className="flex items-center gap-2 text-purple-400 font-bold">
                    <span>revathi@cloud:~$</span>
                    <span className="text-white font-normal">{item.command}</span>
                  </div>
                  <div className="pl-4">{item.output}</div>
                </div>
              ))}

              <form onSubmit={handleCommand} className="flex items-center gap-2 pt-2">
                <span className="text-purple-400 font-bold flex-shrink-0">revathi@cloud:~$</span>
                <input
                  type="text"
                  value={inputVal}
                  onChange={(e) => setInputVal(e.target.value)}
                  placeholder="Type a command (certifications, projects, skills, clear)..."
                  className="flex-1 bg-transparent border-none outline-none text-white font-mono placeholder:text-slate-600 focus:ring-0 text-xs sm:text-sm"
                  autoComplete="off"
                  spellCheck="false"
                />
              </form>
            </div>

            {/* Quick Command Action Bar at bottom of CLI */}
            <div className="bg-slate-950/70 px-4 py-2.5 border-t border-slate-800/80 flex items-center gap-2 overflow-x-auto text-xs text-slate-400">
              <span className="text-slate-500 text-[11px] font-semibold flex-shrink-0">
                Quick run:
              </span>
              {['whoami', 'skills', 'certifications', 'projects', 'sudo hire-me', 'clear'].map(
                (cmd) => (
                  <button
                    key={cmd}
                    onClick={() => executeCliCommand(cmd)}
                    className="px-2 py-0.5 rounded-md bg-slate-800 hover:bg-purple-600 hover:text-white border border-slate-700 text-[11px] text-slate-300 transition-colors flex-shrink-0 font-mono"
                  >
                    {cmd}
                  </button>
                )
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Full-Screen ChatGPT-Style SparkBot Modal */}
      {isExpanded && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/90 backdrop-blur-md animate-in fade-in duration-200"
          onClick={() => setIsExpanded(false)}
          role="dialog"
          aria-modal="true"
          aria-label="SparkBot Full-Screen AI Assistant"
        >
          <div
            className="bg-slate-900 border-2 border-purple-500/40 rounded-3xl max-w-6xl w-full h-[90vh] flex flex-col p-5 sm:p-6 shadow-2xl relative"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="flex items-center justify-between gap-3 pb-4 mb-4 border-b border-slate-800">
              <div className="flex items-center gap-2.5">
                <div className="w-3 h-3 rounded-full bg-emerald-400 animate-pulse" />
                <span className="text-sm sm:text-base font-extrabold text-white tracking-wide">
                  SparkBot AI — Full-Screen Studio
                </span>
                <span className="px-2 py-0.5 rounded-full bg-cyan-500/15 border border-cyan-500/30 text-[10px] font-bold text-cyan-300">
                  {activeModelBadge}
                </span>
              </div>

              <div className="flex items-center gap-2">
                {isSpeaking && (
                  <button
                    type="button"
                    onClick={stopSpeaking}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-rose-500/20 border border-rose-500/40 text-rose-300 hover:bg-rose-500 hover:text-white text-xs font-semibold transition-all"
                  >
                    <Square className="w-3 h-3 fill-current" />
                    <span>Stop Voice</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => {
                    if (speechEnabled) stopSpeaking();
                    setSpeechEnabled(!speechEnabled);
                  }}
                  className={`px-3 py-1.5 rounded-xl border text-xs font-semibold flex items-center gap-1.5 transition-all ${
                    speechEnabled
                      ? 'bg-purple-500/20 border-purple-500/50 text-purple-200'
                      : 'bg-slate-800 border-slate-700 text-slate-400'
                  }`}
                >
                  {speechEnabled ? (
                    <Volume2 className="w-4 h-4 text-cyan-400" />
                  ) : (
                    <VolumeX className="w-4 h-4" />
                  )}
                  <span>{speechEnabled ? 'Voice ON' : 'Muted'}</span>
                </button>

                <button
                  type="button"
                  onClick={handleResetChat}
                  className="px-3 py-1.5 rounded-xl bg-slate-800 border border-slate-700 text-slate-300 hover:text-white text-xs font-semibold flex items-center gap-1.5 transition-all"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">New Chat</span>
                </button>

                <button
                  type="button"
                  onClick={() => setIsExpanded(false)}
                  className="p-2 rounded-xl bg-slate-800 border border-slate-700 text-slate-300 hover:text-white hover:bg-purple-600/40 transition-all"
                  title="Exit full-screen"
                >
                  <Minimize2 className="w-4 h-4" />
                </button>
              </div>
            </div>

            {renderSparkBotWorkspace(true)}
          </div>
        </div>
      )}
    </section>
  );
}
