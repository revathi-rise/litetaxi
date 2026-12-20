import { NextRequest, NextResponse } from 'next/server';
import { MsEdgeTTS, OUTPUT_FORMAT } from 'msedge-tts';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

// Fast, ultra-natural conversational neural voices (JennyNeural: ~200-400ms TTFB)
const ALLOWED_VOICES: Record<string, string> = {
  jenny: 'en-US-JennyNeural',
  aria: 'en-US-AriaNeural',
  emma: 'en-US-EmmaMultilingualNeural',
  neerja: 'en-IN-NeerjaNeural',
  andrew: 'en-US-AndrewMultilingualNeural',
};

// Per-IP rate limiter (50 req/min to support sentence pipelining)
const WINDOW_MS = 60_000;
const MAX_REQ = 50;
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

function sanitizeForNeuralTts(raw: string): string {
  return raw
    .replace(/```[\s\S]*?```/g, ' I have shared the code example on screen. ')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/\*([^*]+)\*/g, '$1')
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/https?:\/\/\S+/g, '')
    .replace(/\|/g, ', ')
    .replace(/&/g, ' and ')
    .replace(/[<>]/g, ' ')
    .replace(/[\u0000-\u001F\u007F]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 1200);
}

// Keep a warm MsEdgeTTS WebSocket pool per voice to eliminate ~500ms connect overhead
const warmPool = new Map<string, { tts: MsEdgeTTS; lastUsed: number }>();
const POOL_TTL_MS = 25_000;

async function acquireWarmTts(voiceId: string): Promise<MsEdgeTTS> {
  const now = Date.now();
  const existing = warmPool.get(voiceId);
  if (existing && now - existing.lastUsed < POOL_TTL_MS) {
    existing.lastUsed = now;
    return existing.tts;
  }
  if (existing) {
    try {
      existing.tts.close();
    } catch (_) {}
    warmPool.delete(voiceId);
  }
  const tts = new MsEdgeTTS();
  await tts.setMetadata(voiceId, OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3);
  warmPool.set(voiceId, { tts, lastUsed: now });
  return tts;
}

async function createStreamingAudioResponse(text: string, voiceKey: string) {
  const cleanText = sanitizeForNeuralTts(text);
  if (!cleanText) {
    return NextResponse.json({ error: 'Text is required.' }, { status: 400 });
  }

  const voiceId = ALLOWED_VOICES[voiceKey.toLowerCase()] || ALLOWED_VOICES.jenny;

  let tts: MsEdgeTTS;
  let audioStream: AsyncIterable<Buffer | Uint8Array>;
  try {
    tts = await acquireWarmTts(voiceId);
    ({ audioStream } = tts.toStream(cleanText, { rate: '+6%' }));
  } catch {
    // Reconnect fresh if pooled socket went stale
    warmPool.delete(voiceId);
    tts = await acquireWarmTts(voiceId);
    ({ audioStream } = tts.toStream(cleanText, { rate: '+6%' }));
  }

  const webStream = new ReadableStream<Uint8Array>({
    async start(controller) {
      try {
        for await (const chunk of audioStream) {
          const bytes = Buffer.isBuffer(chunk)
            ? new Uint8Array(chunk.buffer, chunk.byteOffset, chunk.byteLength)
            : new Uint8Array(chunk);
          controller.enqueue(bytes);
        }
        controller.close();
      } catch (err) {
        warmPool.delete(voiceId);
        try {
          tts.close();
        } catch (_) {}
        controller.error(err);
      }
    },
    cancel() {
      // Client stopped playback early; discard socket cleanly so next call is fresh
      warmPool.delete(voiceId);
      try {
        tts.close();
      } catch (_) {}
    },
  });

  return new NextResponse(webStream, {
    status: 200,
    headers: {
      'Content-Type': 'audio/mpeg',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}

// Streaming GET endpoint so browser <audio src="/api/tts?..."> plays the first chunk immediately!
export async function GET(req: NextRequest) {
  try {
    const ip =
      req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
      req.headers.get('x-real-ip') ||
      'unknown';

    if (!allowRequest(ip)) {
      return NextResponse.json({ error: 'Too many voice requests.' }, { status: 429 });
    }

    const text = req.nextUrl.searchParams.get('text') || '';
    const voice = req.nextUrl.searchParams.get('voice') || 'jenny';
    return await createStreamingAudioResponse(text, voice);
  } catch (err) {
    console.error('[SparkBot GET /api/tts]', err);
    return NextResponse.json({ error: 'Neural voice synthesis unavailable.' }, { status: 502 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const ip =
      req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
      req.headers.get('x-real-ip') ||
      'unknown';

    if (!allowRequest(ip)) {
      return NextResponse.json({ error: 'Too many voice requests.' }, { status: 429 });
    }

    const body = (await req.json()) as { text?: string; voice?: string };
    return await createStreamingAudioResponse(body?.text || '', body?.voice || 'jenny');
  } catch (err) {
    console.error('[SparkBot POST /api/tts]', err);
    return NextResponse.json({ error: 'Neural voice synthesis unavailable.' }, { status: 502 });
  }
}
