/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import { ChatWorkspace } from './components/ChatWorkspace';
import { PersonasView } from './components/PersonasView';
import { PublishStudioView } from './components/PublishStudioView';
import { DEFAULT_PERSONAS } from './data/personas';
import type {
  AppTab,
  BotPersona,
  ChatMessage,
  ChatThread,
  ThinkingDepth,
  ViewportPreset,
} from './types/chat';
import { getExportItchUrl, streamChatCompletion } from './utils/api';
import { playUiTone } from './utils/sound';

const STORAGE_KEYS = {
  THREADS: 'herobot_web_threads_v1',
  ACTIVE_THREAD: 'herobot_web_active_thread_v1',
  PERSONAS: 'herobot_web_personas_v1',
  DARK_MODE: 'herobot_web_dark_mode_v1',
  SOUND: 'herobot_web_sound_v1',
  THINKING: 'herobot_web_thinking_v1',
};

function createThread(personaId = 'atlas'): ChatThread {
  return {
    id: `thread-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    title: 'New conversation',
    personaId,
    messages: [],
    updatedAt: Date.now(),
  };
}

function loadJson<T>(key: string, fallback: T): T {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function saveJson(key: string, value: unknown): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors inside restricted iframes
  }
}

function mergePersonas(saved: BotPersona[] | null): BotPersona[] {
  if (!saved || !Array.isArray(saved) || saved.length === 0) {
    return DEFAULT_PERSONAS;
  }
  // Keep saved edits and custom units, while ensuring built-in units retain fresh bundled avatar URLs
  const defaultMap = new Map(DEFAULT_PERSONAS.map((p) => [p.id, p]));
  const merged = saved.map((item) => {
    const def = defaultMap.get(item.id);
    if (def) {
      return { ...item, avatarUrl: def.avatarUrl };
    }
    return item;
  });
  for (const def of DEFAULT_PERSONAS) {
    if (!merged.some((m) => m.id === def.id)) {
      merged.push(def);
    }
  }
  return merged;
}

function buildTitleFromPrompt(prompt: string): string {
  const clean = prompt.replace(/\s+/g, ' ').trim();
  if (clean.length <= 40) return clean;
  return `${clean.slice(0, 38).trim()}...`;
}

export default function App() {
  const [personas, setPersonas] = useState<BotPersona[]>(() =>
    mergePersonas(loadJson<BotPersona[] | null>(STORAGE_KEYS.PERSONAS, null))
  );

  const [threads, setThreads] = useState<ChatThread[]>(() => {
    const stored = loadJson<ChatThread[] | null>(STORAGE_KEYS.THREADS, null);
    if (stored && Array.isArray(stored) && stored.length > 0) {
      return stored;
    }
    return [createThread('atlas')];
  });

  const [activeThreadId, setActiveThreadId] = useState<string>(() => {
    const savedId = loadJson<string | null>(STORAGE_KEYS.ACTIVE_THREAD, null);
    return savedId || '';
  });

  const [activeTab, setActiveTab] = useState<AppTab>('chat');
  const [thinkingDepth, setThinkingDepth] = useState<ThinkingDepth>(() =>
    loadJson<ThinkingDepth>(STORAGE_KEYS.THINKING, 'MEDIUM')
  );
  const [darkMode, setDarkMode] = useState<boolean>(() =>
    loadJson<boolean>(STORAGE_KEYS.DARK_MODE, false)
  );
  const [soundEnabled, setSoundEnabled] = useState<boolean>(() =>
    loadJson<boolean>(STORAGE_KEYS.SOUND, true)
  );
  const [viewportPreset, setViewportPreset] = useState<ViewportPreset>('responsive');
  const [isStreaming, setIsStreaming] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);

  const abortControllerRef = useRef<AbortController | null>(null);

  const activeThread = useMemo(() => {
    return threads.find((t) => t.id === activeThreadId) || threads[0];
  }, [threads, activeThreadId]);

  const activePersona = useMemo(() => {
    return personas.find((p) => p.id === activeThread.personaId) || personas[0];
  }, [personas, activeThread.personaId]);

  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    saveJson(STORAGE_KEYS.DARK_MODE, darkMode);
  }, [darkMode]);

  useEffect(() => {
    saveJson(STORAGE_KEYS.THREADS, threads);
  }, [threads]);

  useEffect(() => {
    if (activeThread) {
      saveJson(STORAGE_KEYS.ACTIVE_THREAD, activeThread.id);
    }
  }, [activeThread]);

  useEffect(() => {
    saveJson(STORAGE_KEYS.PERSONAS, personas);
  }, [personas]);

  useEffect(() => {
    saveJson(STORAGE_KEYS.SOUND, soundEnabled);
  }, [soundEnabled]);

  useEffect(() => {
    saveJson(STORAGE_KEYS.THINKING, thinkingDepth);
  }, [thinkingDepth]);

  const handleNewThread = (personaId = activePersona.id) => {
    if (isStreaming) {
      abortControllerRef.current?.abort();
      setIsStreaming(false);
    }
    const fresh = createThread(personaId);
    setThreads((prev) => [fresh, ...prev]);
    setActiveThreadId(fresh.id);
    setActiveTab('chat');
    playUiTone('click', soundEnabled);
  };

  const handleDeleteThread = (threadId: string) => {
    setThreads((prev) => {
      const next = prev.filter((t) => t.id !== threadId);
      if (next.length === 0) {
        const fresh = createThread(activePersona.id);
        setActiveThreadId(fresh.id);
        return [fresh];
      }
      if (activeThread.id === threadId) {
        setActiveThreadId(next[0].id);
      }
      return next;
    });
  };

  const handleSwitchPersona = (personaId: string) => {
    if (activeThread.messages.length === 0) {
      setThreads((prev) =>
        prev.map((t) =>
          t.id === activeThread.id ? { ...t, personaId, updatedAt: Date.now() } : t
        )
      );
      playUiTone('click', soundEnabled);
    } else {
      handleNewThread(personaId);
    }
  };

  const runCompletion = async (
    targetThreadId: string,
    historyMessages: ChatMessage[],
    persona: BotPersona
  ) => {
    const modelMsgId = `msg-${Date.now()}-model`;
    const placeholderMsg: ChatMessage = {
      id: modelMsgId,
      role: 'model',
      text: '',
      createdAt: Date.now(),
    };

    setThreads((prev) =>
      prev.map((t) =>
        t.id === targetThreadId
          ? { ...t, messages: [...historyMessages, placeholderMsg], updatedAt: Date.now() }
          : t
      )
    );

    const controller = new AbortController();
    abortControllerRef.current = controller;
    setIsStreaming(true);

    try {
      const apiMessages = historyMessages
        .filter((m) => !m.isError && m.text.trim().length > 0)
        .map((m) => ({ role: m.role, text: m.text }));

      let accumulated = '';
      await streamChatCompletion({
        messages: apiMessages,
        systemInstruction: persona.systemInstruction,
        thinkingLevel: thinkingDepth,
        signal: controller.signal,
        onChunk: (delta) => {
          accumulated += delta;
          setThreads((prev) =>
            prev.map((t) =>
              t.id === targetThreadId
                ? {
                    ...t,
                    messages: t.messages.map((m) =>
                      m.id === modelMsgId ? { ...m, text: accumulated } : m
                    ),
                    updatedAt: Date.now(),
                  }
                : t
            )
          );
        },
      });

      if (!accumulated) {
        setThreads((prev) =>
          prev.map((t) =>
            t.id === targetThreadId
              ? {
                  ...t,
                  messages: t.messages.map((m) =>
                    m.id === modelMsgId
                      ? { ...m, text: 'No response returned. Please try again.', isError: true }
                      : m
                  ),
                }
              : t
          )
        );
      } else {
        playUiTone('receive', soundEnabled);
      }
    } catch (err) {
      if ((err as Error)?.name === 'AbortError') {
        setThreads((prev) =>
          prev.map((t) =>
            t.id === targetThreadId
              ? {
                  ...t,
                  messages: t.messages.filter(
                    (m) => m.id !== modelMsgId || m.text.trim().length > 0
                  ),
                }
              : t
          )
        );
      } else {
        const message =
          err instanceof Error
            ? err.message
            : 'Unable to reach Herobot Web server. Please retry.';
        setThreads((prev) =>
          prev.map((t) =>
            t.id === targetThreadId
              ? {
                  ...t,
                  messages: t.messages.map((m) =>
                    m.id === modelMsgId ? { ...m, text: message, isError: true } : m
                  ),
                }
              : t
          )
        );
      }
    } finally {
      setIsStreaming(false);
      abortControllerRef.current = null;
    }
  };

  const handleSendMessage = (text: string) => {
    if (isStreaming) return;
    const userMsg: ChatMessage = {
      id: `msg-${Date.now()}-user`,
      role: 'user',
      text,
      createdAt: Date.now(),
    };
    const isFirstMessage = activeThread.messages.length === 0;
    const updatedMessages = [...activeThread.messages, userMsg];

    setThreads((prev) =>
      prev.map((t) =>
        t.id === activeThread.id
          ? {
              ...t,
              title: isFirstMessage ? buildTitleFromPrompt(text) : t.title,
              messages: updatedMessages,
              updatedAt: Date.now(),
            }
          : t
      )
    );

    playUiTone('send', soundEnabled);
    void runCompletion(activeThread.id, updatedMessages, activePersona);
  };

  const handleStopStreaming = () => {
    abortControllerRef.current?.abort();
  };

  const handleRetryLast = () => {
    if (isStreaming || activeThread.messages.length === 0) return;
    const msgs = [...activeThread.messages];
    if (msgs[msgs.length - 1]?.role === 'model') {
      msgs.pop();
    }
    if (msgs.length === 0) return;
    void runCompletion(activeThread.id, msgs, activePersona);
  };

  const handleSavePersona = (persona: BotPersona) => {
    setPersonas((prev) => {
      const exists = prev.some((p) => p.id === persona.id);
      if (exists) {
        return prev.map((p) => (p.id === persona.id ? persona : p));
      }
      return [...prev, persona];
    });
  };

  const handleDeletePersona = (personaId: string) => {
    setPersonas((prev) => prev.filter((p) => p.id !== personaId));
  };

  const handleResetPersonas = () => {
    setPersonas(DEFAULT_PERSONAS);
  };

  const handleExportItchBundle = async () => {
    if (isExporting) return;
    setIsExporting(true);
    setExportError(null);
    try {
      const res = await fetch(getExportItchUrl());
      if (!res.ok) {
        let message = `Export failed (${res.status})`;
        try {
          const data = (await res.json()) as { error?: string };
          if (data?.error) message = data.error;
        } catch {
          // ignore
        }
        throw new Error(message);
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'herobot-web-itch.zip';
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      playUiTone('receive', soundEnabled);
    } catch (err) {
      setExportError(
        err instanceof Error ? err.message : 'Unable to build itch.io ZIP package.'
      );
      setActiveTab('publish');
    } finally {
      setIsExporting(false);
    }
  };

  const frameClass =
    viewportPreset === '1280x720'
      ? 'w-full max-w-[1280px] h-[720px] max-h-full mx-auto my-auto rounded-2xl border border-[#DFDCD4] dark:border-[#2E323A] shadow-xl overflow-hidden'
      : viewportPreset === '960x540'
        ? 'w-full max-w-[960px] h-[540px] max-h-full mx-auto my-auto rounded-2xl border border-[#DFDCD4] dark:border-[#2E323A] shadow-xl overflow-hidden'
        : 'w-full h-full';

  return (
    <div className="h-screen w-screen overflow-hidden bg-[#E7E4DC] dark:bg-[#0D0E10] flex flex-col">
      {viewportPreset !== 'responsive' && (
        <div className="px-4 py-1.5 bg-[#18191B] text-white text-xs flex items-center justify-between gap-4 shrink-0">
          <span className="font-mono tabular-nums">
            itch.io Embed Preview · {viewportPreset}
          </span>
          <button
            type="button"
            onClick={() => setViewportPreset('responsive')}
            className="text-[#E84D24] hover:underline font-medium cursor-pointer whitespace-nowrap"
          >
            Exit Frame Preview
          </button>
        </div>
      )}

      <div className={`flex flex-col bg-[#F5F4F0] dark:bg-[#141517] ${frameClass}`}>
        {/* Top Bar Contract: 3 zones separated by gap-8 */}
        <header className="flex items-center justify-between gap-8 px-4 sm:px-6 h-14 border-b border-[#E2E0DA] dark:border-[#2A2D33] bg-white dark:bg-[#191B1F] shrink-0">
          {/* Zone 1: Single text element wordmark */}
          <button
            type="button"
            onClick={() => setActiveTab('chat')}
            className="text-lg font-display font-bold tracking-tight text-[#18191B] dark:text-white whitespace-nowrap shrink-0 cursor-pointer"
          >
            Herobot Web
          </button>

          {/* Zone 2: Clean single-line text nav links */}
          <nav className="flex items-center gap-5 sm:gap-7 text-sm font-medium">
            {(
              [
                { id: 'chat', label: 'Chat' },
                { id: 'personas', label: 'Personas' },
                { id: 'publish', label: 'itch.io Publish' },
              ] as const
            ).map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`py-4 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'border-[#E84D24] text-[#18191B] dark:text-white'
                      : 'border-transparent text-[#62605B] dark:text-[#9D9B95] hover:text-[#18191B] dark:hover:text-white'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: 1 primary action */}
          <div className="hidden sm:flex items-center shrink-0">
            <button
              type="button"
              onClick={handleExportItchBundle}
              disabled={isExporting}
              className="px-4 py-2 rounded-lg bg-[#18191B] dark:bg-[#E84D24] hover:bg-[#E84D24] dark:hover:bg-[#D1411B] disabled:opacity-60 text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {isExporting ? 'Packaging...' : 'Export itch.io ZIP'}
            </button>
          </div>
        </header>

        {/* Active View */}
        <main className="flex-1 min-h-0 overflow-hidden">
          {activeTab === 'chat' && (
            <ChatWorkspace
              personas={personas}
              threads={threads}
              activeThread={activeThread}
              activePersona={activePersona}
              thinkingDepth={thinkingDepth}
              isStreaming={isStreaming}
              darkMode={darkMode}
              soundEnabled={soundEnabled}
              onSelectThread={setActiveThreadId}
              onNewThread={handleNewThread}
              onDeleteThread={handleDeleteThread}
              onSwitchPersona={handleSwitchPersona}
              onChangeThinkingDepth={setThinkingDepth}
              onSendMessage={handleSendMessage}
              onStopStreaming={handleStopStreaming}
              onRetryLast={handleRetryLast}
              onToggleDarkMode={() => setDarkMode((v) => !v)}
              onToggleSound={() => setSoundEnabled((v) => !v)}
            />
          )}

          {activeTab === 'personas' && (
            <PersonasView
              personas={personas}
              activePersonaId={activePersona.id}
              onStartChatWithPersona={(id) => {
                handleNewThread(id);
              }}
              onSavePersona={handleSavePersona}
              onDeletePersona={handleDeletePersona}
              onResetDefaults={handleResetPersonas}
            />
          )}

          {activeTab === 'publish' && (
            <PublishStudioView
              viewportPreset={viewportPreset}
              onChangeViewportPreset={setViewportPreset}
              onExportBundle={handleExportItchBundle}
              isExporting={isExporting}
              exportError={exportError}
            />
          )}
        </main>
      </div>
    </div>
  );
}
