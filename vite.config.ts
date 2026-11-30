import type { IncomingMessage, ServerResponse } from 'node:http';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { MsEdgeTTS, OUTPUT_FORMAT } from 'msedge-tts';

const ALLOWED_VOICES = new Set([
  'hi-IN-SwaraNeural',
  'hi-IN-MadhurNeural',
  'en-IN-NeerjaNeural',
]);

// In-memory LRU cache (max 64 audio clips) for instant repeated prompts
const audioCache = new Map<string, Buffer>();
const MAX_CACHE_ENTRIES = 64;

function getCachedAudio(key: string): Buffer | undefined {
  const hit = audioCache.get(key);
  if (hit) {
    audioCache.delete(key);
    audioCache.set(key, hit);
  }
  return hit;
}

function setCachedAudio(key: string, buf: Buffer): void {
  if (audioCache.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = audioCache.keys().next().value;
    if (oldestKey) audioCache.delete(oldestKey);
  }
  audioCache.set(key, buf);
}

async function synthesizeNeuralAudio(
  text: string,
  voice: string,
  rate: string
): Promise<Buffer> {
  const cacheKey = `${voice}|${rate}|${text}`;
  const cached = getCachedAudio(cacheKey);
  if (cached) return cached;

  const tts = new MsEdgeTTS();
  try {
    await tts.setMetadata(voice, OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3);
    const { audioStream } = tts.toStream(text, { rate });
    const chunks: Buffer[] = [];
    for await (const chunk of audioStream) {
      chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
    }
    const buf = Buffer.concat(chunks);
    if (buf.length > 0) {
      setCachedAudio(cacheKey, buf);
    }
    return buf;
  } finally {
    try {
      tts.close();
    } catch {
      // ignore close errors
    }
  }
}

function attachTtsMiddleware(
  middlewares: {
    use: (
      path: string,
      handler: (req: IncomingMessage, res: ServerResponse) => void
    ) => void;
  }
) {
  middlewares.use('/api/tts', (req, res) => {
    if (req.method === 'GET') {
      res.statusCode = 200;
      res.setHeader('Content-Type', 'application/json');
      res.end(JSON.stringify({ ok: true, voices: Array.from(ALLOWED_VOICES) }));
      return;
    }

    if (req.method !== 'POST') {
      res.statusCode = 405;
      res.end('Method Not Allowed');
      return;
    }

    const bodyChunks: Buffer[] = [];
    let bodySize = 0;

    req.on('data', (chunk: Buffer) => {
      bodySize += chunk.length;
      if (bodySize <= 16_384) {
        bodyChunks.push(chunk);
      }
    });

    req.on('end', async () => {
      try {
        const parsed = JSON.parse(Buffer.concat(bodyChunks).toString('utf8')) as {
          text?: unknown;
          voice?: unknown;
          rate?: unknown;
        };
        const text = typeof parsed.text === 'string' ? parsed.text.trim().slice(0, 1000) : '';
        const voice =
          typeof parsed.voice === 'string' && ALLOWED_VOICES.has(parsed.voice)
            ? parsed.voice
            : 'hi-IN-SwaraNeural';
        const rate =
          typeof parsed.rate === 'string' && /^[+-]\d{1,2}%$/.test(parsed.rate)
            ? parsed.rate
            : '-4%';

        if (!text) {
          res.statusCode = 400;
          res.end('Missing text');
          return;
        }

        const mp3 = await synthesizeNeuralAudio(text, voice, rate);
        if (mp3.length === 0) {
          res.statusCode = 502;
          res.end('Empty synthesis output');
          return;
        }

        res.statusCode = 200;
        res.setHeader('Content-Type', 'audio/mpeg');
        res.setHeader('Cache-Control', 'no-store');
        res.end(mp3);
      } catch {
        res.statusCode = 502;
        res.end('TTS unavailable');
      }
    });
  });
}

function neuralTtsPlugin(): Plugin {
  return {
    name: 'dihadi-neural-tts',
    configureServer(server) {
      attachTtsMiddleware(server.middlewares);
    },
    configurePreviewServer(server) {
      attachTtsMiddleware(server.middlewares);
    },
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), neuralTtsPlugin()],
});
