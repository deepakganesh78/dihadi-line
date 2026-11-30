// Vercel serverless function: the production twin of the /api/tts middleware in vite.config.ts.
// Kept self-contained so the Node runtime resolves it without cross-file ESM imports.
import type { IncomingMessage, ServerResponse } from 'node:http';
import { MsEdgeTTS, OUTPUT_FORMAT } from 'msedge-tts';

const ALLOWED_VOICES = new Set(['hi-IN-SwaraNeural', 'hi-IN-MadhurNeural', 'en-IN-NeerjaNeural']);
const MAX_TEXT = 1000;
const MAX_BODY = 16_384;

// Per-instance LRU so repeated prompts on a warm instance skip synthesis.
const cache = new Map<string, Buffer>();
const MAX_CACHE = 64;

function remember(key: string, buf: Buffer): void {
  if (cache.size >= MAX_CACHE) {
    const oldest = cache.keys().next().value;
    if (oldest) cache.delete(oldest);
  }
  cache.set(key, buf);
}

async function synthesize(text: string, voice: string, rate: string): Promise<Buffer> {
  const key = `${voice}|${rate}|${text}`;
  const hit = cache.get(key);
  if (hit) {
    cache.delete(key);
    cache.set(key, hit);
    return hit;
  }
  // The upstream voice service intermittently drops connections from datacenter IPs; retry on a fresh socket.
  let lastError: unknown;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const buf = await synthesizeOnce(text, voice, rate);
      if (buf.length > 0) {
        remember(key, buf);
        return buf;
      }
      lastError = new Error('empty synthesis output');
    } catch (err) {
      lastError = err;
    }
    await new Promise((r) => setTimeout(r, 250 * (attempt + 1)));
  }
  throw lastError;
}

async function synthesizeOnce(text: string, voice: string, rate: string): Promise<Buffer> {
  const tts = new MsEdgeTTS();
  try {
    await tts.setMetadata(voice, OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3);
    const { audioStream } = tts.toStream(text, { rate });
    const chunks: Buffer[] = [];
    for await (const chunk of audioStream) {
      chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
    }
    return Buffer.concat(chunks);
  } finally {
    try {
      tts.close();
    } catch {
      // ignore close errors
    }
  }
}

async function readJson(req: IncomingMessage & { body?: unknown }): Promise<Record<string, unknown>> {
  // Vercel pre-parses JSON bodies; fall back to reading the stream when it hasn't.
  if (req.body && typeof req.body === 'object') return req.body as Record<string, unknown>;
  if (typeof req.body === 'string') return JSON.parse(req.body);
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of req) {
    size += (chunk as Buffer).length;
    if (size > MAX_BODY) throw new Error('body too large');
    chunks.push(chunk as Buffer);
  }
  return JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}');
}

export default async function handler(req: IncomingMessage & { body?: unknown }, res: ServerResponse) {
  if (req.method === 'GET') {
    res.statusCode = 200;
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify({ ok: true, voices: Array.from(ALLOWED_VOICES) }));
    return;
  }
  if (req.method !== 'POST') {
    res.statusCode = 405;
    res.setHeader('Allow', 'GET, POST');
    res.end('Method Not Allowed');
    return;
  }

  let parsed: Record<string, unknown>;
  try {
    parsed = await readJson(req);
  } catch {
    res.statusCode = 400;
    res.end('Invalid JSON');
    return;
  }

  const text = typeof parsed.text === 'string' ? parsed.text.trim().slice(0, MAX_TEXT) : '';
  const voice =
    typeof parsed.voice === 'string' && ALLOWED_VOICES.has(parsed.voice) ? parsed.voice : 'hi-IN-SwaraNeural';
  const rate = typeof parsed.rate === 'string' && /^[+-]\d{1,2}%$/.test(parsed.rate) ? parsed.rate : '-4%';

  if (!text) {
    res.statusCode = 400;
    res.end('Missing text');
    return;
  }

  try {
    const mp3 = await synthesize(text, voice, rate);
    res.statusCode = 200;
    res.setHeader('Content-Type', 'audio/mpeg');
    res.setHeader('Cache-Control', 'no-store');
    res.end(mp3);
  } catch (err) {
    console.error('tts failed after retries:', err instanceof Error ? err.message : String(err));
    res.statusCode = 502;
    res.end('TTS unavailable');
  }
}
