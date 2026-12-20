import { NextRequest, NextResponse } from 'next/server';
import { MsEdgeTTS, OUTPUT_FORMAT } from 'msedge-tts';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const ALLOWED_VOICES: Record<string, string> = {
  ava: 'en-US-AvaMultilingualNeural',
  neerja: 'en-IN-NeerjaExpressiveNeural',
  emma: 'en-US-EmmaMultilingualNeural',
  andrew: 'en-US-AndrewMultilingualNeural',
};

// Per-IP rate limiter (35 req/min)
const WINDOW_MS = 60_000;
const MAX_REQ = 35;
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
    // Escape XML reserved chars so SSML never fails
    .replace(/&/g, ' and ')
    .replace(/[<>]/g, ' ')
    .replace(/[\u0000-\u001F\u007F]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 1400);
}

export async function POST(req: NextRequest) {
  let tts: MsEdgeTTS | null = null;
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

    const body = (await req.json()) as { text?: string; voice?: string };
    const cleanText = sanitizeForNeuralTts(body?.text || '');
    if (!cleanText) {
      return NextResponse.json({ error: 'Text is required.' }, { status: 400 });
    }

    const voiceKey = (body?.voice || 'emma').toLowerCase();
    const voiceId = ALLOWED_VOICES[voiceKey] || ALLOWED_VOICES.emma;

    tts = new MsEdgeTTS();
    await tts.setMetadata(voiceId, OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3);

    const { audioStream } = tts.toStream(cleanText);
    const chunks: Buffer[] = [];
    for await (const chunk of audioStream) {
      chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
    }

    const audioBuffer = Buffer.concat(chunks);
    if (audioBuffer.length === 0) {
      throw new Error('Neural TTS returned empty audio');
    }

    return new NextResponse(audioBuffer, {
      status: 200,
      headers: {
        'Content-Type': 'audio/mpeg',
        'Content-Length': String(audioBuffer.length),
        'Cache-Control': 'no-store',
      },
    });
  } catch (err) {
    console.error('[SparkBot /api/tts]', err);
    return NextResponse.json(
      { error: 'Neural voice synthesis unavailable.' },
      { status: 502 }
    );
  } finally {
    if (tts) {
      try {
        tts.close();
      } catch (_) {}
    }
  }
}
