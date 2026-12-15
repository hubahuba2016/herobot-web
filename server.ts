import 'dotenv/config';
import express from 'express';
import type { Request, Response, NextFunction } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import JSZip from 'jszip';
import { GoogleGenAI, ThinkingLevel } from '@google/genai';

const execFileAsync = promisify(execFile);
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const DIST_DIR = path.resolve(__dirname, 'dist');

interface ChatHistoryItem {
  role: 'user' | 'model';
  text: string;
}

interface ChatRequestBody {
  messages?: ChatHistoryItem[];
  systemInstruction?: string;
  thinkingLevel?: 'LOW' | 'MEDIUM' | 'HIGH';
}

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error(
      'GEMINI_API_KEY is not configured. Add it in Settings > Secrets to enable Herobot replies.'
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function mapThinkingLevel(level?: string): ThinkingLevel {
  switch (level) {
    case 'LOW':
      return ThinkingLevel.LOW;
    case 'HIGH':
      return ThinkingLevel.HIGH;
    case 'MEDIUM':
    default:
      return ThinkingLevel.MEDIUM;
  }
}

function formatGeminiError(err: unknown): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : String(err);
  if (raw.includes('GEMINI_API_KEY is not configured')) {
    return { status: 500, message: raw };
  }
  if (raw.includes('PERMISSION_DENIED') || raw.includes('API_KEY_INVALID') || raw.includes('403') || raw.includes('400')) {
    return {
      status: 400,
      message:
        'Invalid or unauthorized Gemini API key. Please verify your key in the Settings > Secrets panel.',
    };
  }
  if (raw.includes('RESOURCE_EXHAUSTED') || raw.includes('429')) {
    return {
      status: 429,
      message:
        'Rate limit reached on the Gemini API. Please wait a moment before sending another message.',
    };
  }
  return { status: 500, message: raw || 'Unexpected error communicating with Gemini.' };
}

let buildPromise: Promise<void> | null = null;

async function ensureDistBuilt(): Promise<void> {
  const indexHtmlPath = path.join(DIST_DIR, 'index.html');
  if (fs.existsSync(indexHtmlPath)) {
    return;
  }
  if (!buildPromise) {
    buildPromise = execFileAsync('npx', ['vite', 'build'], {
      cwd: __dirname,
      env: process.env,
    })
      .then(() => undefined)
      .finally(() => {
        buildPromise = null;
      });
  }
  await buildPromise;
}

function addDirToZip(zip: JSZip, dirPath: string, baseDir: string, apiOrigin: string): void {
  const entries = fs.readdirSync(dirPath, { withFileTypes: true });
  for (const entry of entries) {
    const fullPath = path.join(dirPath, entry.name);
    const relPath = path.relative(baseDir, fullPath).split(path.sep).join('/');
    if (entry.isDirectory()) {
      addDirToZip(zip, fullPath, baseDir, apiOrigin);
    } else if (relPath === 'index.html') {
      let html = fs.readFileSync(fullPath, 'utf8');
      const configScript = `<script>window.__HEROBOT_API_BASE__=${JSON.stringify(apiOrigin)};</script>`;
      if (html.includes('</head>')) {
        html = html.replace('</head>', `  ${configScript}\n  </head>`);
      } else {
        html = `${configScript}\n${html}`;
      }
      zip.file(relPath, html);
    } else {
      zip.file(relPath, fs.readFileSync(fullPath));
    }
  }
}

async function startServer(): Promise<void> {
  const app = express();

  app.use(express.json({ limit: '2mb' }));

  // Allow cross-origin requests from itch.io HTML5 embeds (*.itch.zone)
  app.use('/api', (req: Request, res: Response, next: NextFunction) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }
    next();
  });

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true, service: 'herobot-web' });
  });

  app.post('/api/chat', async (req: Request, res: Response) => {
    const body = (req.body || {}) as ChatRequestBody;
    const messages = Array.isArray(body.messages) ? body.messages : [];

    if (messages.length === 0) {
      res.status(400).json({ error: 'At least one message is required.' });
      return;
    }

    const lastMessage = messages[messages.length - 1];
    if (!lastMessage || lastMessage.role !== 'user' || !lastMessage.text?.trim()) {
      res.status(400).json({ error: 'The final message must be a non-empty user prompt.' });
      return;
    }

    let closed = false;
    req.on('close', () => {
      closed = true;
    });

    try {
      const ai = getAiClient();
      const history = messages.slice(0, -1).map((m) => ({
        role: m.role === 'model' ? 'model' : 'user',
        parts: [{ text: String(m.text ?? '') }],
      }));

      const chat = ai.chats.create({
        model: 'gemini-4-hydrogen',
        history,
        config: {
          systemInstruction:
            body.systemInstruction?.trim() ||
            'You are Herobot, a helpful, witty, and concise AI companion designed for web play on itch.io.',
          thinkingConfig: {
            thinkingLevel: mapThinkingLevel(body.thinkingLevel),
          },
        },
      });

      res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
      res.setHeader('Cache-Control', 'no-cache, no-transform');
      res.setHeader('Connection', 'keep-alive');
      res.flushHeaders?.();

      const streamResponse = await chat.sendMessageStream({
        message: lastMessage.text,
      });

      for await (const chunk of streamResponse) {
        if (closed) {
          break;
        }
        const text = chunk.text ?? '';
        if (text) {
          res.write(`data: ${JSON.stringify({ type: 'chunk', text })}\n\n`);
        }
      }

      if (!closed) {
        res.write(`data: ${JSON.stringify({ type: 'done' })}\n\n`);
        res.end();
      }
    } catch (err) {
      const formatted = formatGeminiError(err);
      if (!res.headersSent) {
        res.status(formatted.status).json({ error: formatted.message });
      } else if (!closed) {
        res.write(`data: ${JSON.stringify({ type: 'error', message: formatted.message })}\n\n`);
        res.end();
      }
    }
  });

  app.get('/api/export-itch', async (req: Request, res: Response) => {
    try {
      await ensureDistBuilt();
      if (!fs.existsSync(path.join(DIST_DIR, 'index.html'))) {
        res.status(500).json({ error: 'Build output not found.' });
        return;
      }

      const envAppUrl = process.env.APP_URL;
      const protocol = req.headers['x-forwarded-proto'] || req.protocol || 'https';
      const host = req.headers['x-forwarded-host'] || req.get('host') || `localhost:${PORT}`;
      const inferredOrigin = `${protocol}://${host}`;
      const apiOrigin =
        envAppUrl && !envAppUrl.includes('MY_APP_URL')
          ? envAppUrl.replace(/\/$/, '')
          : inferredOrigin.replace(/\/$/, '');

      const zip = new JSZip();
      addDirToZip(zip, DIST_DIR, DIST_DIR, apiOrigin);

      const readme = [
        'HEROBOT WEB — ITCH.IO HTML5 PACKAGE',
        '====================================',
        '',
        'How to publish on itch.io:',
        '1. Go to https://itch.io/game/new',
        '2. Set "Kind of project" to: HTML',
        '3. Upload this .zip file and check "This file will be played in the browser"',
        '4. Recommended Viewport Dimensions: 1280 x 720 (or 960 x 540)',
        '5. Enable "Fullscreen button" and "Mobile friendly"',
        '6. Click "Save & view page" to test your live Herobot Web build.',
        '',
        `Pre-configured Backend Endpoint: ${apiOrigin}`,
        '(You can also update the endpoint inside the app settings if you redeploy.)',
      ].join('\n');

      zip.file('README-itch.txt', readme);

      const buffer = await zip.generateAsync({
        type: 'nodebuffer',
        compression: 'DEFLATE',
        compressionOptions: { level: 6 },
      });

      res.setHeader('Content-Type', 'application/zip');
      res.setHeader('Content-Disposition', 'attachment; filename="herobot-web-itch.zip"');
      res.setHeader('Content-Length', String(buffer.length));
      res.send(buffer);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to package itch.io ZIP.';
      res.status(500).json({ error: msg });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(DIST_DIR));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(DIST_DIR, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Herobot Web server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start Herobot Web server:', err);
  process.exit(1);
});
