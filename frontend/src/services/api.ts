import axios, { AxiosError } from 'axios';
import type {
  ApiMessagePayload,
  ChatApiRequest,
  ChatApiResponse,
  HealthApiResponse,
  TitleApiResponse,
} from '../types/chat';

const rawBaseUrl = import.meta.env.VITE_API_URL?.trim() || '';
const baseURL = rawBaseUrl.replace(/\/+$/, '');

const apiClient = axios.create({
  baseURL,
  timeout: 65000,
  headers: {
    'Content-Type': 'application/json',
  },
});

interface FastAPIErrorBody {
  detail?: string | Array<{ msg?: string }>;
}

export function extractApiErrorMessage(error: unknown): string {
  if (axios.isAxiosError(error)) {
    const axiosErr = error as AxiosError<FastAPIErrorBody>;

    if (axiosErr.code === 'ECONNABORTED') {
      return 'The request timed out while waiting for the AI response. Please try again.';
    }

    if (!axiosErr.response) {
      return 'Unable to connect to the backend server. Make sure FastAPI is running on port 8000.';
    }

    const detail = axiosErr.response.data?.detail;
    if (typeof detail === 'string' && detail.trim()) {
      return detail;
    }
    if (Array.isArray(detail) && detail.length > 0 && detail[0]?.msg) {
      return detail[0].msg;
    }

    return `Request failed with status ${axiosErr.response.status}. Please try again.`;
  }

  if (error instanceof Error && error.message) {
    return error.message;
  }

  return 'An unexpected error occurred. Please try again.';
}

export async function sendChatMessage(
  messages: ApiMessagePayload[],
): Promise<ChatApiResponse> {
  const payload: ChatApiRequest = { messages };
  const { data } = await apiClient.post<ChatApiResponse>('/api/chat', payload);
  return data;
}

export interface StreamHandlers {
  onChunk: (delta: string, model: string) => void;
  onDone: (model?: string) => void;
  signal?: AbortSignal;
}

interface SsePayload {
  delta?: string;
  model?: string;
  done?: boolean;
  error?: string;
}

export async function streamChatMessage(
  messages: ApiMessagePayload[],
  handlers: StreamHandlers,
): Promise<void> {
  const response = await fetch(`${baseURL}/api/chat/stream`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ messages } satisfies ChatApiRequest),
    signal: handlers.signal,
  });

  if (!response.ok) {
    let message = `Request failed with status ${response.status}. Please try again.`;
    try {
      const body = (await response.json()) as FastAPIErrorBody;
      if (typeof body.detail === 'string' && body.detail.trim()) {
        message = body.detail;
      }
    } catch {
      // Ignore JSON parse errors on non-JSON error bodies
    }
    throw new Error(message);
  }

  if (!response.body) {
    throw new Error('Streaming is not supported in this browser.');
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let lastModel: string | undefined;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;

    buffer += decoder.decode(value, { stream: true });
    const events = buffer.split('\n\n');
    buffer = events.pop() ?? '';

    for (const rawEvent of events) {
      const lines = rawEvent.split('\n');
      for (const line of lines) {
        if (!line.startsWith('data:')) continue;
        const jsonStr = line.slice(5).trim();
        if (!jsonStr) continue;

        let parsed: SsePayload;
        try {
          parsed = JSON.parse(jsonStr) as SsePayload;
        } catch {
          continue;
        }

        if (parsed.error) {
          throw new Error(parsed.error);
        }
        if (parsed.model) {
          lastModel = parsed.model;
        }
        if (parsed.delta) {
          handlers.onChunk(parsed.delta, parsed.model ?? lastModel ?? '');
        }
        if (parsed.done) {
          handlers.onDone(parsed.model ?? lastModel);
          return;
        }
      }
    }
  }

  handlers.onDone(lastModel);
}

export async function checkBackendHealth(): Promise<HealthApiResponse> {
  const { data } = await apiClient.get<HealthApiResponse>('/api/health');
  return data;
}

export async function generateConversationTitle(message: string): Promise<string> {
  const { data } = await apiClient.post<TitleApiResponse>('/api/title', { message });
  return data.title;
}
