import { NextRequest, NextResponse } from 'next/server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

// Simple per-IP rate limiter for audio transcription (20 req/min)
const WINDOW_MS = 60_000;
const MAX_REQ = 20;
const hits = new Map<string, { count: number; resetAt: number }>();

function allowRequest(ip: string): boolean {
  const now = Date.now();
  const entry = hits.get(ip);
  if (!entry || now > entry.resetAt) {
    hits.set(ip, { count: 1, resetAt: now + WINDOW_MS });
    return true;
  }
  if (entry.count >= MAX_REQ) return false;
  entry.count += 1;
  return true;
}

export async function POST(req: NextRequest) {
  try {
    const ip =
      req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
      req.headers.get('x-real-ip') ||
      'unknown';

    if (!allowRequest(ip)) {
      return NextResponse.json(
        { error: 'Too many voice requests. Please wait a moment.' },
        { status: 429 }
      );
    }

    const groqKey = process.env.GROQ_API_KEY?.trim();
    if (!groqKey) {
      return NextResponse.json(
        { error: 'Voice transcription requires GROQ_API_KEY on the server.' },
        { status: 503 }
      );
    }

    const incoming = await req.formData();
    const audioFile = incoming.get('audio');
    if (!(audioFile instanceof Blob) || audioFile.size === 0) {
      return NextResponse.json({ error: 'No audio recorded.' }, { status: 400 });
    }

    // Cap upload size at 10 MB
    if (audioFile.size > 10 * 1024 * 1024) {
      return NextResponse.json({ error: 'Audio clip is too long. Keep recordings under 60s.' }, { status: 413 });
    }

    const form = new FormData();
    const ext = audioFile.type.includes('mp4') ? 'mp4' : audioFile.type.includes('ogg') ? 'ogg' : 'webm';
    form.append('file', audioFile, `voice.${ext}`);
    form.append('model', 'whisper-large-v3-turbo');
    form.append('language', 'en');
    form.append('response_format', 'json');

    const res = await fetch('https://api.groq.com/openai/v1/audio/transcriptions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${groqKey}`,
      },
      body: form,
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      console.error('[SparkBot /api/transcribe]', res.status, errText.slice(0, 200));
      return NextResponse.json(
        { error: 'Could not transcribe audio. Please try speaking again.' },
        { status: 502 }
      );
    }

    const data = await res.json();
    const text = (data?.text || '').trim();
    return NextResponse.json({ text });
  } catch (err) {
    console.error('[SparkBot /api/transcribe]', err);
    return NextResponse.json(
      { error: 'Voice transcription error. Please try again.' },
      { status: 500 }
    );
  }
}
