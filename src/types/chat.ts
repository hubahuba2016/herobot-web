export type BotModelId = 'gemini-4-hydrogen' | 'gemini-3.5-flash-lite';

export type ThinkingDepth = 'LOW' | 'MEDIUM' | 'HIGH' | 'XHIGH';

export type ResponseLengthStyle = 'concise' | 'balanced' | 'detailed' | 'exhaustive';

export type ToneStyle =
  | 'warm'
  | 'direct'
  | 'playful'
  | 'formal'
  | 'literary'
  | 'analytical';

export type CreativityStyle =
  | 'factual'
  | 'balanced'
  | 'imaginative'
  | 'experimental';

export type FormattingStyle =
  | 'markdown'
  | 'plain'
  | 'bulleted'
  | 'code-first'
  | 'json';

export interface BotParameters {
  // Model & Reasoning
  model: BotModelId;
  thinkingLevel: ThinkingDepth;
  maxOutputTokens: number; // 0 = Auto (unlimited), otherwise 256..8192
  seed: number | null;
  stopSequences: string[];

  // Sampling & Generation (applied natively on 3.5-flash-lite; behaviorally on 4-hydrogen)
  temperature: number; // 0.0 - 2.0
  topP: number; // 0.1 - 1.0
  topK: number; // 1 - 64

  // Capabilities & Grounding Tools
  enableWorkspaceTools: boolean;
  enableGoogleSearch: boolean;
  enableUrlContext: boolean;

  // Voice, Style & Behavioral Dials
  responseLength: ResponseLengthStyle;
  tone: ToneStyle;
  creativityStyle: CreativityStyle;
  formattingStyle: FormattingStyle;
  empathyLevel: number; // 0 - 100
  humorLevel: number; // 0 - 100
  technicalDepth: number; // 0 - 100
  proactivity: number; // 0 - 100
  language: string;
  contextWindowMessages: number; // 4 - 50

  // Persistent Memory & Custom Guardrails
  customRules: string;
  memoryNotes: string;
}

export type AppTab = 'chat' | 'workspace' | 'personas' | 'publish';

export type ViewportPreset = 'responsive' | '1280x720' | '960x540';

export interface BotPersona {
  id: string;
  name: string;
  role: string;
  description: string;
  avatarUrl?: string;
  accentHex: string;
  systemInstruction: string;
  greeting: string;
  starterPrompts: string[];
  parameters: BotParameters;
  isCustom?: boolean;
}

export type PendingWorkspaceAction =
  | {
      id: string;
      kind: 'create_doc';
      title: string;
      content: string;
      status: 'pending' | 'executed' | 'cancelled';
      resultMessage?: string;
    }
  | {
      id: string;
      kind: 'append_doc';
      documentId: string;
      documentTitle: string;
      content: string;
      status: 'pending' | 'executed' | 'cancelled';
      resultMessage?: string;
    }
  | {
      id: string;
      kind: 'create_event';
      summary: string;
      description?: string;
      location?: string;
      startIso: string;
      endIso: string;
      status: 'pending' | 'executed' | 'cancelled';
      resultMessage?: string;
    }
  | {
      id: string;
      kind: 'delete_event';
      eventId: string;
      summary: string;
      calendarId?: string;
      status: 'pending' | 'executed' | 'cancelled';
      resultMessage?: string;
    };

export interface GroundingSource {
  title: string;
  uri: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'model';
  text: string;
  createdAt: number;
  isError?: boolean;
  proposedAction?: PendingWorkspaceAction;
  groundingSources?: GroundingSource[];
}

export interface ChatThread {
  id: string;
  title: string;
  personaId: string;
  messages: ChatMessage[];
  updatedAt: number;
}

export interface GoogleDocSummary {
  id: string;
  name: string;
  modifiedTime?: string;
  webViewLink?: string;
}

export interface GoogleDocDetail {
  documentId: string;
  title: string;
  text: string;
  endIndex: number;
  revisionId?: string;
}

export interface GoogleCalendarListEntry {
  id: string;
  summary: string;
  primary?: boolean;
  backgroundColor?: string;
  timeZone?: string;
}

export interface GoogleCalendarEvent {
  id: string;
  summary?: string;
  description?: string;
  location?: string;
  htmlLink?: string;
  start?: {
    dateTime?: string;
    date?: string;
    timeZone?: string;
  };
  end?: {
    dateTime?: string;
    date?: string;
    timeZone?: string;
  };
}
