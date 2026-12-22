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
  streamChatMessage,
} from './services/api';
import type { ChatMessage as ChatMessageType, Conversation } from './types/chat';

const STORAGE_KEY = 'novachat_conversations_v1';
const THEME_STORAGE_KEY = 'novachat_theme';

type Theme = 'light' | 'dark';

function loadTheme(): Theme {
  try {
    return localStorage.getItem(THEME_STORAGE_KEY) === 'light' ? 'light' : 'dark';
  } catch {
    return 'dark';
  }
}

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
  const [isWaitingForFirstToken, setIsWaitingForFirstToken] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastFailedPrompt, setLastFailedPrompt] = useState<string | null>(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [modelName, setModelName] = useState<string | null>(null);
  const [geminiConfigured, setGeminiConfigured] = useState<boolean | null>(null);
  const [theme, setTheme] = useState<Theme>(() => loadTheme());

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // Ignore storage errors
    }
  }, [theme]);

  const toggleTheme = () => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  };

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const abortControllerRef = useRef<AbortController | null>(null);

  const activeConversation =
    conversations.find((c) => c.id === activeConversationId) ?? null;
  const messages = activeConversation?.messages ?? [];

  // Find index of last assistant message for the Regenerate button
  let lastAssistantIndex = -1;
  for (let i = messages.length - 1; i >= 0; i -= 1) {
    if (messages[i].role === 'assistant') {
      lastAssistantIndex = i;
      break;
    }
  }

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

  // Cleanup any in-flight stream on unmount
  useEffect(() => {
    return () => {
      abortControllerRef.current?.abort();
    };
  }, []);

  // Auto-scroll to newest content
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, isLoading, messages[messages.length - 1]?.content]);

  const stopGenerating = () => {
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
    setIsLoading(false);
    setIsWaitingForFirstToken(false);
  };

  const handleNewChat = () => {
    stopGenerating();
    setActiveConversationId(null);
    setInput('');
    setError(null);
    setLastFailedPrompt(null);
  };

  const handleSelectConversation = (id: string) => {
    stopGenerating();
    setActiveConversationId(id);
    setError(null);
    setLastFailedPrompt(null);
  };

  const handleRenameConversation = (id: string, title: string) => {
    setConversations((prev) =>
      prev.map((c) => (c.id === id ? { ...c, title } : c)),
    );
  };

  const handleDeleteConversation = (id: string) => {
    if (activeConversationId === id) {
      stopGenerating();
    }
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

  const runStreamForHistory = async (
    targetConversationId: string,
    historyForApi: ChatMessageType[],
    retryLabel: string,
  ) => {
    const controller = new AbortController();
    abortControllerRef.current = controller;

    const assistantId = createId();
    let assistantInserted = false;

    setIsLoading(true);
    setIsWaitingForFirstToken(true);
    setError(null);
    setLastFailedPrompt(null);

    try {
      await streamChatMessage(
        historyForApi.map(({ role, content }) => ({ role, content })),
        {
          signal: controller.signal,
          onChunk: (delta, model) => {
            if (model) setModelName(model);
            setGeminiConfigured(true);

            if (!assistantInserted) {
              assistantInserted = true;
              setIsWaitingForFirstToken(false);
              const now = new Date().toISOString();
              const assistantMessage: ChatMessageType = {
                id: assistantId,
                role: 'assistant',
                content: delta,
                timestamp: now,
              };
              setConversations((prev) =>
                prev.map((c) =>
                  c.id === targetConversationId
                    ? {
                        ...c,
                        messages: [...c.messages, assistantMessage],
                        updatedAt: now,
                      }
                    : c,
                ),
              );
            } else {
              setConversations((prev) =>
                prev.map((c) =>
                  c.id === targetConversationId
                    ? {
                        ...c,
                        messages: c.messages.map((m) =>
                          m.id === assistantId ? { ...m, content: m.content + delta } : m,
                        ),
                      }
                    : c,
                ),
              );
            }
          },
          onDone: (model) => {
            if (model) setModelName(model);
            setGeminiConfigured(true);
          },
        },
      );
    } catch (err) {
      if (controller.signal.aborted) {
        return;
      }
      setError(extractApiErrorMessage(err));
      setLastFailedPrompt(retryLabel);
    } finally {
      if (abortControllerRef.current === controller) {
        abortControllerRef.current = null;
      }
      setIsLoading(false);
      setIsWaitingForFirstToken(false);
    }
  };

  const submitMessage = async (textOverride?: string, isRetry = false) => {
    const text = (textOverride ?? input).trim();
    if (!text || isLoading) return;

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

    await runStreamForHistory(targetConversationId, historyForApi, text);
  };

  const handleEditMessage = async (messageId: string, newContent: string) => {
    if (!activeConversationId || isLoading) return;
    const conv = conversations.find((c) => c.id === activeConversationId);
    if (!conv) return;

    const index = conv.messages.findIndex((m) => m.id === messageId);
    if (index === -1) return;

    const updatedUserMessage: ChatMessageType = {
      ...conv.messages[index],
      content: newContent,
      timestamp: new Date().toISOString(),
    };
    const truncatedHistory = [...conv.messages.slice(0, index), updatedUserMessage];

    setConversations((prev) =>
      prev.map((c) =>
        c.id === activeConversationId
          ? {
              ...c,
              messages: truncatedHistory,
              updatedAt: updatedUserMessage.timestamp,
            }
          : c,
      ),
    );

    await runStreamForHistory(activeConversationId, truncatedHistory, newContent);
  };

  const handleRegenerate = async () => {
    if (!activeConversationId || isLoading) return;
    const conv = conversations.find((c) => c.id === activeConversationId);
    if (!conv || conv.messages.length === 0) return;

    // Remove trailing assistant message(s) so history ends with the last user prompt
    let cutIndex = conv.messages.length;
    while (cutIndex > 0 && conv.messages[cutIndex - 1].role === 'assistant') {
      cutIndex -= 1;
    }
    if (cutIndex === 0) return;

    const historyToKeep = conv.messages.slice(0, cutIndex);
    const lastUserText = historyToKeep[historyToKeep.length - 1].content;

    setConversations((prev) =>
      prev.map((c) =>
        c.id === activeConversationId
          ? {
              ...c,
              messages: historyToKeep,
              updatedAt: new Date().toISOString(),
            }
          : c,
      ),
    );

    await runStreamForHistory(activeConversationId, historyToKeep, lastUserText);
  };

  const handleRetry = () => {
    if (!lastFailedPrompt) return;
    void submitMessage(lastFailedPrompt, true);
  };

  return (
    <div className="flex h-full w-full overflow-hidden bg-slate-50 text-slate-900 transition-colors duration-200 dark:bg-navy-950 dark:text-slate-100">
      <Sidebar
        conversations={conversations}
        activeConversationId={activeConversationId}
        isOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        onNewChat={handleNewChat}
        onSelectConversation={handleSelectConversation}
        onRenameConversation={handleRenameConversation}
        onDeleteConversation={handleDeleteConversation}
        geminiConfigured={geminiConfigured}
      />

      <main className="relative flex min-w-0 flex-1 flex-col bg-[radial-gradient(ellipse_at_top,_rgba(59,130,246,0.08),_transparent_55%)] dark:bg-[radial-gradient(ellipse_at_top,_rgba(37,99,235,0.10),_transparent_55%)]">
        <Header
          title={activeConversation?.title ?? 'New Chat'}
          modelName={modelName}
          hasMessages={messages.length > 0}
          isLoading={isLoading}
          theme={theme}
          onToggleTheme={toggleTheme}
          onOpenSidebar={() => setSidebarOpen(true)}
          onClearConversation={handleClearConversation}
        />

        {/* Message area */}
        <div className="flex flex-1 flex-col overflow-y-auto">
          {messages.length === 0 ? (
            <WelcomeScreen onSelectPrompt={(prompt) => void submitMessage(prompt)} />
          ) : (
            <div className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-5 px-4 py-6">
              {messages.map((message, index) => (
                <ChatMessage
                  key={message.id}
                  message={message}
                  isLastAssistant={index === lastAssistantIndex}
                  isLoading={isLoading}
                  onEditMessage={(id, content) => void handleEditMessage(id, content)}
                  onRegenerate={() => void handleRegenerate()}
                />
              ))}
              {isWaitingForFirstToken && <TypingIndicator />}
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
          onStop={stopGenerating}
          isLoading={isLoading}
        />
      </main>
    </div>
  );
}
