import { useCallback, useEffect, useState } from 'react';
import {
  Calendar,
  ExternalLink,
  FileText,
  MessageSquare,
  Pencil,
  Plus,
  RefreshCw,
  Save,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import type {
  GoogleCalendarEvent,
  GoogleCalendarListEntry,
  GoogleDocDetail,
  GoogleDocSummary,
} from '../types/chat';
import {
  createCalendarEvent,
  createGoogleDoc,
  deleteCalendarEvent,
  getGoogleDoc,
  listCalendarEvents,
  listCalendars,
  listGoogleDocs,
  replaceGoogleDocText,
  trashGoogleDoc,
  updateCalendarEvent,
  WorkspaceAuthError,
} from '../utils/workspaceApi';
import { ConfirmActionModal, type ConfirmationSpec } from './ConfirmActionModal';

interface WorkspaceViewProps {
  accessToken: string;
  onAuthExpired: () => void;
  onAskHerobot: (prompt: string) => void;
}

function formatDateTime(iso?: string): string {
  if (!iso) return '—';
  try {
    return new Date(iso).toLocaleString([], {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

function toLocalInputValue(iso?: string, offsetHours = 0): string {
  const date = iso ? new Date(iso) : new Date(Date.now() + offsetHours * 3600 * 1000);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function WorkspaceView({
  accessToken,
  onAuthExpired,
  onAskHerobot,
}: WorkspaceViewProps) {
  const [subTab, setSubTab] = useState<'docs' | 'calendar'>('docs');

  // Docs state
  const [docs, setDocs] = useState<GoogleDocSummary[]>([]);
  const [docsLoading, setDocsLoading] = useState(true);
  const [docsError, setDocsError] = useState<string | null>(null);
  const [docSearch, setDocSearch] = useState('');
  const [selectedDoc, setSelectedDoc] = useState<GoogleDocDetail | null>(null);
  const [docLoading, setDocLoading] = useState(false);
  const [docDraftText, setDocDraftText] = useState('');
  const [newDocModalOpen, setNewDocModalOpen] = useState(false);
  const [newDocTitle, setNewDocTitle] = useState('');
  const [newDocBody, setNewDocBody] = useState('');

  // Calendar state
  const [calendars, setCalendars] = useState<GoogleCalendarListEntry[]>([]);
  const [selectedCalendarId, setSelectedCalendarId] = useState('primary');
  const [events, setEvents] = useState<GoogleCalendarEvent[]>([]);
  const [eventsLoading, setEventsLoading] = useState(true);
  const [eventsError, setEventsError] = useState<string | null>(null);
  const [eventModal, setEventModal] = useState<{
    mode: 'create' | 'edit';
    eventId?: string;
    summary: string;
    location: string;
    description: string;
    startLocal: string;
    endLocal: string;
  } | null>(null);

  // Confirmation dialog state
  const [confirmSpec, setConfirmSpec] = useState<ConfirmationSpec | null>(null);
  const [confirmRunner, setConfirmRunner] = useState<(() => Promise<void>) | null>(null);
  const [isMutating, setIsMutating] = useState(false);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);

  const handleApiError = useCallback(
    (err: unknown, setter: (msg: string) => void) => {
      if (err instanceof WorkspaceAuthError) {
        onAuthExpired();
        return;
      }
      setter(err instanceof Error ? err.message : 'Workspace request failed.');
    },
    [onAuthExpired]
  );

  const fetchDocs = useCallback(
    async (query = '') => {
      setDocsLoading(true);
      setDocsError(null);
      try {
        const list = await listGoogleDocs(accessToken, query);
        setDocs(list);
      } catch (err) {
        handleApiError(err, setDocsError);
      } finally {
        setDocsLoading(false);
      }
    },
    [accessToken, handleApiError]
  );

  const fetchCalendarData = useCallback(
    async (calId = selectedCalendarId) => {
      setEventsLoading(true);
      setEventsError(null);
      try {
        const [calList, evList] = await Promise.all([
          listCalendars(accessToken),
          listCalendarEvents(accessToken, calId, 14),
        ]);
        setCalendars(calList);
        setEvents(evList);
      } catch (err) {
        handleApiError(err, setEventsError);
      } finally {
        setEventsLoading(false);
      }
    },
    [accessToken, selectedCalendarId, handleApiError]
  );

  useEffect(() => {
    void fetchDocs();
    void fetchCalendarData('primary');
  }, [fetchDocs, fetchCalendarData]);

  const handleOpenDoc = async (docId: string) => {
    setDocLoading(true);
    setDocsError(null);
    try {
      const detail = await getGoogleDoc(accessToken, docId);
      setSelectedDoc(detail);
      setDocDraftText(detail.text);
    } catch (err) {
      handleApiError(err, setDocsError);
    } finally {
      setDocLoading(false);
    }
  };

  const requestConfirmation = (spec: ConfirmationSpec, action: () => Promise<void>) => {
    setConfirmSpec(spec);
    setConfirmRunner(() => action);
  };

  const executeConfirmed = async () => {
    if (!confirmRunner) return;
    setIsMutating(true);
    try {
      await confirmRunner();
      setConfirmSpec(null);
      setConfirmRunner(null);
    } catch (err) {
      if (err instanceof WorkspaceAuthError) {
        onAuthExpired();
      } else {
        const msg = err instanceof Error ? err.message : 'Action failed.';
        if (subTab === 'docs') setDocsError(msg);
        else setEventsError(msg);
      }
      setConfirmSpec(null);
      setConfirmRunner(null);
    } finally {
      setIsMutating(false);
    }
  };

  const handleRequestSaveDoc = () => {
    if (!selectedDoc) return;
    requestConfirmation(
      {
        title: 'Update Google Doc?',
        description: `This will replace the text content of "${selectedDoc.title}" in your Google Docs account.`,
        details: [
          { label: 'Document', value: selectedDoc.title },
          {
            label: 'Updated Content Preview',
            value: docDraftText.slice(0, 260) || '(Empty document)',
          },
        ],
        confirmLabel: 'Save to Google Docs',
      },
      async () => {
        const updated = await replaceGoogleDocText(
          accessToken,
          selectedDoc.documentId,
          docDraftText
        );
        setSelectedDoc(updated);
        setDocDraftText(updated.text);
        setStatusNotice(`Saved "${updated.title}" to Google Docs.`);
        void fetchDocs(docSearch);
      }
    );
  };

  const handleRequestTrashDoc = () => {
    if (!selectedDoc) return;
    const target = selectedDoc;
    requestConfirmation(
      {
        title: 'Move Google Doc to Trash?',
        description: `"${target.title}" will be moved to your Google Drive trash.`,
        details: [{ label: 'Document', value: target.title }],
        confirmLabel: 'Move to Trash',
        destructive: true,
      },
      async () => {
        await trashGoogleDoc(accessToken, target.documentId);
        setSelectedDoc(null);
        setDocDraftText('');
        setStatusNotice(`Moved "${target.title}" to trash.`);
        await fetchDocs(docSearch);
      }
    );
  };

  const handleSubmitNewDoc = (e: React.FormEvent) => {
    e.preventDefault();
    const title = newDocTitle.trim() || 'Herobot Note';
    const body = newDocBody;
    setNewDocModalOpen(false);
    requestConfirmation(
      {
        title: 'Create New Google Doc?',
        description: 'A new document will be created in your Google Drive.',
        details: [
          { label: 'Title', value: title },
          { label: 'Initial Text', value: body || '(Blank document)' },
        ],
        confirmLabel: 'Create Document',
      },
      async () => {
        const created = await createGoogleDoc(accessToken, title, body);
        setNewDocTitle('');
        setNewDocBody('');
        setSelectedDoc(created);
        setDocDraftText(created.text);
        setStatusNotice(`Created Google Doc "${created.title}".`);
        await fetchDocs(docSearch);
      }
    );
  };

  const handleSubmitEventModal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!eventModal || !eventModal.summary.trim()) return;
    const draft = { ...eventModal };
    setEventModal(null);

    if (draft.mode === 'create') {
      requestConfirmation(
        {
          title: 'Create Calendar Event?',
          description: 'This event will be added to your selected Google Calendar.',
          details: [
            { label: 'Event', value: draft.summary },
            {
              label: 'Time',
              value: `${formatDateTime(draft.startLocal)} -> ${formatDateTime(draft.endLocal)}`,
            },
            ...(draft.location ? [{ label: 'Location', value: draft.location }] : []),
          ],
          confirmLabel: 'Create Event',
        },
        async () => {
          await createCalendarEvent(
            accessToken,
            {
              summary: draft.summary,
              description: draft.description,
              location: draft.location,
              startIso: new Date(draft.startLocal).toISOString(),
              endIso: new Date(draft.endLocal).toISOString(),
            },
            selectedCalendarId
          );
          setStatusNotice(`Created calendar event "${draft.summary}".`);
          await fetchCalendarData(selectedCalendarId);
        }
      );
    } else if (draft.eventId) {
      const eventId = draft.eventId;
      requestConfirmation(
        {
          title: 'Update Calendar Event?',
          description: 'The existing event details in your Google Calendar will be modified.',
          details: [
            { label: 'Event', value: draft.summary },
            {
              label: 'New Time',
              value: `${formatDateTime(draft.startLocal)} -> ${formatDateTime(draft.endLocal)}`,
            },
          ],
          confirmLabel: 'Save Changes',
        },
        async () => {
          await updateCalendarEvent(
            accessToken,
            eventId,
            {
              summary: draft.summary,
              description: draft.description,
              location: draft.location,
              startIso: new Date(draft.startLocal).toISOString(),
              endIso: new Date(draft.endLocal).toISOString(),
            },
            selectedCalendarId
          );
          setStatusNotice(`Updated calendar event "${draft.summary}".`);
          await fetchCalendarData(selectedCalendarId);
        }
      );
    }
  };

  const handleRequestDeleteEvent = (ev: GoogleCalendarEvent) => {
    requestConfirmation(
      {
        title: 'Delete Calendar Event?',
        description: `Permanently delete "${ev.summary || 'Untitled event'}" from your Google Calendar?`,
        details: [
          { label: 'Event', value: ev.summary || 'Untitled event' },
          {
            label: 'Scheduled',
            value: formatDateTime(ev.start?.dateTime || ev.start?.date),
          },
        ],
        confirmLabel: 'Delete Event',
        destructive: true,
      },
      async () => {
        await deleteCalendarEvent(accessToken, ev.id, selectedCalendarId);
        setStatusNotice(`Deleted event "${ev.summary || 'Untitled event'}".`);
        await fetchCalendarData(selectedCalendarId);
      }
    );
  };

  return (
    <div className="h-full overflow-y-auto px-4 sm:px-8 py-6 bg-[#F5F4F0] dark:bg-[#141517]">
      <div className="max-w-6xl mx-auto space-y-6">
        {/* Header & Segmented Switch */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-[#E2E0DA] dark:border-[#2A2D33]">
          <div className="space-y-1">
            <h1 className="text-2xl sm:text-3xl font-display font-semibold text-[#18191B] dark:text-white tracking-tight">
              Google Workspace
            </h1>
            <p className="text-sm text-[#52504B] dark:text-[#B9B6AE]">
              Browse and edit Google Docs, manage Calendar events, or send context straight to Herobot Chat.
            </p>
          </div>

          <div
            className="flex items-center gap-1 p-1 rounded-xl bg-[#EAE8E1] dark:bg-[#1C1E22] border border-[#E2E0DA] dark:border-[#2A2D33] shrink-0"
            role="tablist"
          >
            <button
              type="button"
              role="tab"
              aria-selected={subTab === 'docs'}
              onClick={() => setSubTab('docs')}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                subTab === 'docs'
                  ? 'bg-white dark:bg-[#2A2D33] text-[#18191B] dark:text-white shadow-xs'
                  : 'text-[#62605B] dark:text-[#9D9B95] hover:text-[#18191B] dark:hover:text-white'
              }`}
            >
              <FileText className="w-3.5 h-3.5" />
              <span>Google Docs</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={subTab === 'calendar'}
              onClick={() => setSubTab('calendar')}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                subTab === 'calendar'
                  ? 'bg-white dark:bg-[#2A2D33] text-[#18191B] dark:text-white shadow-xs'
                  : 'text-[#62605B] dark:text-[#9D9B95] hover:text-[#18191B] dark:hover:text-white'
              }`}
            >
              <Calendar className="w-3.5 h-3.5" />
              <span>Google Calendar</span>
            </button>
          </div>
        </div>

        {statusNotice && (
          <div className="flex items-center justify-between gap-3 px-4 py-3 rounded-xl bg-white dark:bg-[#1C1E22] border border-[#E2E0DA] dark:border-[#2A2D33] text-xs font-medium text-[#15803D] dark:text-[#4ADE80]">
            <span>{statusNotice}</span>
            <button
              type="button"
              onClick={() => setStatusNotice(null)}
              className="text-[#62605B] hover:text-[#18191B] dark:hover:text-white cursor-pointer"
              aria-label="Dismiss notice"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* GOOGLE DOCS VIEW */}
        {subTab === 'docs' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left Docs List */}
            <div className="lg:col-span-5 rounded-2xl bg-white dark:bg-[#1C1E22] border border-[#E2E0DA] dark:border-[#2A2D33] overflow-hidden">
              <div className="p-4 border-b border-[#E2E0DA] dark:border-[#2A2D33] space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-sm font-display font-semibold text-[#18191B] dark:text-white">
                    Your Documents
                  </h2>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void fetchDocs(docSearch)}
                      aria-label="Refresh Google Docs"
                      className="p-1.5 rounded-lg border border-[#E2E0DA] dark:border-[#2E323A] text-[#52504B] dark:text-[#B9B6AE] hover:text-[#18191B] dark:hover:text-white cursor-pointer"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setNewDocModalOpen(true)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>New Doc</span>
                    </button>
                  </div>
                </div>

                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    void fetchDocs(docSearch);
                  }}
                  className="flex items-center gap-2"
                >
                  <div className="relative flex-1">
                    <Search className="w-3.5 h-3.5 text-[#8E8B84] absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={docSearch}
                      onChange={(e) => setDocSearch(e.target.value)}
                      placeholder="Search Google Docs by title..."
                      className="w-full pl-8 pr-3 py-2 rounded-lg bg-[#F5F4F0] dark:bg-[#141517] border border-[#E2E0DA] dark:border-[#2E323A] text-xs text-[#18191B] dark:text-white focus:outline-none focus:border-[#2563EB]"
                    />
                  </div>
                  <button
                    type="submit"
                    className="px-3 py-2 rounded-lg border border-[#E2E0DA] dark:border-[#2E323A] text-xs font-medium text-[#18191B] dark:text-white hover:bg-[#F8F7F4] dark:hover:bg-[#23262C] cursor-pointer"
                  >
                    Search
                  </button>
                </form>
              </div>

              {docsError && (
                <div className="p-4 text-xs text-[#991B1B] dark:text-[#FCA5A5] bg-[#FEF2F2] dark:bg-[#2A1517] border-b border-[#FCA5A5] dark:border-[#7F1D1D] flex items-center justify-between gap-2">
                  <span>{docsError}</span>
                  <button
                    type="button"
                    onClick={() => void fetchDocs(docSearch)}
                    className="font-semibold underline cursor-pointer shrink-0"
                  >
                    Retry
                  </button>
                </div>
              )}

              <div className="divide-y divide-[#EFECE5] dark:divide-[#262930] max-h-[520px] overflow-y-auto">
                {docsLoading ? (
                  Array.from({ length: 5 }).map((_, idx) => (
                    <div key={idx} className="p-4 space-y-2 animate-pulse">
                      <div className="h-3.5 w-2/3 rounded bg-[#EAE8E1] dark:bg-[#262930]" />
                      <div className="h-2.5 w-1/3 rounded bg-[#F0EDE6] dark:bg-[#202228]" />
                    </div>
                  ))
                ) : docs.length === 0 ? (
                  <div className="p-8 text-center space-y-3">
                    <p className="text-sm font-medium text-[#18191B] dark:text-white">
                      No matching Google Docs found
                    </p>
                    <p className="text-xs text-[#62605B] dark:text-[#9D9B95]">
                      Create a new document or clear your search filter.
                    </p>
                    <button
                      type="button"
                      onClick={() => setNewDocModalOpen(true)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#2563EB] text-white text-xs font-semibold cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Create First Doc</span>
                    </button>
                  </div>
                ) : (
                  docs.map((doc) => {
                    const active = selectedDoc?.documentId === doc.id;
                    return (
                      <button
                        key={doc.id}
                        type="button"
                        onClick={() => void handleOpenDoc(doc.id)}
                        className={`w-full px-4 py-3 text-left transition-colors cursor-pointer flex items-start justify-between gap-3 ${
                          active
                            ? 'bg-[#F8F7F4] dark:bg-[#23262C]'
                            : 'hover:bg-[#FAF9F6] dark:hover:bg-[#202228]'
                        }`}
                      >
                        <div className="min-w-0 flex-1">
                          <div className="text-sm font-medium text-[#18191B] dark:text-white truncate">
                            {doc.name}
                          </div>
                          <div className="text-[11px] text-[#737069] dark:text-[#8E8C86] tabular-nums mt-0.5">
                            Updated {formatDateTime(doc.modifiedTime)}
                          </div>
                        </div>
                        {active && (
                          <span className="text-[11px] font-semibold text-[#2563EB] shrink-0">
                            Open
                          </span>
                        )}
                      </button>
                    );
                  })
                )}
              </div>
            </div>

            {/* Right Doc Editor / Reader */}
            <div className="lg:col-span-7 rounded-2xl bg-white dark:bg-[#1C1E22] border border-[#E2E0DA] dark:border-[#2A2D33] overflow-hidden min-h-[420px] flex flex-col">
              {docLoading ? (
                <div className="p-6 space-y-4 animate-pulse">
                  <div className="h-6 w-1/2 rounded bg-[#EAE8E1] dark:bg-[#262930]" />
                  <div className="h-4 w-full rounded bg-[#F0EDE6] dark:bg-[#202228]" />
                  <div className="h-4 w-5/6 rounded bg-[#F0EDE6] dark:bg-[#202228]" />
                  <div className="h-4 w-2/3 rounded bg-[#F0EDE6] dark:bg-[#202228]" />
                </div>
              ) : selectedDoc ? (
                <>
                  <div className="p-4 sm:p-5 border-b border-[#E2E0DA] dark:border-[#2A2D33] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="min-w-0">
                      <h2 className="text-lg font-display font-semibold text-[#18191B] dark:text-white truncate">
                        {selectedDoc.title}
                      </h2>
                      <div className="text-xs text-[#62605B] dark:text-[#9D9B95] font-mono truncate">
                        ID: {selectedDoc.documentId}
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <a
                        href={`https://docs.google.com/document/d/${selectedDoc.documentId}/edit`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E2E0DA] dark:border-[#2E323A] text-xs font-medium text-[#4A4843] dark:text-[#C5C3BC] hover:text-[#18191B] dark:hover:text-white"
                      >
                        <span>Open in Docs</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                      <button
                        type="button"
                        onClick={() =>
                          onAskHerobot(
                            `Summarize and suggest improvements for my Google Doc titled "${selectedDoc.title}":\n\n${docDraftText.slice(0, 6000)}`
                          )
                        }
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#18191B] dark:bg-[#2D3139] hover:bg-[#2563EB] text-white text-xs font-semibold transition-colors cursor-pointer"
                      >
                        <MessageSquare className="w-3.5 h-3.5" />
                        <span>Ask Herobot</span>
                      </button>
                    </div>
                  </div>

                  <div className="p-4 sm:p-5 flex-1 flex flex-col gap-4">
                    <textarea
                      value={docDraftText}
                      onChange={(e) => setDocDraftText(e.target.value)}
                      rows={14}
                      aria-label="Google Doc text editor"
                      className="w-full flex-1 p-4 rounded-xl bg-[#F8F7F4] dark:bg-[#141517] border border-[#E2E0DA] dark:border-[#2E323A] text-sm text-[#18191B] dark:text-[#F1F0EC] leading-relaxed focus:outline-none focus:border-[#2563EB] resize-y"
                    />
                    <div className="flex items-center justify-between gap-3">
                      <button
                        type="button"
                        onClick={handleRequestTrashDoc}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#E2E0DA] dark:border-[#2E323A] text-xs font-medium text-[#B91C1C] dark:text-[#F87171] hover:bg-[#FEF2F2] dark:hover:bg-[#2A1517] transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Trash Doc</span>
                      </button>
                      <button
                        type="button"
                        onClick={handleRequestSaveDoc}
                        disabled={docDraftText === selectedDoc.text}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] disabled:opacity-40 text-white text-xs font-semibold transition-colors cursor-pointer"
                      >
                        <Save className="w-3.5 h-3.5" />
                        <span>Save Changes</span>
                      </button>
                    </div>
                  </div>
                </>
              ) : (
                <div className="flex-1 flex flex-col items-center justify-center p-10 text-center space-y-2">
                  <FileText className="w-8 h-8 text-[#8E8B84]" />
                  <div className="text-sm font-medium text-[#18191B] dark:text-white">
                    Select a Google Doc to inspect or edit
                  </div>
                  <p className="text-xs text-[#62605B] dark:text-[#9D9B95] max-w-sm">
                    You can also send any document directly into Herobot Chat for summarizing, rewriting, or brainstorming.
                  </p>
                </div>
              )}
            </div>
          </div>
        )}

        {/* GOOGLE CALENDAR VIEW */}
        {subTab === 'calendar' && (
          <div className="rounded-2xl bg-white dark:bg-[#1C1E22] border border-[#E2E0DA] dark:border-[#2A2D33] overflow-hidden">
            <div className="p-4 sm:p-5 border-b border-[#E2E0DA] dark:border-[#2A2D33] flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="flex flex-wrap items-center gap-3">
                <h2 className="text-base font-display font-semibold text-[#18191B] dark:text-white">
                  Upcoming 14 Days
                </h2>
                {calendars.length > 0 && (
                  <select
                    value={selectedCalendarId}
                    onChange={(e) => {
                      const nextId = e.target.value;
                      setSelectedCalendarId(nextId);
                      void fetchCalendarData(nextId);
                    }}
                    aria-label="Select calendar"
                    className="px-3 py-1.5 rounded-lg bg-[#F5F4F0] dark:bg-[#141517] border border-[#E2E0DA] dark:border-[#2E323A] text-xs font-medium text-[#18191B] dark:text-white focus:outline-none focus:border-[#2563EB]"
                  >
                    {calendars.map((cal) => (
                      <option key={cal.id} value={cal.id}>
                        {cal.summary}
                        {cal.primary ? ' (Primary)' : ''}
                      </option>
                    ))}
                  </select>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => void fetchCalendarData(selectedCalendarId)}
                  aria-label="Refresh Calendar"
                  className="p-2 rounded-lg border border-[#E2E0DA] dark:border-[#2E323A] text-[#52504B] dark:text-[#B9B6AE] hover:text-[#18191B] dark:hover:text-white cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const summaryLines = events
                      .slice(0, 20)
                      .map(
                        (ev) =>
                          `- ${ev.summary || 'Untitled'} (${formatDateTime(ev.start?.dateTime || ev.start?.date)})`
                      )
                      .join('\n');
                    onAskHerobot(
                      summaryLines
                        ? `Here is my upcoming Google Calendar schedule for the next 14 days. Help me review priorities and spot focus blocks:\n\n${summaryLines}`
                        : 'Check my upcoming Google Calendar schedule and help me plan focus blocks.'
                    );
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#E2E0DA] dark:border-[#2E323A] text-xs font-semibold text-[#18191B] dark:text-white hover:bg-[#F8F7F4] dark:hover:bg-[#23262C] cursor-pointer whitespace-nowrap"
                >
                  <MessageSquare className="w-3.5 h-3.5" />
                  <span>Ask Herobot About Schedule</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setEventModal({
                      mode: 'create',
                      summary: '',
                      location: '',
                      description: '',
                      startLocal: toLocalInputValue(undefined, 1),
                      endLocal: toLocalInputValue(undefined, 2),
                    })
                  }
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>New Event</span>
                </button>
              </div>
            </div>

            {eventsError && (
              <div className="p-4 text-xs text-[#991B1B] dark:text-[#FCA5A5] bg-[#FEF2F2] dark:bg-[#2A1517] border-b border-[#FCA5A5] dark:border-[#7F1D1D] flex items-center justify-between gap-2">
                <span>{eventsError}</span>
                <button
                  type="button"
                  onClick={() => void fetchCalendarData(selectedCalendarId)}
                  className="font-semibold underline cursor-pointer shrink-0"
                >
                  Retry
                </button>
              </div>
            )}

            <div className="divide-y divide-[#EFECE5] dark:divide-[#262930]">
              {eventsLoading ? (
                Array.from({ length: 4 }).map((_, idx) => (
                  <div key={idx} className="p-5 flex items-center justify-between gap-4 animate-pulse">
                    <div className="space-y-2 flex-1">
                      <div className="h-4 w-1/3 rounded bg-[#EAE8E1] dark:bg-[#262930]" />
                      <div className="h-3 w-1/4 rounded bg-[#F0EDE6] dark:bg-[#202228]" />
                    </div>
                  </div>
                ))
              ) : events.length === 0 ? (
                <div className="p-10 text-center space-y-3">
                  <Calendar className="w-8 h-8 text-[#8E8B84] mx-auto" />
                  <div className="text-sm font-medium text-[#18191B] dark:text-white">
                    No events scheduled in the next 14 days
                  </div>
                  <p className="text-xs text-[#62605B] dark:text-[#9D9B95]">
                    Create a calendar block or ask Herobot to propose one.
                  </p>
                </div>
              ) : (
                events.map((ev) => (
                  <div
                    key={ev.id}
                    className="px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-[#FAF9F6] dark:hover:bg-[#202228] transition-colors"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="text-sm font-semibold text-[#18191B] dark:text-white truncate">
                        {ev.summary || '(No title)'}
                      </div>
                      <div className="text-xs text-[#62605B] dark:text-[#9D9B95] tabular-nums">
                        {formatDateTime(ev.start?.dateTime || ev.start?.date)}
                        {ev.end?.dateTime ? ` – ${formatDateTime(ev.end.dateTime)}` : ''}
                        {ev.location ? ` · ${ev.location}` : ''}
                      </div>
                      {ev.description && (
                        <p className="text-xs text-[#52504B] dark:text-[#A9A69F] line-clamp-2">
                          {ev.description}
                        </p>
                      )}
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {ev.htmlLink && (
                        <a
                          href={ev.htmlLink}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="p-2 rounded-lg border border-[#E2E0DA] dark:border-[#2E323A] text-[#52504B] dark:text-[#B9B6AE] hover:text-[#18191B] dark:hover:text-white"
                          aria-label="Open in Google Calendar"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                      )}
                      {ev.start?.dateTime && ev.end?.dateTime && (
                        <button
                          type="button"
                          onClick={() =>
                            setEventModal({
                              mode: 'edit',
                              eventId: ev.id,
                              summary: ev.summary || '',
                              location: ev.location || '',
                              description: ev.description || '',
                              startLocal: toLocalInputValue(ev.start?.dateTime),
                              endLocal: toLocalInputValue(ev.end?.dateTime),
                            })
                          }
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[#E2E0DA] dark:border-[#2E323A] text-xs font-medium text-[#4A4843] dark:text-[#C5C3BC] hover:text-[#18191B] dark:hover:text-white cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                          <span>Edit</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => handleRequestDeleteEvent(ev)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[#E2E0DA] dark:border-[#2E323A] text-xs font-medium text-[#B91C1C] dark:text-[#F87171] hover:bg-[#FEF2F2] dark:hover:bg-[#2A1517] cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Delete</span>
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}
      </div>

      {/* Create New Doc Modal */}
      {newDocModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50">
          <div className="w-full max-w-md rounded-2xl bg-white dark:bg-[#1C1E22] border border-[#E2E0DA] dark:border-[#2A2D33] p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-display font-semibold text-[#18191B] dark:text-white">
                New Google Doc
              </h2>
              <button
                type="button"
                onClick={() => setNewDocModalOpen(false)}
                className="p-1 text-[#62605B] hover:text-[#18191B] dark:hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSubmitNewDoc} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-[#52504B] dark:text-[#B9B6AE] mb-1">
                  Document Title
                </label>
                <input
                  type="text"
                  required
                  value={newDocTitle}
                  onChange={(e) => setNewDocTitle(e.target.value)}
                  placeholder="e.g. Game Jam Design Notes"
                  className="w-full px-3 py-2 rounded-lg bg-[#F5F4F0] dark:bg-[#141517] border border-[#E2E0DA] dark:border-[#2E323A] text-sm text-[#18191B] dark:text-white focus:outline-none focus:border-[#2563EB]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#52504B] dark:text-[#B9B6AE] mb-1">
                  Initial Content
                </label>
                <textarea
                  rows={5}
                  value={newDocBody}
                  onChange={(e) => setNewDocBody(e.target.value)}
                  placeholder="Optional starting notes..."
                  className="w-full px-3 py-2 rounded-lg bg-[#F5F4F0] dark:bg-[#141517] border border-[#E2E0DA] dark:border-[#2E323A] text-sm text-[#18191B] dark:text-white focus:outline-none focus:border-[#2563EB]"
                />
              </div>
              <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#E2E0DA] dark:border-[#2A2D33]">
                <button
                  type="button"
                  onClick={() => setNewDocModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-[#E2E0DA] dark:border-[#2E323A] text-xs font-medium text-[#52504B] dark:text-[#B9B6AE] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold cursor-pointer"
                >
                  Continue
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Create / Edit Event Modal */}
      {eventModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50">
          <div className="w-full max-w-md rounded-2xl bg-white dark:bg-[#1C1E22] border border-[#E2E0DA] dark:border-[#2A2D33] p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-display font-semibold text-[#18191B] dark:text-white">
                {eventModal.mode === 'create' ? 'New Calendar Event' : 'Edit Calendar Event'}
              </h2>
              <button
                type="button"
                onClick={() => setEventModal(null)}
                className="p-1 text-[#62605B] hover:text-[#18191B] dark:hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSubmitEventModal} className="space-y-3.5">
              <div>
                <label className="block text-xs font-medium text-[#52504B] dark:text-[#B9B6AE] mb-1">
                  Event Title
                </label>
                <input
                  type="text"
                  required
                  value={eventModal.summary}
                  onChange={(e) =>
                    setEventModal({ ...eventModal, summary: e.target.value })
                  }
                  placeholder="e.g. Playtest Session"
                  className="w-full px-3 py-2 rounded-lg bg-[#F5F4F0] dark:bg-[#141517] border border-[#E2E0DA] dark:border-[#2E323A] text-sm text-[#18191B] dark:text-white focus:outline-none focus:border-[#2563EB]"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#52504B] dark:text-[#B9B6AE] mb-1">
                    Start
                  </label>
                  <input
                    type="datetime-local"
                    required
                    value={eventModal.startLocal}
                    onChange={(e) =>
                      setEventModal({ ...eventModal, startLocal: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-lg bg-[#F5F4F0] dark:bg-[#141517] border border-[#E2E0DA] dark:border-[#2E323A] text-xs font-mono text-[#18191B] dark:text-white focus:outline-none focus:border-[#2563EB]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#52504B] dark:text-[#B9B6AE] mb-1">
                    End
                  </label>
                  <input
                    type="datetime-local"
                    required
                    value={eventModal.endLocal}
                    onChange={(e) =>
                      setEventModal({ ...eventModal, endLocal: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-lg bg-[#F5F4F0] dark:bg-[#141517] border border-[#E2E0DA] dark:border-[#2E323A] text-xs font-mono text-[#18191B] dark:text-white focus:outline-none focus:border-[#2563EB]"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#52504B] dark:text-[#B9B6AE] mb-1">
                  Location
                </label>
                <input
                  type="text"
                  value={eventModal.location}
                  onChange={(e) =>
                    setEventModal({ ...eventModal, location: e.target.value })
                  }
                  placeholder="Optional"
                  className="w-full px-3 py-2 rounded-lg bg-[#F5F4F0] dark:bg-[#141517] border border-[#E2E0DA] dark:border-[#2E323A] text-sm text-[#18191B] dark:text-white focus:outline-none focus:border-[#2563EB]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#52504B] dark:text-[#B9B6AE] mb-1">
                  Description
                </label>
                <textarea
                  rows={3}
                  value={eventModal.description}
                  onChange={(e) =>
                    setEventModal({ ...eventModal, description: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded-lg bg-[#F5F4F0] dark:bg-[#141517] border border-[#E2E0DA] dark:border-[#2E323A] text-sm text-[#18191B] dark:text-white focus:outline-none focus:border-[#2563EB]"
                />
              </div>
              <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#E2E0DA] dark:border-[#2A2D33]">
                <button
                  type="button"
                  onClick={() => setEventModal(null)}
                  className="px-4 py-2 rounded-xl border border-[#E2E0DA] dark:border-[#2E323A] text-xs font-medium text-[#52504B] dark:text-[#B9B6AE] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold cursor-pointer"
                >
                  Continue
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Mandatory Confirmation Dialog */}
      <ConfirmActionModal
        spec={confirmSpec}
        isExecuting={isMutating}
        onConfirm={() => void executeConfirmed()}
        onCancel={() => {
          setConfirmSpec(null);
          setConfirmRunner(null);
        }}
      />
    </div>
  );
}
