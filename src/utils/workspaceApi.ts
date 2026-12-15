import type {
  GoogleCalendarEvent,
  GoogleCalendarListEntry,
  GoogleDocDetail,
  GoogleDocSummary,
} from '../types/chat';

export class WorkspaceAuthError extends Error {
  constructor(message = 'Your Google session has expired. Please sign in again.') {
    super(message);
    this.name = 'WorkspaceAuthError';
  }
}

async function workspaceFetch<T>(url: string, token: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      ...(init?.headers || {}),
    },
  });

  if (res.status === 401) {
    throw new WorkspaceAuthError();
  }

  if (!res.ok) {
    let message = `Google API request failed (${res.status})`;
    try {
      const errJson = (await res.json()) as { error?: { message?: string } };
      if (errJson?.error?.message) {
        message = errJson.error.message;
      }
    } catch {
      // ignore
    }
    throw new Error(message);
  }

  if (res.status === 204) {
    return {} as T;
  }

  return (await res.json()) as T;
}

interface DocsParagraphElement {
  textRun?: { content?: string };
}

interface DocsStructuralElement {
  startIndex?: number;
  endIndex?: number;
  paragraph?: {
    elements?: DocsParagraphElement[];
  };
  table?: {
    tableRows?: Array<{
      tableCells?: Array<{
        content?: DocsStructuralElement[];
      }>;
    }>;
  };
}

function extractTextFromElements(elements: DocsStructuralElement[] = []): string {
  const parts: string[] = [];
  for (const el of elements) {
    if (el.paragraph?.elements) {
      for (const pEl of el.paragraph.elements) {
        if (pEl.textRun?.content) {
          parts.push(pEl.textRun.content);
        }
      }
    } else if (el.table?.tableRows) {
      for (const row of el.table.tableRows) {
        const cellTexts = (row.tableCells || []).map((cell) =>
          extractTextFromElements(cell.content || []).trim()
        );
        parts.push(cellTexts.join(' | ') + '\n');
      }
    }
  }
  return parts.join('');
}

export async function listGoogleDocs(
  token: string,
  searchQuery?: string
): Promise<GoogleDocSummary[]> {
  const qParts = ["mimeType='application/vnd.google-apps.document'", 'trashed=false'];
  if (searchQuery && searchQuery.trim()) {
    const escaped = searchQuery.trim().replace(/'/g, "\\'");
    qParts.push(`name contains '${escaped}'`);
  }
  const params = new URLSearchParams({
    q: qParts.join(' and '),
    pageSize: '30',
    orderBy: 'modifiedTime desc',
    fields: 'files(id,name,modifiedTime,webViewLink)',
  });
  const data = await workspaceFetch<{ files?: GoogleDocSummary[] }>(
    `https://www.googleapis.com/drive/v3/files?${params.toString()}`,
    token
  );
  return data.files || [];
}

export async function getGoogleDoc(
  token: string,
  documentId: string
): Promise<GoogleDocDetail> {
  const doc = await workspaceFetch<{
    documentId: string;
    title: string;
    revisionId?: string;
    body?: { content?: DocsStructuralElement[] };
  }>(`https://docs.googleapis.com/v1/documents/${encodeURIComponent(documentId)}`, token);

  const elements = doc.body?.content || [];
  const lastElement = elements[elements.length - 1];
  const endIndex = Math.max(1, (lastElement?.endIndex ?? 2) - 1);

  return {
    documentId: doc.documentId,
    title: doc.title,
    text: extractTextFromElements(elements),
    endIndex,
    revisionId: doc.revisionId,
  };
}

export async function createGoogleDoc(
  token: string,
  title: string,
  initialContent?: string
): Promise<GoogleDocDetail> {
  const created = await workspaceFetch<{ documentId: string; title: string }>(
    'https://docs.googleapis.com/v1/documents',
    token,
    {
      method: 'POST',
      body: JSON.stringify({ title: title.trim() || 'Untitled Herobot Note' }),
    }
  );

  if (initialContent && initialContent.trim()) {
    await workspaceFetch(
      `https://docs.googleapis.com/v1/documents/${encodeURIComponent(created.documentId)}:batchUpdate`,
      token,
      {
        method: 'POST',
        body: JSON.stringify({
          requests: [
            {
              insertText: {
                location: { index: 1 },
                text: initialContent,
              },
            },
          ],
        }),
      }
    );
  }

  return getGoogleDoc(token, created.documentId);
}

export async function appendToGoogleDoc(
  token: string,
  documentId: string,
  textToAppend: string
): Promise<GoogleDocDetail> {
  const current = await getGoogleDoc(token, documentId);
  const prefix = current.text.endsWith('\n') || current.text.length === 0 ? '' : '\n\n';
  await workspaceFetch(
    `https://docs.googleapis.com/v1/documents/${encodeURIComponent(documentId)}:batchUpdate`,
    token,
    {
      method: 'POST',
      body: JSON.stringify({
        requests: [
          {
            insertText: {
              location: { index: current.endIndex },
              text: `${prefix}${textToAppend}`,
            },
          },
        ],
      }),
    }
  );
  return getGoogleDoc(token, documentId);
}

export async function replaceGoogleDocText(
  token: string,
  documentId: string,
  newText: string
): Promise<GoogleDocDetail> {
  const current = await getGoogleDoc(token, documentId);
  const requests: Array<Record<string, unknown>> = [];

  if (current.endIndex > 1) {
    requests.push({
      deleteContentRange: {
        range: {
          startIndex: 1,
          endIndex: current.endIndex,
        },
      },
    });
  }
  if (newText.length > 0) {
    requests.push({
      insertText: {
        location: { index: 1 },
        text: newText,
      },
    });
  }

  if (requests.length > 0) {
    await workspaceFetch(
      `https://docs.googleapis.com/v1/documents/${encodeURIComponent(documentId)}:batchUpdate`,
      token,
      {
        method: 'POST',
        body: JSON.stringify({ requests }),
      }
    );
  }

  return getGoogleDoc(token, documentId);
}

export async function trashGoogleDoc(token: string, documentId: string): Promise<void> {
  await workspaceFetch(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(documentId)}`,
    token,
    {
      method: 'PATCH',
      body: JSON.stringify({ trashed: true }),
    }
  );
}

export async function listCalendars(token: string): Promise<GoogleCalendarListEntry[]> {
  const data = await workspaceFetch<{ items?: GoogleCalendarListEntry[] }>(
    'https://www.googleapis.com/calendar/v3/users/me/calendarList',
    token
  );
  return data.items || [];
}

export async function listCalendarEvents(
  token: string,
  calendarId = 'primary',
  daysAhead = 14
): Promise<GoogleCalendarEvent[]> {
  const now = new Date();
  const timeMin = new Date(now.getTime() - 24 * 60 * 60 * 1000).toISOString();
  const timeMax = new Date(now.getTime() + daysAhead * 24 * 60 * 60 * 1000).toISOString();

  const params = new URLSearchParams({
    timeMin,
    timeMax,
    singleEvents: 'true',
    orderBy: 'startTime',
    maxResults: '40',
  });

  const data = await workspaceFetch<{ items?: GoogleCalendarEvent[] }>(
    `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(calendarId)}/events?${params.toString()}`,
    token
  );
  return data.items || [];
}

export interface CreateCalendarEventInput {
  summary: string;
  description?: string;
  location?: string;
  startIso: string;
  endIso: string;
}

export async function createCalendarEvent(
  token: string,
  input: CreateCalendarEventInput,
  calendarId = 'primary'
): Promise<GoogleCalendarEvent> {
  const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  return workspaceFetch<GoogleCalendarEvent>(
    `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(calendarId)}/events`,
    token,
    {
      method: 'POST',
      body: JSON.stringify({
        summary: input.summary,
        description: input.description || undefined,
        location: input.location || undefined,
        start: { dateTime: new Date(input.startIso).toISOString(), timeZone },
        end: { dateTime: new Date(input.endIso).toISOString(), timeZone },
      }),
    }
  );
}

export async function updateCalendarEvent(
  token: string,
  eventId: string,
  input: Partial<CreateCalendarEventInput>,
  calendarId = 'primary'
): Promise<GoogleCalendarEvent> {
  const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  const payload: Record<string, unknown> = {};
  if (input.summary !== undefined) payload.summary = input.summary;
  if (input.description !== undefined) payload.description = input.description;
  if (input.location !== undefined) payload.location = input.location;
  if (input.startIso) {
    payload.start = { dateTime: new Date(input.startIso).toISOString(), timeZone };
  }
  if (input.endIso) {
    payload.end = { dateTime: new Date(input.endIso).toISOString(), timeZone };
  }

  return workspaceFetch<GoogleCalendarEvent>(
    `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(calendarId)}/events/${encodeURIComponent(eventId)}`,
    token,
    {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }
  );
}

export async function deleteCalendarEvent(
  token: string,
  eventId: string,
  calendarId = 'primary'
): Promise<void> {
  await workspaceFetch(
    `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(calendarId)}/events/${encodeURIComponent(eventId)}`,
    token,
    {
      method: 'DELETE',
    }
  );
}
