export type Role = 'user' | 'assistant';

export interface ChatMessage {
  id: string;
  role: Role;
  content: string;
  timestamp: string;
  responseTimeMs?: number;
}

export interface Conversation {
  id: string;
  title: string;
  messages: ChatMessage[];
  updatedAt: string;
  pinned?: boolean;
  titleGenerated?: boolean;
}

export interface ApiMessagePayload {
  role: Role;
  content: string;
}

export interface ChatApiRequest {
  messages: ApiMessagePayload[];
}

export interface ChatApiResponse {
  reply: string;
  model: string;
}

export interface HealthApiResponse {
  status: string;
  model: string;
  gemini_configured: boolean;
}

export interface TitleApiResponse {
  title: string;
}
