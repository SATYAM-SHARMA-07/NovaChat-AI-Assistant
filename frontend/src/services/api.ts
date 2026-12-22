import axios, { AxiosError } from 'axios';
import type {
  ApiMessagePayload,
  ChatApiRequest,
  ChatApiResponse,
  HealthApiResponse,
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

export async function checkBackendHealth(): Promise<HealthApiResponse> {
  const { data } = await apiClient.get<HealthApiResponse>('/api/health');
  return data;
}
