import { useEffect, useRef, useState } from 'react';
import {
  ArrowUp,
  Calendar,
  Check,
  Copy,
  ExternalLink,
  FilePlus2,
  FileText,
  LogOut,
  Menu,
  MessageSquare,
  Moon,
  Plus,
  RotateCcw,
  SlidersHorizontal,
  Square,
  Sun,
  Trash2,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type {
  BotParameters,
  BotPersona,
  ChatThread,
  PendingWorkspaceAction,
  ThinkingDepth,
} from '../types/chat';
import { BotAvatar } from './BotAvatar';
import { BotParametersPanel } from './BotParametersPanel';
import { MarkdownMessage } from './MarkdownMessage';

interface ChatWorkspaceProps {
  personas: BotPersona[];
  threads: ChatThread[];
  activeThread: ChatThread;
  activePersona: BotPersona;
  isStreaming: boolean;
  darkMode: boolean;
  soundEnabled: boolean;
  userEmail?: string | null;
  hasWorkspaceAuth: boolean;
  onSelectThread: (threadId: string) => void;
  onNewThread: (personaId?: string) => void;
  onDeleteThread: (threadId: string) => void;
  onSwitchPersona: (personaId: string) => void;
  onUpdatePersonaParameters: (personaId: string, params: BotParameters) => void;
  onResetPersonaParameters: (personaId: string) => void;
  onSendMessage: (text: string) => void;
  onStopStreaming: () => void;
  onRetryLast: () => void;
  onSaveReplyToDoc: (text: string) => void;
  onReviewProposedAction: (messageId: string, action: PendingWorkspaceAction) => void;
  onDismissProposedAction: (messageId: string) => void;
  onToggleDarkMode: () => void;
  onToggleSound: () => void;
  onRequestSignIn: () => void;
  onSignOut: () => void;
  onOpenPublishSettings: () => void;
}

function formatTime(ts: number): string {
  try {
    return new Date(ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  } catch {
    return '';
  }
}

export function ChatWorkspace({
  personas,
  threads,
  activeThread,
  activePersona,
  isStreaming,
  darkMode,
  soundEnabled,
  userEmail,
  hasWorkspaceAuth,
  onSelectThread,
  onNewThread,
  onDeleteThread,
  onSwitchPersona,
  onUpdatePersonaParameters,
  onResetPersonaParameters,
  onSendMessage,
  onStopStreaming,
  onRetryLast,
  onSaveReplyToDoc,
  onReviewProposedAction,
  onDismissProposedAction,
  onToggleDarkMode,
  onToggleSound,
  onRequestSignIn,
  onSignOut,
  onOpenPublishSettings,
}: ChatWorkspaceProps) {
  const [inputValue, setInputValue] = useState('');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [paramsDrawerOpen, setParamsDrawerOpen] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  const thinkingDepth = activePersona.parameters.thinkingLevel;

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [activeThread.messages.length, isStreaming]);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 180)}px`;
  }, [inputValue]);

  const handleSubmit = () => {
    const trimmed = inputValue.trim();
    if (!trimmed || isStreaming) {
      return;
    }
    setInputValue('');
    onSendMessage(trimmed);
  };

  const handleCopyMessage = (id: string, text: string) => {
    navigator.clipboard?.writeText(text).catch(() => undefined);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1600);
  };

  const sidebarContent = (
    <div className="flex flex-col h-full bg-[#EFECE5] dark:bg-[#191B1F] border-r border-[#E2E0DA] dark:border-[#2A2D33]">
      <div className="p-4 border-b border-[#E2E0DA] dark:border-[#2A2D33]">
        <button
          type="button"
          onClick={() => {
            onNewThread(activePersona.id);
            setSidebarOpen(false);
          }}
          className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2563EB]"
        >
          <Plus className="w-4 h-4 shrink-0" />
          <span>New Chat</span>
        </button>
      </div>

      {/* Persona quick switcher */}
      <div className="px-4 py-3 border-b border-[#E2E0DA] dark:border-[#2A2D33]">
        <div className="text-xs font-medium text-[#62605B] dark:text-[#9D9B95] mb-2">
          Active Unit
        </div>
        <div className="grid grid-cols-2 gap-1.5">
          {personas.slice(0, 4).map((p) => {
            const isSelected = p.id === activePersona.id;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => {
                  onSwitchPersona(p.id);
                  setSidebarOpen(false);
                }}
                className={`flex items-center gap-2 px-2.5 py-2 rounded-lg text-left text-xs font-medium transition-colors cursor-pointer border ${
                  isSelected
                    ? 'bg-white dark:bg-[#23262C] border-[#D4D1C8] dark:border-[#3A3E47] text-[#18191B] dark:text-white'
                    : 'border-transparent text-[#52504B] dark:text-[#A9A69F] hover:bg-[#E7E4DC] dark:hover:bg-[#212328]'
                }`}
              >
                <BotAvatar persona={p} size="sm" />
                <span className="truncate">{p.name}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Conversation History */}
      <div className="flex-1 overflow-y-auto px-3 py-3 space-y-1">
        <div className="px-2 pb-1.5 text-xs font-medium text-[#62605B] dark:text-[#9D9B95]">
          Conversations
        </div>
        {threads.map((thread) => {
          const isActive = thread.id === activeThread.id;
          const unit = personas.find((p) => p.id === thread.personaId) || activePersona;
          return (
            <div
              key={thread.id}
              className={`group flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg transition-colors ${
                isActive
                  ? 'bg-white dark:bg-[#23262C] border border-[#DFDCD4] dark:border-[#353941]'
                  : 'hover:bg-[#E7E4DC] dark:hover:bg-[#212328] border border-transparent'
              }`}
            >
              <button
                type="button"
                onClick={() => {
                  onSelectThread(thread.id);
                  setSidebarOpen(false);
                }}
                className="flex-1 min-w-0 flex items-center gap-2.5 text-left cursor-pointer"
              >
                <MessageSquare className="w-3.5 h-3.5 shrink-0 text-[#7A7770] dark:text-[#8E8C86]" />
                <div className="min-w-0 flex-1">
                  <div className="text-[13px] font-medium text-[#18191B] dark:text-[#F1F0EC] truncate">
                    {thread.title}
                  </div>
                  <div className="text-[11px] text-[#737069] dark:text-[#8E8C86] tabular-nums truncate">
                    {unit.name} · {formatTime(thread.updatedAt)}
                  </div>
                </div>
              </button>
              {threads.length > 1 && (
                <button
                  type="button"
                  onClick={() => onDeleteThread(thread.id)}
                  aria-label={`Delete ${thread.title}`}
                  className="opacity-60 hover:opacity-100 p-1 rounded text-[#62605B] dark:text-[#9D9B95] hover:text-[#B91C1C] dark:hover:text-[#F87171] transition-opacity cursor-pointer shrink-0"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          );
        })}
      </div>

      {/* Preferences & Account Footer */}
      <div className="p-3 border-t border-[#E2E0DA] dark:border-[#2A2D33] space-y-2">
        {hasWorkspaceAuth && userEmail ? (
          <div className="flex items-center justify-between gap-2 px-2 py-1 text-[11px] text-[#62605B] dark:text-[#9D9B95]">
            <span className="truncate">{userEmail}</span>
            <button
              type="button"
              onClick={onSignOut}
              className="inline-flex items-center gap-1 font-medium text-[#18191B] dark:text-white hover:text-[#2563EB] cursor-pointer shrink-0"
              aria-label="Sign out"
            >
              <LogOut className="w-3 h-3" />
              <span>Sign out</span>
            </button>
          </div>
        ) : (
          <div className="flex items-center justify-between gap-2 px-2 py-1 text-[11px] text-[#62605B] dark:text-[#9D9B95]">
            <span className="truncate">Chat-only mode</span>
            <button
              type="button"
              onClick={onRequestSignIn}
              className="font-medium text-[#2563EB] dark:text-[#60A5FA] hover:underline cursor-pointer shrink-0"
            >
              Connect Google
            </button>
          </div>
        )}
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={onToggleDarkMode}
            className="flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium text-[#4A4843] dark:text-[#C5C3BC] hover:bg-[#E4E1D9] dark:hover:bg-[#23262C] transition-colors cursor-pointer whitespace-nowrap"
            aria-label={darkMode ? 'Switch to light mode' : 'Switch to dark mode'}
          >
            {darkMode ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
            <span>{darkMode ? 'Light' : 'Dark'}</span>
          </button>
          <button
            type="button"
            onClick={onToggleSound}
            className="flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium text-[#4A4843] dark:text-[#C5C3BC] hover:bg-[#E4E1D9] dark:hover:bg-[#23262C] transition-colors cursor-pointer whitespace-nowrap"
            aria-label={soundEnabled ? 'Mute UI sounds' : 'Enable UI sounds'}
          >
            {soundEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
            <span>{soundEnabled ? 'Sound On' : 'Muted'}</span>
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex h-full min-h-0 relative overflow-hidden">
      {/* Desktop Sidebar */}
      <aside className="hidden md:block w-[264px] shrink-0 h-full">
        {sidebarContent}
      </aside>

      {/* Mobile Sidebar Drawer */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-40 md:hidden flex">
          <div
            className="fixed inset-0 bg-black/40"
            onClick={() => setSidebarOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-50 w-[272px] max-w-[85vw] h-full shadow-xl">
            <button
              type="button"
              onClick={() => setSidebarOpen(false)}
              aria-label="Close sidebar"
              className="absolute top-3 right-3 p-1.5 rounded-lg bg-white/80 dark:bg-[#23262C] text-[#18191B] dark:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Chat Pane */}
      <section className="flex-1 flex flex-col min-w-0 h-full bg-[#F5F4F0] dark:bg-[#141517]">
        {/* Sub-header toolbar */}
        <div className="flex items-center justify-between gap-3 px-4 sm:px-6 py-3 border-b border-[#E2E0DA] dark:border-[#2A2D33] bg-[#F5F4F0] dark:bg-[#141517] shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="md:hidden p-2 -ml-1 rounded-lg border border-[#E2E0DA] dark:border-[#2A2D33] bg-white dark:bg-[#1C1E22] text-[#18191B] dark:text-white cursor-pointer shrink-0"
              aria-label="Open conversations"
            >
              <Menu className="w-4 h-4" />
            </button>
            <BotAvatar persona={activePersona} size="sm" />
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-sm font-semibold text-[#18191B] dark:text-white truncate">
                <span>{activePersona.name}</span>
                <span className="text-[#8E8B84] font-normal" aria-hidden="true">
                  ·
                </span>
                <span className="text-xs font-normal text-[#62605B] dark:text-[#9D9B95] truncate">
                  {activePersona.parameters.model} · {activePersona.parameters.tone}
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {/* Reasoning Depth Segmented Control */}
            <div
              className="hidden sm:flex items-center gap-1 p-1 rounded-lg bg-[#EAE8E1] dark:bg-[#1C1E22] border border-[#E2E0DA] dark:border-[#2A2D33] shrink-0"
              role="group"
              aria-label="Response depth"
            >
              {(
                [
                  { id: 'LOW', label: 'Fast' },
                  { id: 'MEDIUM', label: 'Balanced' },
                  { id: 'HIGH', label: 'Deep' },
                  { id: 'XHIGH', label: 'Max' },
                ] as Array<{ id: ThinkingDepth; label: string }>
              ).map((opt) => {
                const active = thinkingDepth === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() =>
                      onUpdatePersonaParameters(activePersona.id, {
                        ...activePersona.parameters,
                        thinkingLevel: opt.id,
                      })
                    }
                    className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      active
                        ? 'bg-white dark:bg-[#2A2D33] text-[#18191B] dark:text-white shadow-xs'
                        : 'text-[#62605B] dark:text-[#9D9B95] hover:text-[#18191B] dark:hover:text-white'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => setParamsDrawerOpen((v) => !v)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                paramsDrawerOpen
                  ? 'bg-[#2563EB] border-[#2563EB] text-white'
                  : 'bg-white dark:bg-[#1C1E22] border-[#E2E0DA] dark:border-[#2A2D33] text-[#18191B] dark:text-[#F1F0EC] hover:border-[#2563EB]'
              }`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>Parameters</span>
            </button>
          </div>
        </div>

        {/* Messages Scroll Viewport */}
        <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-6">
          <div className="max-w-3xl mx-auto">
            {activeThread.messages.length === 0 ? (
              <div className="py-6 sm:py-10">
                <div className="flex flex-col sm:flex-row sm:items-center gap-5 pb-6 border-b border-[#E2E0DA] dark:border-[#2A2D33]">
                  <BotAvatar persona={activePersona} size="lg" />
                  <div className="space-y-1.5">
                    <div className="text-xs font-medium text-[#62605B] dark:text-[#9D9B95] tabular-nums">
                      {activePersona.role} · {activePersona.parameters.model} · Temp{' '}
                      {activePersona.parameters.temperature}
                    </div>
                    <h1 className="text-2xl sm:text-3xl font-display font-semibold text-[#18191B] dark:text-white tracking-tight text-balance">
                      Hello, I am {activePersona.name}.
                    </h1>
                    <p className="text-[15px] text-[#52504B] dark:text-[#B9B6AE] leading-relaxed max-w-xl">
                      {activePersona.greeting}
                    </p>
                  </div>
                </div>

                <div className="pt-6">
                  <div className="text-xs font-medium text-[#62605B] dark:text-[#9D9B95] mb-3">
                    Try a starter prompt
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {activePersona.starterPrompts.map((prompt, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => onSendMessage(prompt)}
                        className="p-4 text-left rounded-xl bg-white dark:bg-[#1C1E22] border border-[#E2E0DA] dark:border-[#2A2D33] hover:border-[#C5C1B7] dark:hover:border-[#3F444E] transition-colors cursor-pointer group"
                      >
                        <div className="text-sm font-medium text-[#18191B] dark:text-[#F1F0EC] leading-snug group-hover:text-[#2563EB] transition-colors">
                          {prompt}
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              <div className="space-y-6">
                {activeThread.messages.map((msg, idx) => {
                  const isUser = msg.role === 'user';
                  const isLastModel = !isUser && idx === activeThread.messages.length - 1;

                  if (isUser) {
                    return (
                      <div key={msg.id} className="flex justify-end">
                        <div className="max-w-[85%] sm:max-w-[78%] px-4 py-3 rounded-2xl bg-[#18191B] dark:bg-[#272A30] text-white text-[15px] leading-relaxed">
                          <div className="whitespace-pre-wrap break-words">{msg.text}</div>
                          <div className="mt-1.5 text-[11px] text-white/60 tabular-nums text-right">
                            You · {formatTime(msg.createdAt)}
                          </div>
                        </div>
                      </div>
                    );
                  }

                  return (
                    <div
                      key={msg.id}
                      className="flex items-start gap-3.5 pb-5 border-b border-[#E7E4DC] dark:border-[#23262C] last:border-b-0"
                    >
                      <BotAvatar persona={activePersona} size="sm" />
                      <div className="flex-1 min-w-0">
                        <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
                          <div className="text-xs font-medium text-[#62605B] dark:text-[#9D9B95] tabular-nums">
                            {activePersona.name} · {formatTime(msg.createdAt)}
                          </div>
                          {!msg.isError && msg.text && (
                            <div className="flex items-center gap-3">
                              {hasWorkspaceAuth && (
                                <button
                                  type="button"
                                  onClick={() => onSaveReplyToDoc(msg.text)}
                                  className="inline-flex items-center gap-1 text-xs text-[#62605B] dark:text-[#9D9B95] hover:text-[#18191B] dark:hover:text-white transition-colors cursor-pointer"
                                >
                                  <FilePlus2 className="w-3.5 h-3.5" />
                                  <span>Save to Doc</span>
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => handleCopyMessage(msg.id, msg.text)}
                                className="inline-flex items-center gap-1 text-xs text-[#62605B] dark:text-[#9D9B95] hover:text-[#18191B] dark:hover:text-white transition-colors cursor-pointer"
                              >
                                {copiedId === msg.id ? (
                                  <Check className="w-3.5 h-3.5 text-[#15803D]" />
                                ) : (
                                  <Copy className="w-3.5 h-3.5" />
                                )}
                                <span>{copiedId === msg.id ? 'Copied' : 'Copy'}</span>
                              </button>
                              {isLastModel && !isStreaming && (
                                <button
                                  type="button"
                                  onClick={onRetryLast}
                                  className="inline-flex items-center gap-1 text-xs text-[#62605B] dark:text-[#9D9B95] hover:text-[#18191B] dark:hover:text-white transition-colors cursor-pointer"
                                >
                                  <RotateCcw className="w-3.5 h-3.5" />
                                  <span>Regenerate</span>
                                </button>
                              )}
                            </div>
                          )}
                        </div>

                        {msg.isError ? (
                          <div className="p-3.5 rounded-xl border border-[#FCA5A5] dark:border-[#7F1D1D] bg-[#FEF2F2] dark:bg-[#2A1517] text-sm text-[#991B1B] dark:text-[#FCA5A5] space-y-2.5">
                            <div>{msg.text}</div>
                            <div className="flex flex-wrap items-center gap-2">
                              <button
                                type="button"
                                onClick={onRetryLast}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#B91C1C] hover:bg-[#991B1B] text-white text-xs font-semibold transition-colors cursor-pointer"
                              >
                                <RotateCcw className="w-3.5 h-3.5" />
                                <span>Retry</span>
                              </button>
                              {(msg.text.includes('CORS') ||
                                msg.text.includes('Custom Backend Origin')) && (
                                <button
                                  type="button"
                                  onClick={onOpenPublishSettings}
                                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#FCA5A5] dark:border-[#7F1D1D] bg-white dark:bg-[#1C1E22] hover:bg-[#FEE2E2] dark:hover:bg-[#3A1C1F] text-[#991B1B] dark:text-[#FCA5A5] text-xs font-semibold transition-colors cursor-pointer"
                                >
                                  <span>Backend Settings</span>
                                </button>
                              )}
                            </div>
                          </div>
                        ) : msg.text ? (
                          <MarkdownMessage content={msg.text} />
                        ) : (
                          <div className="text-sm text-[#62605B] dark:text-[#9D9B95]">
                            Thinking...
                          </div>
                        )}

                        {msg.groundingSources && msg.groundingSources.length > 0 && (
                          <div className="mt-3 pt-2.5 border-t border-[#E7E4DC] dark:border-[#262930] space-y-1">
                            <div className="text-[11px] font-medium text-[#62605B] dark:text-[#9D9B95]">
                              Web Sources
                            </div>
                            <div className="flex flex-wrap gap-x-4 gap-y-1">
                              {msg.groundingSources.map((src, sIdx) => (
                                <a
                                  key={sIdx}
                                  href={src.uri}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 text-xs text-[#2563EB] dark:text-[#60A5FA] hover:underline"
                                >
                                  <span className="truncate max-w-[240px]">{src.title}</span>
                                  <ExternalLink className="w-3 h-3 shrink-0" />
                                </a>
                              ))}
                            </div>
                          </div>
                        )}

                        {msg.proposedAction && (
                          <div className="mt-4 p-4 rounded-xl bg-white dark:bg-[#1C1E22] border border-[#E2E0DA] dark:border-[#2A2D33] space-y-3">
                            <div className="flex items-center gap-2 text-xs font-semibold text-[#18191B] dark:text-white">
                              {msg.proposedAction.kind === 'create_doc' ||
                              msg.proposedAction.kind === 'append_doc' ? (
                                <FileText className="w-4 h-4 text-[#2563EB]" />
                              ) : (
                                <Calendar className="w-4 h-4 text-[#2563EB]" />
                              )}
                              <span>
                                {msg.proposedAction.kind === 'create_doc' &&
                                  `Proposed New Google Doc: "${msg.proposedAction.title}"`}
                                {msg.proposedAction.kind === 'append_doc' &&
                                  `Proposed Append to "${msg.proposedAction.documentTitle}"`}
                                {msg.proposedAction.kind === 'create_event' &&
                                  `Proposed Calendar Event: "${msg.proposedAction.summary}"`}
                                {msg.proposedAction.kind === 'delete_event' &&
                                  `Proposed Event Deletion: "${msg.proposedAction.summary}"`}
                              </span>
                            </div>

                            {msg.proposedAction.status === 'pending' ? (
                              <div className="flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() =>
                                    onReviewProposedAction(msg.id, msg.proposedAction!)
                                  }
                                  className="px-3.5 py-1.5 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold transition-colors cursor-pointer"
                                >
                                  Review & Confirm
                                </button>
                                <button
                                  type="button"
                                  onClick={() => onDismissProposedAction(msg.id)}
                                  className="px-3 py-1.5 rounded-lg border border-[#E2E0DA] dark:border-[#2E323A] text-xs font-medium text-[#52504B] dark:text-[#B9B6AE] cursor-pointer"
                                >
                                  Dismiss
                                </button>
                              </div>
                            ) : (
                              <div
                                className={`text-xs font-medium ${
                                  msg.proposedAction.status === 'executed'
                                    ? 'text-[#15803D] dark:text-[#4ADE80]'
                                    : 'text-[#62605B] dark:text-[#9D9B95]'
                                }`}
                              >
                                {msg.proposedAction.resultMessage ||
                                  (msg.proposedAction.status === 'executed'
                                    ? 'Completed.'
                                    : 'Dismissed.')}
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
                <div ref={messagesEndRef} />
              </div>
            )}
          </div>
        </div>

        {/* Message Composer */}
        <div className="px-4 sm:px-6 pb-4 pt-2 bg-[#F5F4F0] dark:bg-[#141517] shrink-0">
          <div className="max-w-3xl mx-auto">
            <div className="rounded-2xl bg-white dark:bg-[#1C1E22] border border-[#DFDCD4] dark:border-[#2E323A] focus-within:border-[#2563EB] dark:focus-within:border-[#2563EB] transition-colors p-3">
              <textarea
                ref={textareaRef}
                rows={1}
                value={inputValue}
                onChange={(e) => setInputValue(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    handleSubmit();
                  }
                }}
                placeholder={`Message ${activePersona.name} (ask about Docs, Calendar, or anything)...`}
                aria-label={`Message ${activePersona.name}`}
                className="w-full resize-none bg-transparent text-[15px] text-[#18191B] dark:text-[#F1F0EC] placeholder:text-[#8E8B84] focus:outline-none leading-relaxed max-h-[180px]"
              />
              <div className="flex items-center justify-between gap-3 pt-2 mt-1 border-t border-[#F0EDE6] dark:border-[#262930]">
                <span className="text-xs text-[#7A7770] dark:text-[#8E8C86]">
                  Enter to send · Shift+Enter for newline
                </span>
                {isStreaming ? (
                  <button
                    type="button"
                    onClick={onStopStreaming}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#18191B] dark:bg-[#2F333B] hover:opacity-90 text-white text-xs font-semibold transition-opacity whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Square className="w-3.5 h-3.5 fill-current" />
                    <span>Stop</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handleSubmit}
                    disabled={!inputValue.trim()}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] disabled:opacity-40 disabled:cursor-not-allowed text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <span>Send</span>
                    <ArrowUp className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Live Bot Parameters Side Panel */}
      {paramsDrawerOpen && (
        <aside className="w-full sm:w-[390px] max-w-full border-l border-[#E2E0DA] dark:border-[#2A2D33] bg-white dark:bg-[#191B1F] flex flex-col h-full shrink-0 z-30 absolute right-0 top-0 bottom-0 lg:static">
          <div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-[#E2E0DA] dark:border-[#2A2D33] shrink-0">
            <div className="min-w-0">
              <div className="text-sm font-display font-semibold text-[#18191B] dark:text-white truncate">
                {activePersona.name} Parameters
              </div>
              <div className="text-[11px] text-[#62605B] dark:text-[#9D9B95] truncate">
                Changes save automatically to this bot
              </div>
            </div>
            <button
              type="button"
              onClick={() => setParamsDrawerOpen(false)}
              aria-label="Close parameters panel"
              className="p-1.5 rounded-lg text-[#62605B] hover:text-[#18191B] dark:hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="flex-1 overflow-y-auto p-4">
            <BotParametersPanel
              compact
              parameters={activePersona.parameters}
              onChange={(next) => onUpdatePersonaParameters(activePersona.id, next)}
              onResetDefaults={() => onResetPersonaParameters(activePersona.id)}
            />
          </div>
        </aside>
      )}
    </div>
  );
}
