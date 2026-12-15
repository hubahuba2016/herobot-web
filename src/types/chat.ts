export type ThinkingDepth = 'LOW' | 'MEDIUM' | 'HIGH';

export type AppTab = 'chat' | 'personas' | 'publish';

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
  isCustom?: boolean;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'model';
  text: string;
  createdAt: number;
  isError?: boolean;
}

export interface ChatThread {
  id: string;
  title: string;
  personaId: string;
  messages: ChatMessage[];
  updatedAt: number;
}
