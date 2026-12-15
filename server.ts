import 'dotenv/config';
import express from 'express';
import type { Request, Response, NextFunction } from 'express';
import fs from 'node:fs';
import { createServer as createHttpServer } from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import JSZip from 'jszip';
import {
  GoogleGenAI,
  ThinkingLevel,
  Type,
  type Content,
  type FunctionCall,
  type FunctionDeclaration,
  type GenerateContentConfig,
  type Part,
  type Tool,
} from '@google/genai';

const execFileAsync = promisify(execFile);
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const DIST_DIR = path.resolve(__dirname, 'dist');

interface ChatHistoryItem {
  role: 'user' | 'model';
  text: string;
}

interface BotParametersPayload {
  model?: string;
  thinkingLevel?: string;
  maxOutputTokens?: number;
  seed?: number | null;
  stopSequences?: string[];
  temperature?: number;
  topP?: number;
  topK?: number;
  enableWorkspaceTools?: boolean;
  enableGoogleSearch?: boolean;
  enableUrlContext?: boolean;
  responseLength?: string;
  tone?: string;
  creativityStyle?: string;
  formattingStyle?: string;
  empathyLevel?: number;
  humorLevel?: number;
  technicalDepth?: number;
  proactivity?: number;
  language?: string;
  contextWindowMessages?: number;
  customRules?: string;
  memoryNotes?: string;
}

interface ChatRequestBody {
  messages?: ChatHistoryItem[];
  systemInstruction?: string;
  thinkingLevel?: 'LOW' | 'MEDIUM' | 'HIGH' | 'XHIGH';
  parameters?: BotParametersPayload;
  timeZone?: string;
  currentTimeIso?: string;
}

class GoogleTokenExpiredError extends Error {
  constructor() {
    super('Your Google Workspace session has expired. Please sign in again.');
    this.name = 'GoogleTokenExpiredError';
  }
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

function resolveModelId(requested?: string): 'gemini-4-hydrogen' | 'gemini-3.5-flash-lite' {
  if (requested === 'gemini-3.5-flash-lite') {
    return 'gemini-3.5-flash-lite';
  }
  return 'gemini-4-hydrogen';
}

function mapThinkingLevel(level?: string): ThinkingLevel {
  switch (level) {
    case 'LOW':
      return ThinkingLevel.LOW;
    case 'HIGH':
      return ThinkingLevel.HIGH;
    case 'XHIGH':
      return ThinkingLevel.XHIGH;
    case 'MEDIUM':
    default:
      return ThinkingLevel.MEDIUM;
  }
}

function clampNumber(val: unknown, min: number, max: number, fallback: number): number {
  const num = typeof val === 'number' ? val : Number(val);
  if (!Number.isFinite(num)) return fallback;
  return Math.min(Math.max(num, min), max);
}

function compileSystemInstruction(
  baseInstruction: string,
  params: BotParametersPayload,
  modelId: 'gemini-4-hydrogen' | 'gemini-3.5-flash-lite',
  hasWorkspaceTools: boolean,
  timeContext: string
): string {
  const sections: string[] = [baseInstruction.trim()];

  const directives: string[] = [];

  switch (params.responseLength) {
    case 'concise':
      directives.push('Keep responses crisp and concise (get straight to the answer).');
      break;
    case 'detailed':
      directives.push('Provide thorough explanations with clear structure and helpful context.');
      break;
    case 'exhaustive':
      directives.push(
        'Deliver comprehensive, deep-dive answers covering nuances, edge cases, and examples.'
      );
      break;
    case 'balanced':
    default:
      directives.push('Use a well-paced, balanced response length.');
      break;
  }

  switch (params.tone) {
    case 'direct':
      directives.push('Tone: direct, brisk, and matter-of-fact.');
      break;
    case 'playful':
      directives.push('Tone: upbeat, playful, and energetic while staying helpful.');
      break;
    case 'formal':
      directives.push('Tone: polished, formal, and executive-ready.');
      break;
    case 'literary':
      directives.push('Tone: expressive, evocative, and literary.');
      break;
    case 'analytical':
      directives.push('Tone: analytical, systematic, and objective.');
      break;
    case 'warm':
    default:
      directives.push('Tone: warm, approachable, and encouraging.');
      break;
  }

  switch (params.formattingStyle) {
    case 'plain':
      directives.push('Formatting: write in clean plain prose without heavy Markdown headings.');
      break;
    case 'bulleted':
      directives.push('Formatting: organize key points into scannable bulleted lists.');
      break;
    case 'code-first':
      directives.push(
        'Formatting: prioritize clean, runnable code blocks and concise technical notes.'
      );
      break;
    case 'json':
      directives.push(
        'Formatting: whenever structured output makes sense, present responses as valid JSON.'
      );
      break;
    case 'markdown':
    default:
      directives.push('Formatting: use clean Markdown headings, lists, and code blocks as helpful.');
      break;
  }

  if (modelId === 'gemini-4-hydrogen' && typeof params.temperature === 'number') {
    if (params.temperature <= 0.35 || params.creativityStyle === 'factual') {
      directives.push('Precision mode: stick strictly to deterministic facts and conservative reasoning.');
    } else if (params.temperature >= 1.15 || params.creativityStyle === 'experimental') {
      directives.push(
        'Creative exploration mode: explore unconventional angles, vivid metaphors, and novel ideas.'
      );
    } else if (params.creativityStyle === 'imaginative') {
      directives.push('Imaginative mode: bring fresh creative examples and engaging phrasing.');
    }
  } else if (params.creativityStyle === 'factual') {
    directives.push('Prioritize factual accuracy and avoid speculation.');
  } else if (params.creativityStyle === 'imaginative') {
    directives.push('Prioritize creative synthesis and original ideas.');
  } else if (params.creativityStyle === 'experimental') {
    directives.push('Explore bold, lateral, and unconventional ideas.');
  }

  const empathy = clampNumber(params.empathyLevel, 0, 100, 65);
  const humor = clampNumber(params.humorLevel, 0, 100, 30);
  const tech = clampNumber(params.technicalDepth, 0, 100, 55);
  const proactivity = clampNumber(params.proactivity, 0, 100, 60);

  directives.push(
    `Calibration sliders (0-100): Empathy=${empathy}, Humor=${humor}, Technical Depth=${tech}, Proactivity=${proactivity}.`
  );

  if (proactivity >= 70) {
    directives.push('Proactively suggest useful next steps or ask a focused clarifying follow-up when appropriate.');
  } else if (proactivity <= 25) {
    directives.push('Answer strictly what was asked without unsolicited follow-up questions.');
  }

  const lang = typeof params.language === 'string' ? params.language.trim() : '';
  if (lang && lang.toLowerCase() !== 'auto') {
    directives.push(`Respond in ${lang} unless the user explicitly asks for another language.`);
  }

  sections.push(`Behavior & Style Parameters:\n- ${directives.join('\n- ')}`);

  if (typeof params.memoryNotes === 'string' && params.memoryNotes.trim()) {
    sections.push(`Persistent Bot Memory:\n${params.memoryNotes.trim()}`);
  }

  if (typeof params.customRules === 'string' && params.customRules.trim()) {
    sections.push(`Custom Constraints & Guardrails:\n${params.customRules.trim()}`);
  }

  sections.push(timeContext);

  if (hasWorkspaceTools) {
    sections.push(
      "You have read-only tools to inspect the user's Google Docs and Google Calendar, plus proposal tools (propose_create_google_doc, propose_append_google_doc, propose_create_calendar_event, propose_delete_calendar_event) that queue changes for explicit user confirmation in the UI. Always explain proposed changes clearly."
    );
  }

  return sections.join('\n\n');
}

function formatGeminiError(err: unknown): { status: number; message: string; code?: string } {
  if (err instanceof GoogleTokenExpiredError) {
    return { status: 401, message: err.message, code: 'AUTH_EXPIRED' };
  }
  const raw = err instanceof Error ? err.message : String(err);
  if (raw.includes('GEMINI_API_KEY is not configured')) {
    return { status: 500, message: raw };
  }
  if (
    raw.includes('PERMISSION_DENIED') ||
    raw.includes('API_KEY_INVALID') ||
    raw.includes('API key not valid') ||
    raw.includes('403')
  ) {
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
        'Rate limit or quota reached on the Gemini API. Please wait a moment or try switching this bot to gemini-3.5-flash-lite in Parameters.',
    };
  }
  if (raw.includes('NOT_FOUND') || raw.includes('404')) {
    return {
      status: 400,
      message:
        'The selected Gemini model could not be found. Try switching to gemini-4-hydrogen or gemini-3.5-flash-lite in Bot Parameters.',
    };
  }
  return { status: 500, message: raw || 'Unexpected error communicating with Gemini.' };
}

const workspaceToolDeclarations: FunctionDeclaration[] = [
  {
    name: 'list_google_docs',
    description: 'List or search the user’s Google Docs files by optional title query.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        query: {
          type: Type.STRING,
          description: 'Optional title filter string.',
        },
      },
    },
  },
  {
    name: 'read_google_doc',
    description: 'Read the full text content of a specific Google Doc by its documentId.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        documentId: {
          type: Type.STRING,
          description: 'The Google Docs document ID.',
        },
      },
      required: ['documentId'],
    },
  },
  {
    name: 'list_calendar_events',
    description: 'List upcoming events from the user’s primary Google Calendar.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        daysAhead: {
          type: Type.NUMBER,
          description: 'Number of days ahead to fetch (default 14, max 60).',
        },
      },
    },
  },
  {
    name: 'propose_create_google_doc',
    description:
      'Propose creating a new Google Doc. The user will review and confirm this action in the UI before it executes.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        title: { type: Type.STRING, description: 'Title for the new Google Doc.' },
        content: { type: Type.STRING, description: 'Text body for the new Google Doc.' },
      },
      required: ['title', 'content'],
    },
  },
  {
    name: 'propose_append_google_doc',
    description:
      'Propose appending text to an existing Google Doc. The user will review and confirm this action in the UI before it executes.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        documentId: { type: Type.STRING, description: 'Target Google Doc ID.' },
        documentTitle: { type: Type.STRING, description: 'Target Google Doc title.' },
        content: { type: Type.STRING, description: 'Text to append to the document.' },
      },
      required: ['documentId', 'documentTitle', 'content'],
    },
  },
  {
    name: 'propose_create_calendar_event',
    description:
      'Propose adding an event to the user’s Google Calendar. The user will review and confirm this action in the UI before it executes.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        summary: { type: Type.STRING, description: 'Title of the event.' },
        startIso: {
          type: Type.STRING,
          description: 'Start date-time in ISO 8601 format with timezone offset or Z.',
        },
        endIso: {
          type: Type.STRING,
          description: 'End date-time in ISO 8601 format with timezone offset or Z.',
        },
        description: { type: Type.STRING, description: 'Optional event notes.' },
        location: { type: Type.STRING, description: 'Optional location.' },
      },
      required: ['summary', 'startIso', 'endIso'],
    },
  },
  {
    name: 'propose_delete_calendar_event',
    description:
      'Propose deleting a calendar event by eventId. The user will review and confirm before deletion.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        eventId: { type: Type.STRING, description: 'Google Calendar event ID.' },
        summary: { type: Type.STRING, description: 'Event title for display in confirmation.' },
      },
      required: ['eventId', 'summary'],
    },
  },
];

async function googleGet(url: string, bearerToken: string): Promise<unknown> {
  const resp = await fetch(url, {
    headers: { Authorization: `Bearer ${bearerToken}` },
  });
  if (resp.status === 401) {
    throw new GoogleTokenExpiredError();
  }
  if (!resp.ok) {
    const errText = await resp.text();
    throw new Error(`Google API error (${resp.status}): ${errText}`);
  }
  return resp.json();
}

function extractDocsText(docJson: unknown): string {
  const doc = docJson as {
    body?: {
      content?: Array<{
        paragraph?: { elements?: Array<{ textRun?: { content?: string } }> };
      }>;
    };
  };
  const chunks: string[] = [];
  for (const el of doc.body?.content || []) {
    if (el.paragraph?.elements) {
      for (const p of el.paragraph.elements) {
        if (p.textRun?.content) chunks.push(p.textRun.content);
      }
    }
  }
  return chunks.join('');
}

async function executeReadOnlyTool(
  name: string,
  args: Record<string, unknown>,
  bearerToken: string
): Promise<unknown> {
  if (name === 'list_google_docs') {
    const qParts = ["mimeType='application/vnd.google-apps.document'", 'trashed=false'];
    const query = typeof args.query === 'string' ? args.query.trim() : '';
    if (query) {
      qParts.push(`name contains '${query.replace(/'/g, "\\'")}'`);
    }
    const params = new URLSearchParams({
      q: qParts.join(' and '),
      pageSize: '20',
      orderBy: 'modifiedTime desc',
      fields: 'files(id,name,modifiedTime)',
    });
    const data = (await googleGet(
      `https://www.googleapis.com/drive/v3/files?${params.toString()}`,
      bearerToken
    )) as { files?: unknown[] };
    return { files: data.files || [] };
  }

  if (name === 'read_google_doc') {
    const documentId = String(args.documentId || '').trim();
    if (!documentId) return { error: 'documentId is required.' };
    const doc = (await googleGet(
      `https://docs.googleapis.com/v1/documents/${encodeURIComponent(documentId)}`,
      bearerToken
    )) as { documentId: string; title: string };
    const fullText = extractDocsText(doc);
    return {
      documentId: doc.documentId,
      title: doc.title,
      text: fullText.slice(0, 12000),
      truncated: fullText.length > 12000,
    };
  }

  if (name === 'list_calendar_events') {
    const daysRaw = Number(args.daysAhead ?? 14);
    const days = Number.isFinite(daysRaw) ? Math.min(Math.max(daysRaw, 1), 60) : 14;
    const now = new Date();
    const timeMin = new Date(now.getTime() - 12 * 3600 * 1000).toISOString();
    const timeMax = new Date(now.getTime() + days * 24 * 3600 * 1000).toISOString();
    const params = new URLSearchParams({
      timeMin,
      timeMax,
      singleEvents: 'true',
      orderBy: 'startTime',
      maxResults: '30',
    });
    const data = (await googleGet(
      `https://www.googleapis.com/calendar/v3/calendars/primary/events?${params.toString()}`,
      bearerToken
    )) as {
      items?: Array<{
        id: string;
        summary?: string;
        start?: unknown;
        end?: unknown;
        location?: string;
      }>;
    };
    return {
      events: (data.items || []).map((ev) => ({
        id: ev.id,
        summary: ev.summary || '(Untitled)',
        start: ev.start,
        end: ev.end,
        location: ev.location,
      })),
    };
  }

  return { error: `Unknown tool ${name}` };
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

  app.use('/api', (req: Request, res: Response, next: NextFunction) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
    res.setHeader('Access-Control-Max-Age', '86400');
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
    const rawMessages = Array.isArray(body.messages) ? body.messages : [];

    if (rawMessages.length === 0) {
      res.status(400).json({ error: 'At least one message is required.' });
      return;
    }

    const params: BotParametersPayload = body.parameters || {};
    const contextLimit = clampNumber(params.contextWindowMessages, 2, 50, 24);
    let messages = rawMessages.slice(-contextLimit);
    while (messages.length > 1 && messages[0]?.role !== 'user') {
      messages = messages.slice(1);
    }

    const lastMessage = messages[messages.length - 1];
    if (!lastMessage || lastMessage.role !== 'user' || !lastMessage.text?.trim()) {
      res.status(400).json({ error: 'The final message must be a non-empty user prompt.' });
      return;
    }

    const authHeader = req.headers.authorization || '';
    const bearerToken = authHeader.startsWith('Bearer ')
      ? authHeader.slice(7).trim()
      : '';

    // Track response stream disconnect properly (req emits 'close' once body is read in Node 22)
    let closed = false;
    res.on('close', () => {
      if (!res.writableEnded) {
        closed = true;
      }
    });

    try {
      const ai = getAiClient();
      const modelId = resolveModelId(params.model);
      const enableWorkspaceTools =
        Boolean(bearerToken) && params.enableWorkspaceTools !== false;
      const enableGoogleSearch = Boolean(params.enableGoogleSearch);
      const enableUrlContext = Boolean(params.enableUrlContext);

      const baseInstruction =
        body.systemInstruction?.trim() ||
        'You are Herobot, a helpful, witty, and concise AI companion designed for web play on itch.io.';

      const timeContext = `Current user local time: ${body.currentTimeIso || new Date().toISOString()} (${body.timeZone || 'UTC'}).`;
      const compiledSystemInstruction = compileSystemInstruction(
        baseInstruction,
        params,
        modelId,
        enableWorkspaceTools,
        timeContext
      );

      const tools: Tool[] = [];
      let hasBuiltInTool = false;
      let hasFunctionDeclarations = false;

      if (enableGoogleSearch) {
        tools.push({ googleSearch: {} });
        hasBuiltInTool = true;
      }
      if (enableUrlContext) {
        tools.push({ urlContext: {} });
        hasBuiltInTool = true;
      }
      if (enableWorkspaceTools) {
        tools.push({ functionDeclarations: workspaceToolDeclarations });
        hasFunctionDeclarations = true;
      }

      const config: GenerateContentConfig = {
        systemInstruction: compiledSystemInstruction,
      };

      if (modelId === 'gemini-4-hydrogen') {
        config.thinkingConfig = {
          thinkingLevel: mapThinkingLevel(params.thinkingLevel || body.thinkingLevel),
        };
      } else {
        // gemini-3.5-flash-lite supports native sampling controls
        if (typeof params.temperature === 'number') {
          config.temperature = clampNumber(params.temperature, 0, 2, 0.7);
        }
        if (typeof params.topP === 'number') {
          config.topP = clampNumber(params.topP, 0.05, 1, 0.95);
        }
        if (typeof params.topK === 'number') {
          config.topK = Math.round(clampNumber(params.topK, 1, 64, 40));
        }
      }

      if (typeof params.maxOutputTokens === 'number' && params.maxOutputTokens > 0) {
        config.maxOutputTokens = Math.round(clampNumber(params.maxOutputTokens, 128, 8192, 2048));
      }

      if (typeof params.seed === 'number' && Number.isFinite(params.seed)) {
        config.seed = Math.round(params.seed);
      }

      if (Array.isArray(params.stopSequences)) {
        const cleanStops = params.stopSequences
          .map((s) => String(s).trim())
          .filter((s) => s.length > 0)
          .slice(0, 5);
        if (cleanStops.length > 0) {
          config.stopSequences = cleanStops;
        }
      }

      if (tools.length > 0) {
        config.tools = tools;
        if (hasBuiltInTool && hasFunctionDeclarations) {
          config.toolConfig = { includeServerSideToolInvocations: true };
        }
      }

      res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
      res.setHeader('Cache-Control', 'no-cache, no-transform');
      res.setHeader('Connection', 'keep-alive');
      res.flushHeaders?.();

      const contents: Content[] = messages.map((m) => ({
        role: m.role === 'model' ? 'model' : 'user',
        parts: [{ text: String(m.text ?? '') }],
      }));

      let proposedAction: Record<string, unknown> | null = null;
      const collectedSources = new Map<string, { title: string; uri: string }>();

      for (let step = 0; step < 5; step++) {
        if (closed) break;

        const keepaliveTimer = setInterval(() => {
          if (!closed && !res.writableEnded) {
            res.write(': keepalive\n\n');
          }
        }, 2000);

        const stepParts: Part[] = [];
        const stepCalls: FunctionCall[] = [];

        try {
          const streamResponse = await ai.models.generateContentStream({
            model: modelId,
            contents,
            config,
          });

          for await (const chunk of streamResponse) {
            if (closed) break;

            const textDelta = chunk.text ?? '';
            if (textDelta) {
              res.write(`data: ${JSON.stringify({ type: 'chunk', text: textDelta })}\n\n`);
            }

            const candidate = chunk.candidates?.[0];
            const chunkParts = candidate?.content?.parts;
            if (Array.isArray(chunkParts)) {
              for (const part of chunkParts) {
                stepParts.push(part);
              }
            }

            if (Array.isArray(chunk.functionCalls) && chunk.functionCalls.length > 0) {
              for (const fc of chunk.functionCalls) {
                stepCalls.push(fc);
              }
            }

            const groundingChunks = candidate?.groundingMetadata?.groundingChunks;
            if (Array.isArray(groundingChunks)) {
              for (const gc of groundingChunks) {
                const web = (gc as { web?: { uri?: string; title?: string } }).web;
                if (web?.uri) {
                  collectedSources.set(web.uri, {
                    title: web.title || web.uri,
                    uri: web.uri,
                  });
                }
              }
            }
          }
        } finally {
          clearInterval(keepaliveTimer);
        }

        if (closed || stepCalls.length === 0) {
          break;
        }

        if (stepParts.length > 0) {
          contents.push({
            role: 'model',
            parts: stepParts,
          });
        }

        const responseParts: Part[] = [];

        for (const call of stepCalls) {
          const fnName = call.name || '';
          const fnArgs = (call.args || {}) as Record<string, unknown>;

          if (fnName === 'propose_create_google_doc') {
            proposedAction = {
              id: `act-${Date.now()}`,
              kind: 'create_doc',
              title: String(fnArgs.title || 'Untitled Doc'),
              content: String(fnArgs.content || ''),
              status: 'pending',
            };
            responseParts.push({
              functionResponse: {
                id: call.id,
                name: fnName,
                response: {
                  queuedForConfirmation: true,
                  message: 'User confirmation prompt prepared in UI.',
                },
              },
            });
          } else if (fnName === 'propose_append_google_doc') {
            proposedAction = {
              id: `act-${Date.now()}`,
              kind: 'append_doc',
              documentId: String(fnArgs.documentId || ''),
              documentTitle: String(fnArgs.documentTitle || 'Google Doc'),
              content: String(fnArgs.content || ''),
              status: 'pending',
            };
            responseParts.push({
              functionResponse: {
                id: call.id,
                name: fnName,
                response: {
                  queuedForConfirmation: true,
                  message: 'User confirmation prompt prepared in UI.',
                },
              },
            });
          } else if (fnName === 'propose_create_calendar_event') {
            proposedAction = {
              id: `act-${Date.now()}`,
              kind: 'create_event',
              summary: String(fnArgs.summary || 'New Event'),
              startIso: String(fnArgs.startIso || new Date().toISOString()),
              endIso: String(fnArgs.endIso || new Date(Date.now() + 3600000).toISOString()),
              description: fnArgs.description ? String(fnArgs.description) : undefined,
              location: fnArgs.location ? String(fnArgs.location) : undefined,
              status: 'pending',
            };
            responseParts.push({
              functionResponse: {
                id: call.id,
                name: fnName,
                response: {
                  queuedForConfirmation: true,
                  message: 'User confirmation prompt prepared in UI.',
                },
              },
            });
          } else if (fnName === 'propose_delete_calendar_event') {
            proposedAction = {
              id: `act-${Date.now()}`,
              kind: 'delete_event',
              eventId: String(fnArgs.eventId || ''),
              summary: String(fnArgs.summary || 'Calendar Event'),
              status: 'pending',
            };
            responseParts.push({
              functionResponse: {
                id: call.id,
                name: fnName,
                response: {
                  queuedForConfirmation: true,
                  message: 'User confirmation prompt prepared in UI.',
                },
              },
            });
          } else {
            const toolResult = await executeReadOnlyTool(fnName, fnArgs, bearerToken);
            responseParts.push({
              functionResponse: {
                id: call.id,
                name: fnName,
                response: { result: toolResult },
              },
            });
          }
        }

        contents.push({
          role: 'user',
          parts: responseParts,
        });
      }

      if (!closed && collectedSources.size > 0) {
        res.write(
          `data: ${JSON.stringify({
            type: 'sources',
            sources: Array.from(collectedSources.values()),
          })}\n\n`
        );
      }

      if (!closed && proposedAction) {
        res.write(
          `data: ${JSON.stringify({ type: 'proposed_action', action: proposedAction })}\n\n`
        );
      }

      if (!closed) {
        res.write(`data: ${JSON.stringify({ type: 'done' })}\n\n`);
        res.end();
      }
    } catch (err) {
      const formatted = formatGeminiError(err);
      if (!res.headersSent) {
        res.status(formatted.status).json({ error: formatted.message, code: formatted.code });
      } else if (!closed) {
        res.write(
          `data: ${JSON.stringify({ type: 'error', message: formatted.message, code: formatted.code })}\n\n`
        );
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

      const requestedBase = typeof req.query.apiBase === 'string' ? req.query.apiBase.trim() : '';
      let validatedCustomBase = '';
      if (requestedBase) {
        try {
          const parsed = new URL(requestedBase);
          if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
            validatedCustomBase = parsed.origin;
          }
        } catch {
          res.status(400).json({ error: 'Invalid apiBase URL. Must start with https:// or http://' });
          return;
        }
      }

      const envAppUrl = process.env.APP_URL;
      const protocol = req.headers['x-forwarded-proto'] || req.protocol || 'https';
      const host = req.headers['x-forwarded-host'] || req.get('host') || `localhost:${PORT}`;
      const inferredOrigin = `${protocol}://${host}`;
      const apiOrigin =
        validatedCustomBase ||
        (envAppUrl && !envAppUrl.includes('MY_APP_URL')
          ? envAppUrl.replace(/\/$/, '')
          : inferredOrigin.replace(/\/$/, ''));

      const zip = new JSZip();
      addDirToZip(zip, DIST_DIR, DIST_DIR, apiOrigin);

      const isPreviewOrigin = /^https?:\/\/ais-(dev|pre)-/i.test(apiOrigin);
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
        ...(isPreviewOrigin
          ? [
              '',
              'NOTE: This ZIP points to an AI Studio preview URL (ais-dev / ais-pre).',
              'AI Studio preview URLs redirect external cross-origin requests to a Google cookie check,',
              'which causes CORS failures on itch.io. For public itch.io chat, deploy Herobot Web to a',
              'public Cloud Run / Node server and re-export the ZIP from that public URL (or set it',
              'under itch.io Publish > Custom Backend Origin before exporting).',
            ]
          : []),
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

  const httpServer = createHttpServer(app);

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: {
          server: httpServer,
        },
        watch: process.env.DISABLE_HMR === 'true' ? null : {},
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(DIST_DIR));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(DIST_DIR, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Herobot Web server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start Herobot Web server:', err);
  process.exit(1);
});
