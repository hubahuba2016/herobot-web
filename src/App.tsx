/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import { ChatWorkspace } from './components/ChatWorkspace';
import {
  ConfirmActionModal,
  type ConfirmationSpec,
} from './components/ConfirmActionModal';
import { PersonasView } from './components/PersonasView';
import { PublishStudioView } from './components/PublishStudioView';
import { SignedOutLanding } from './components/SignedOutLanding';
import { WorkspaceView } from './components/WorkspaceView';
import { createBotParameters, DEFAULT_PERSONAS } from './data/personas';
import type {
  AppTab,
  BotParameters,
  BotPersona,
  ChatMessage,
  ChatThread,
  PendingWorkspaceAction,
  ViewportPreset,
} from './types/chat';
import { getExportItchUrl, streamChatCompletion } from './utils/api';
import {
  googleSignIn,
  initAuth,
  invalidateAccessToken,
  logout,
  type WorkspaceUser,
} from './utils/googleAuth';
import { playUiTone } from './utils/sound';
import {
  appendToGoogleDoc,
  createCalendarEvent,
  createGoogleDoc,
  deleteCalendarEvent,
  WorkspaceAuthError,
} from './utils/workspaceApi';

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
  const defaultMap = new Map(DEFAULT_PERSONAS.map((p) => [p.id, p]));
  const merged = saved.map((item) => {
    const def = defaultMap.get(item.id);
    if (def) {
      return {
        ...item,
        avatarUrl: def.avatarUrl,
        accentHex: def.accentHex,
        parameters: createBotParameters({
          ...def.parameters,
          ...(item.parameters || {}),
        }),
      };
    }
    return {
      ...item,
      parameters: createBotParameters(item.parameters),
    };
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
  // Google Workspace Auth state
  const [isCheckingAuth, setIsCheckingAuth] = useState(true);
  const [needsAuth, setNeedsAuth] = useState(true);
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<WorkspaceUser | null>(null);
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [authNotice, setAuthNotice] = useState<string | null>(null);
  const [guestMode, setGuestMode] = useState(false);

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

  // Confirmation dialog state for chat-initiated Google Workspace mutations
  const [confirmSpec, setConfirmSpec] = useState<ConfirmationSpec | null>(null);
  const [confirmRunner, setConfirmRunner] = useState<(() => Promise<void>) | null>(null);
  const [isConfirmingAction, setIsConfirmingAction] = useState(false);

  const abortControllerRef = useRef<AbortController | null>(null);

  const activeThread = useMemo(() => {
    return threads.find((t) => t.id === activeThreadId) || threads[0];
  }, [threads, activeThreadId]);

  const activePersona = useMemo(() => {
    return personas.find((p) => p.id === activeThread.personaId) || personas[0];
  }, [personas, activeThread.personaId]);

  useEffect(() => {
    const unsubscribe = initAuth(
      (signedInUser, accessToken) => {
        setUser(signedInUser);
        setToken(accessToken);
        setNeedsAuth(false);
        setIsCheckingAuth(false);
      },
      () => {
        setUser(null);
        setToken(null);
        setNeedsAuth(true);
        setIsCheckingAuth(false);
      }
    );
    return unsubscribe;
  }, []);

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

  const handleLogin = async () => {
    setIsLoggingIn(true);
    setAuthNotice(null);
    try {
      const result = await googleSignIn();
      if (result) {
        setToken(result.accessToken);
        setUser(result.user);
        setNeedsAuth(false);
        setGuestMode(false);
      }
    } catch (err) {
      const msg =
        err instanceof Error && err.message
          ? err.message
          : 'Sign-in was cancelled or blocked. Please allow pop-ups and try again.';
      setAuthNotice(msg);
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleAuthExpired = () => {
    invalidateAccessToken();
    setToken(null);
    setNeedsAuth(true);
    setGuestMode(false);
    setAuthNotice('Your Google session expired. Please sign in again to continue.');
  };

  const handleSignOut = async () => {
    await logout();
    setToken(null);
    setUser(null);
    setNeedsAuth(true);
    setGuestMode(false);
    setAuthNotice(null);
  };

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
      let hasProposedAction = false;

      await streamChatCompletion({
        messages: apiMessages,
        systemInstruction: persona.systemInstruction,
        thinkingLevel: persona.parameters.thinkingLevel,
        parameters: persona.parameters,
        accessToken: token,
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
        onSources: (sources) => {
          setThreads((prev) =>
            prev.map((t) =>
              t.id === targetThreadId
                ? {
                    ...t,
                    messages: t.messages.map((m) =>
                      m.id === modelMsgId ? { ...m, groundingSources: sources } : m
                    ),
                  }
                : t
            )
          );
        },
        onProposedAction: (action) => {
          hasProposedAction = true;
          setThreads((prev) =>
            prev.map((t) =>
              t.id === targetThreadId
                ? {
                    ...t,
                    messages: t.messages.map((m) =>
                      m.id === modelMsgId ? { ...m, proposedAction: action } : m
                    ),
                  }
                : t
            )
          );
        },
      });

      if (!accumulated && !hasProposedAction) {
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
      if (err instanceof WorkspaceAuthError) {
        handleAuthExpired();
        return;
      }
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

  const handleAskHerobotFromWorkspace = (prompt: string) => {
    const fresh = createThread(activePersona.id);
    const userMsg: ChatMessage = {
      id: `msg-${Date.now()}-user`,
      role: 'user',
      text: prompt,
      createdAt: Date.now(),
    };
    fresh.title = buildTitleFromPrompt(prompt);
    fresh.messages = [userMsg];
    setThreads((prev) => [fresh, ...prev]);
    setActiveThreadId(fresh.id);
    setActiveTab('chat');
    void runCompletion(fresh.id, [userMsg], activePersona);
  };

  const updateActionStatus = (
    messageId: string,
    status: 'executed' | 'cancelled',
    resultMessage: string
  ) => {
    setThreads((prev) =>
      prev.map((t) => ({
        ...t,
        messages: t.messages.map((m) =>
          m.id === messageId && m.proposedAction
            ? {
                ...m,
                proposedAction: {
                  ...m.proposedAction,
                  status,
                  resultMessage,
                },
              }
            : m
        ),
      }))
    );
  };

  const handleSaveReplyToDoc = (replyText: string) => {
    if (!token) return;
    const suggestedTitle = `${activeThread.title || 'Herobot Note'} — Draft`;
    setConfirmSpec({
      title: 'Save Reply to New Google Doc?',
      description:
        'A new Google Doc will be created in your Google Drive containing this Herobot response.',
      details: [
        { label: 'Document Title', value: suggestedTitle },
        { label: 'Content Preview', value: replyText.slice(0, 260) },
      ],
      confirmLabel: 'Create Google Doc',
    });
    setConfirmRunner(() => async () => {
      await createGoogleDoc(token, suggestedTitle, replyText);
    });
  };

  const handleReviewProposedAction = (
    messageId: string,
    action: PendingWorkspaceAction
  ) => {
    if (!token) return;

    if (action.kind === 'create_doc') {
      setConfirmSpec({
        title: 'Create New Google Doc?',
        description: 'Confirm creating this document in your Google Drive.',
        details: [
          { label: 'Title', value: action.title },
          { label: 'Content', value: action.content.slice(0, 300) },
        ],
        confirmLabel: 'Create Doc',
      });
      setConfirmRunner(() => async () => {
        const created = await createGoogleDoc(token, action.title, action.content);
        updateActionStatus(
          messageId,
          'executed',
          `Created Google Doc "${created.title}".`
        );
      });
    } else if (action.kind === 'append_doc') {
      setConfirmSpec({
        title: 'Append Text to Google Doc?',
        description: `Confirm appending text to "${action.documentTitle}".`,
        details: [
          { label: 'Document', value: action.documentTitle },
          { label: 'Text to Append', value: action.content.slice(0, 300) },
        ],
        confirmLabel: 'Append Text',
      });
      setConfirmRunner(() => async () => {
        await appendToGoogleDoc(token, action.documentId, action.content);
        updateActionStatus(
          messageId,
          'executed',
          `Appended text to "${action.documentTitle}".`
        );
      });
    } else if (action.kind === 'create_event') {
      setConfirmSpec({
        title: 'Create Google Calendar Event?',
        description: 'Confirm adding this event to your primary Google Calendar.',
        details: [
          { label: 'Event', value: action.summary },
          {
            label: 'Time',
            value: `${new Date(action.startIso).toLocaleString()} – ${new Date(action.endIso).toLocaleString()}`,
          },
          ...(action.location ? [{ label: 'Location', value: action.location }] : []),
        ],
        confirmLabel: 'Create Event',
      });
      setConfirmRunner(() => async () => {
        await createCalendarEvent(token, {
          summary: action.summary,
          description: action.description,
          location: action.location,
          startIso: action.startIso,
          endIso: action.endIso,
        });
        updateActionStatus(
          messageId,
          'executed',
          `Added "${action.summary}" to your calendar.`
        );
      });
    } else if (action.kind === 'delete_event') {
      setConfirmSpec({
        title: 'Delete Google Calendar Event?',
        description: `Permanently delete "${action.summary}" from your primary Google Calendar?`,
        details: [{ label: 'Event', value: action.summary }],
        confirmLabel: 'Delete Event',
        destructive: true,
      });
      setConfirmRunner(() => async () => {
        await deleteCalendarEvent(token, action.eventId);
        updateActionStatus(
          messageId,
          'executed',
          `Deleted "${action.summary}" from your calendar.`
        );
      });
    }
  };

  const executeConfirmedChatAction = async () => {
    if (!confirmRunner) return;
    setIsConfirmingAction(true);
    try {
      await confirmRunner();
      setConfirmSpec(null);
      setConfirmRunner(null);
      playUiTone('receive', soundEnabled);
    } catch (err) {
      setConfirmSpec(null);
      setConfirmRunner(null);
      if (err instanceof WorkspaceAuthError) {
        handleAuthExpired();
      }
    } finally {
      setIsConfirmingAction(false);
    }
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

  const handleUpdatePersonaParameters = (
    personaId: string,
    parameters: BotParameters
  ) => {
    setPersonas((prev) =>
      prev.map((p) => (p.id === personaId ? { ...p, parameters } : p))
    );
  };

  const handleResetPersonaParameters = (personaId: string) => {
    const def = DEFAULT_PERSONAS.find((p) => p.id === personaId);
    handleUpdatePersonaParameters(
      personaId,
      createBotParameters(def?.parameters)
    );
  };

  const handleExportItchBundle = async (customOrigin?: string) => {
    if (isExporting) return;
    setIsExporting(true);
    setExportError(null);
    try {
      const res = await fetch(getExportItchUrl(customOrigin));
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

  if (isCheckingAuth) {
    return (
      <div className="h-screen w-screen bg-[#F5F4F0] dark:bg-[#141517] flex items-center justify-center">
        <div className="text-sm font-medium text-[#62605B] dark:text-[#9D9B95]">
          Checking Google Workspace session...
        </div>
      </div>
    );
  }

  if ((needsAuth || !token) && !guestMode) {
    return (
      <SignedOutLanding
        onSignIn={() => void handleLogin()}
        onContinueGuest={() => {
          setAuthNotice(null);
          setGuestMode(true);
        }}
        isSigningIn={isLoggingIn}
        notice={authNotice}
      />
    );
  }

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
            className="text-[#2563EB] hover:underline font-medium cursor-pointer whitespace-nowrap"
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

          {/* Zone 2: 4 concise single-line text nav links */}
          <nav className="flex items-center gap-4 sm:gap-7 text-sm font-medium overflow-x-auto">
            {(
              [
                { id: 'chat', label: 'Chat' },
                { id: 'workspace', label: 'Workspace' },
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
                      ? 'border-[#2563EB] text-[#18191B] dark:text-white'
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
              onClick={() => void handleExportItchBundle()}
              disabled={isExporting}
              className="px-4 py-2 rounded-lg bg-[#18191B] dark:bg-[#2563EB] hover:bg-[#2563EB] dark:hover:bg-[#1D4ED8] disabled:opacity-60 text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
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
              isStreaming={isStreaming}
              darkMode={darkMode}
              soundEnabled={soundEnabled}
              userEmail={user?.email}
              hasWorkspaceAuth={Boolean(token)}
              onSelectThread={setActiveThreadId}
              onNewThread={handleNewThread}
              onDeleteThread={handleDeleteThread}
              onSwitchPersona={handleSwitchPersona}
              onUpdatePersonaParameters={handleUpdatePersonaParameters}
              onResetPersonaParameters={handleResetPersonaParameters}
              onSendMessage={handleSendMessage}
              onStopStreaming={handleStopStreaming}
              onRetryLast={handleRetryLast}
              onSaveReplyToDoc={handleSaveReplyToDoc}
              onReviewProposedAction={handleReviewProposedAction}
              onDismissProposedAction={(msgId) =>
                updateActionStatus(msgId, 'cancelled', 'Dismissed without changes.')
              }
              onToggleDarkMode={() => setDarkMode((v) => !v)}
              onToggleSound={() => setSoundEnabled((v) => !v)}
              onRequestSignIn={() => {
                setGuestMode(false);
              }}
              onSignOut={() => void handleSignOut()}
              onOpenPublishSettings={() => setActiveTab('publish')}
            />
          )}

          {activeTab === 'workspace' &&
            (token ? (
              <WorkspaceView
                accessToken={token}
                onAuthExpired={handleAuthExpired}
                onAskHerobot={handleAskHerobotFromWorkspace}
              />
            ) : (
              <div className="h-full overflow-y-auto">
                <SignedOutLanding
                  onSignIn={() => void handleLogin()}
                  isSigningIn={isLoggingIn}
                  notice={authNotice}
                />
              </div>
            ))}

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
              onExportBundle={(customOrigin) => void handleExportItchBundle(customOrigin)}
              isExporting={isExporting}
              exportError={exportError}
            />
          )}
        </main>
      </div>

      <ConfirmActionModal
        spec={confirmSpec}
        isExecuting={isConfirmingAction}
        onConfirm={() => void executeConfirmedChatAction()}
        onCancel={() => {
          setConfirmSpec(null);
          setConfirmRunner(null);
        }}
      />
    </div>
  );
}
