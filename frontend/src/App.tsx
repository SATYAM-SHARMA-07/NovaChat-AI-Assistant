import { useEffect, useRef, useState } from 'react';
import { ChatInput } from './components/ChatInput';
import { ChatMessage } from './components/ChatMessage';
import { ErrorBanner } from './components/ErrorBanner';
import { Header } from './components/Header';
import { Sidebar } from './components/Sidebar';
import { TypingIndicator } from './components/TypingIndicator';
import { WelcomeScreen } from './components/WelcomeScreen';
import {
  checkBackendHealth,
  extractApiErrorMessage,
  sendChatMessage,
} from './services/api';
import type { ChatMessage as ChatMessageType, Conversation } from './types/chat';

const STORAGE_KEY = 'novachat_conversations_v1';

function createId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function deriveTitle(firstMessage: string): string {
  const cleaned = firstMessage.trim().replace(/\s+/g, ' ');
  return cleaned.length > 40 ? `${cleaned.slice(0, 40)}...` : cleaned;
}

function loadConversations(): Conversation[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export default function App() {
  const [conversations, setConversations] = useState<Conversation[]>(() => loadConversations());
  const [activeConversationId, setActiveConversationId] = useState<string | null>(() => {
    const loaded = loadConversations();
    return loaded.length > 0 ? loaded[0].id : null;
  });
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastFailedPrompt, setLastFailedPrompt] = useState<string | null>(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [modelName, setModelName] = useState<string | null>(null);
  const [geminiConfigured, setGeminiConfigured] = useState<boolean | null>(null);

  const messagesEndRef = useRef<HTMLDivElement>(null);

  const activeConversation =
    conversations.find((c) => c.id === activeConversationId) ?? null;
  const messages = activeConversation?.messages ?? [];

  // Persist conversations to localStorage
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(conversations));
    } catch {
      // Ignore storage quota errors
    }
  }, [conversations]);

  // Check backend health once on mount
  useEffect(() => {
    let cancelled = false;
    checkBackendHealth()
      .then((health) => {
        if (cancelled) return;
        setModelName(health.model);
        setGeminiConfigured(health.gemini_configured);
      })
      .catch(() => {
        if (cancelled) return;
        setGeminiConfigured(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // Auto-scroll to newest message
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, isLoading]);

  const handleNewChat = () => {
    setActiveConversationId(null);
    setInput('');
    setError(null);
    setLastFailedPrompt(null);
  };

  const handleSelectConversation = (id: string) => {
    setActiveConversationId(id);
    setError(null);
    setLastFailedPrompt(null);
  };

  const handleDeleteConversation = (id: string) => {
    setConversations((prev) => {
      const next = prev.filter((c) => c.id !== id);
      if (activeConversationId === id) {
        setActiveConversationId(next.length > 0 ? next[0].id : null);
        setError(null);
        setLastFailedPrompt(null);
      }
      return next;
    });
  };

  const handleClearConversation = () => {
    if (!activeConversationId) return;
    handleDeleteConversation(activeConversationId);
  };

  const submitMessage = async (textOverride?: string, isRetry = false) => {
    const text = (textOverride ?? input).trim();
    if (!text || isLoading) return;

    setError(null);
    setLastFailedPrompt(null);
    if (!textOverride) {
      setInput('');
    }

    const now = new Date().toISOString();
    const userMessage: ChatMessageType = {
      id: createId(),
      role: 'user',
      content: text,
      timestamp: now,
    };

    let targetConversationId = activeConversationId;
    let historyForApi: ChatMessageType[];

    if (!targetConversationId) {
      targetConversationId = createId();
      const newConversation: Conversation = {
        id: targetConversationId,
        title: deriveTitle(text),
        messages: [userMessage],
        updatedAt: now,
      };
      historyForApi = [userMessage];
      setActiveConversationId(targetConversationId);
      setConversations((prev) => [newConversation, ...prev]);
    } else {
      const existing = conversations.find((c) => c.id === targetConversationId);
      const baseMessages = existing ? existing.messages : [];
      historyForApi = isRetry ? baseMessages : [...baseMessages, userMessage];

      if (!isRetry) {
        setConversations((prev) =>
          prev.map((c) =>
            c.id === targetConversationId
              ? {
                  ...c,
                  messages: [...c.messages, userMessage],
                  updatedAt: now,
                }
              : c,
          ),
        );
      }
    }

    setIsLoading(true);
    try {
      const response = await sendChatMessage(
        historyForApi.map(({ role, content }) => ({ role, content })),
      );
      const assistantMessage: ChatMessageType = {
        id: createId(),
        role: 'assistant',
        content: response.reply,
        timestamp: new Date().toISOString(),
      };

      setModelName(response.model);
      setGeminiConfigured(true);
      setConversations((prev) =>
        prev.map((c) =>
          c.id === targetConversationId
            ? {
                ...c,
                messages: [...c.messages, assistantMessage],
                updatedAt: assistantMessage.timestamp,
              }
            : c,
        ),
      );
    } catch (err) {
      setError(extractApiErrorMessage(err));
      setLastFailedPrompt(text);
    } finally {
      setIsLoading(false);
    }
  };

  const handleRetry = () => {
    if (!lastFailedPrompt) return;
    void submitMessage(lastFailedPrompt, true);
  };

  return (
    <div className="flex h-full w-full overflow-hidden bg-navy-950 text-slate-100">
      <Sidebar
        conversations={conversations}
        activeConversationId={activeConversationId}
        isOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        onNewChat={handleNewChat}
        onSelectConversation={handleSelectConversation}
        onDeleteConversation={handleDeleteConversation}
        geminiConfigured={geminiConfigured}
      />

      <main className="relative flex min-w-0 flex-1 flex-col bg-[radial-gradient(ellipse_at_top,_rgba(37,99,235,0.10),_transparent_55%)]">
        <Header
          title={activeConversation?.title ?? 'New Chat'}
          modelName={modelName}
          hasMessages={messages.length > 0}
          isLoading={isLoading}
          onOpenSidebar={() => setSidebarOpen(true)}
          onClearConversation={handleClearConversation}
        />

        {/* Message area */}
        <div className="flex flex-1 flex-col overflow-y-auto">
          {messages.length === 0 ? (
            <WelcomeScreen onSelectPrompt={(prompt) => void submitMessage(prompt)} />
          ) : (
            <div className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-5 px-4 py-6">
              {messages.map((message) => (
                <ChatMessage key={message.id} message={message} />
              ))}
              {isLoading && <TypingIndicator />}
              {error && (
                <ErrorBanner
                  message={error}
                  onRetry={lastFailedPrompt ? handleRetry : undefined}
                  onDismiss={() => setError(null)}
                />
              )}
              <div ref={messagesEndRef} className="h-2 shrink-0" />
            </div>
          )}

          {messages.length === 0 && error && (
            <div className="px-4 pb-4">
              <ErrorBanner message={error} onDismiss={() => setError(null)} />
            </div>
          )}
        </div>

        <ChatInput
          value={input}
          onChange={setInput}
          onSend={() => void submitMessage()}
          isLoading={isLoading}
        />
      </main>
    </div>
  );
}
