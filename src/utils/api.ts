import type { ThinkingDepth } from '../types/chat';

declare global {
  interface Window {
    __HEROBOT_API_BASE__?: string;
  }
}

const API_BASE_STORAGE_KEY = 'herobot_web_api_base';

export function getApiBaseUrl(): string {
  if (typeof window !== 'undefined') {
    const saved = window.localStorage.getItem(API_BASE_STORAGE_KEY);
    if (saved && saved.trim()) {
      return saved.trim().replace(/\/$/, '');
    }
    if (window.__HEROBOT_API_BASE__ && window.__HEROBOT_API_BASE__.trim()) {
      return window.__HEROBOT_API_BASE__.trim().replace(/\/$/, '');
    }
  }
  return '';
}

export function setCustomApiBaseUrl(url: string): void {
  if (typeof window === 'undefined') {
    return;
  }
  const trimmed = url.trim().replace(/\/$/, '');
  if (!trimmed) {
    window.localStorage.removeItem(API_BASE_STORAGE_KEY);
  } else {
    window.localStorage.setItem(API_BASE_STORAGE_KEY, trimmed);
  }
}

export interface StreamChatParams {
  messages: Array<{ role: 'user' | 'model'; text: string }>;
  systemInstruction: string;
  thinkingLevel: ThinkingDepth;
  signal?: AbortSignal;
  onChunk: (delta: string) => void;
}

export async function streamChatCompletion({
  messages,
  systemInstruction,
  thinkingLevel,
  signal,
  onChunk,
}: StreamChatParams): Promise<void> {
  const baseUrl = getApiBaseUrl();
  const endpoint = `${baseUrl}/api/chat`;

  const response = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      messages,
      systemInstruction,
      thinkingLevel,
    }),
    signal,
  });

  if (!response.ok) {
    let errorMessage = `Request failed (${response.status})`;
    try {
      const json = (await response.json()) as { error?: string };
      if (json?.error) {
        errorMessage = json.error;
      }
    } catch {
      // ignore non-JSON error
    }
    throw new Error(errorMessage);
  }

  if (!response.body) {
    throw new Error('Streaming response body is unavailable.');
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';

  while (true) {
    const { done, value } = await reader.read();
    if (done) {
      break;
    }
    buffer += decoder.decode(value, { stream: true });

    let newlineIndex = buffer.indexOf('\n');
    while (newlineIndex !== -1) {
      const line = buffer.slice(0, newlineIndex).trim();
      buffer = buffer.slice(newlineIndex + 1);

      if (line.startsWith('data:')) {
        const payload = line.slice(5).trim();
        if (payload) {
          let parsed: { type?: string; text?: string; message?: string } | null = null;
          try {
            parsed = JSON.parse(payload);
          } catch {
            parsed = null;
          }
          if (parsed?.type === 'chunk' && parsed.text) {
            onChunk(parsed.text);
          } else if (parsed?.type === 'error') {
            throw new Error(parsed.message || 'Model streaming error.');
          }
        }
      }

      newlineIndex = buffer.indexOf('\n');
    }
  }
}

export function getExportItchUrl(): string {
  const baseUrl = getApiBaseUrl();
  return `${baseUrl}/api/export-itch`;
}
