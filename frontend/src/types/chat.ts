export type Role = 'user' | 'assistant';

export interface ChatMessage {
  id: string;
  role: Role;
  content: string;
  timestamp: string;
}

export interface Conversation {
  id: string;
  title: string;
  messages: ChatMessage[];
  updatedAt: string;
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
