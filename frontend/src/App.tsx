import { useCallback, useEffect, useRef, useState, type MouseEvent as ReactMouseEvent } from 'react';
import { ArrowDown } from 'lucide-react';
import { ChatInput } from './components/ChatInput';
import { ChatMessage } from './components/ChatMessage';
import { ErrorBanner } from './components/ErrorBanner';
import { Header } from './components/Header';
import { Sidebar } from './components/Sidebar';
import { TypingIndicator } from './components/TypingIndicator';
import { WaterDropletBackground } from './components/WaterDropletBackground';
import { WelcomeScreen } from './components/WelcomeScreen';
import {
  checkBackendHealth,
  extractApiErrorMessage,
  generateConversationTitle,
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
  const [showScrollToBottom, setShowScrollToBottom] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const abortControllerRef = useRef<AbortController | null>(null);

  const activeConversation =
    conversations.find((c) => c.id === activeConversationId) ?? null;
  const messages = activeConversation?.messages ?? [];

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

  const toggleTheme = (event?: ReactMouseEvent<HTMLButtonElement>) => {
    const nextTheme: Theme = theme === 'dark' ? 'light' : 'dark';
    const doc = document as Document & {
      startViewTransition?: (cb: () => void) => { ready: Promise<void> };
    };
    const prefersReducedMotion = window.matchMedia?.(
      '(prefers-reduced-motion: reduce)',
    ).matches;

    if (!doc.startViewTransition || prefersReducedMotion) {
      setTheme(nextTheme);
      return;
    }

    const x = event ? event.clientX : window.innerWidth - 40;
    const y = event ? event.clientY : 28;
    const endRadius = Math.hypot(
      Math.max(x, window.innerWidth - x),
      Math.max(y, window.innerHeight - y),
    );

    const transition = doc.startViewTransition(() => {
      document.documentElement.classList.toggle('dark', nextTheme === 'dark');
      setTheme(nextTheme);
    });

    transition.ready
      .then(() => {
        document.documentElement.animate(
          {
            clipPath: [
              `circle(0px at ${x}px ${y}px)`,
              `circle(${endRadius}px at ${x}px ${y}px)`,
            ],
          },
          {
            duration: 480,
            easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
            pseudoElement: '::view-transition-new(root)',
          },
        );
      })
      .catch(() => {
        // Ignore aborted view transitions
      });
  };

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

  const stopGenerating = useCallback(() => {
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
    setIsLoading(false);
    setIsWaitingForFirstToken(false);
  }, []);

  const handleNewChat = useCallback(() => {
    stopGenerating();
    setActiveConversationId(null);
    setInput('');
    setError(null);
    setLastFailedPrompt(null);
    setShowScrollToBottom(false);
  }, [stopGenerating]);

  // Global keyboard shortcuts: Ctrl/Cmd+K (search chats), Ctrl/Cmd+Shift+O (new chat)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const mod = e.ctrlKey || e.metaKey;
      if (!mod) return;

      if (e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSidebarOpen(true);
        window.setTimeout(() => {
          searchInputRef.current?.focus();
          searchInputRef.current?.select();
        }, 40);
      } else if (e.shiftKey && e.key.toLowerCase() === 'o') {
        e.preventDefault();
        handleNewChat();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleNewChat]);

  const handleScroll = () => {
    const el = scrollContainerRef.current;
    if (!el) return;
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    setShowScrollToBottom(distanceFromBottom > 120);
  };

  const scrollToBottom = (behavior: ScrollBehavior = 'smooth') => {
    messagesEndRef.current?.scrollIntoView({ behavior });
  };

  // Auto-scroll to newest content when already near bottom
  useEffect(() => {
    if (!showScrollToBottom) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages.length, isLoading, messages[messages.length - 1]?.content, showScrollToBottom]);

  const handleSelectConversation = (id: string) => {
    stopGenerating();
    setActiveConversationId(id);
    setError(null);
    setLastFailedPrompt(null);
    setShowScrollToBottom(false);
  };

  const handleRenameConversation = (id: string, title: string) => {
    setConversations((prev) =>
      prev.map((c) => (c.id === id ? { ...c, title, titleGenerated: true } : c)),
    );
  };

  const handleTogglePinConversation = (id: string) => {
    setConversations((prev) =>
      prev.map((c) => (c.id === id ? { ...c, pinned: !c.pinned } : c)),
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

  const maybeGenerateSmartTitle = (conversationId: string, firstMessage: string) => {
    void generateConversationTitle(firstMessage)
      .then((smartTitle) => {
        if (!smartTitle) return;
        setConversations((prev) =>
          prev.map((c) =>
            c.id === conversationId && !c.titleGenerated
              ? { ...c, title: smartTitle, titleGenerated: true }
              : c,
          ),
        );
      })
      .catch(() => {
        // Keep the fallback derived title silently if smart title generation fails
      });
  };

  const runStreamForHistory = async (
    targetConversationId: string,
    historyForApi: ChatMessageType[],
    retryLabel: string,
  ) => {
    const controller = new AbortController();
    abortControllerRef.current = controller;

    const assistantId = createId();
    const startTime = performance.now();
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
            const elapsedMs = Math.round(performance.now() - startTime);
            setConversations((prev) =>
              prev.map((c) =>
                c.id === targetConversationId
                  ? {
                      ...c,
                      messages: c.messages.map((m) =>
                        m.id === assistantId ? { ...m, responseTimeMs: elapsedMs } : m,
                      ),
                    }
                  : c,
              ),
            );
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
    let isNewConversation = false;

    if (!targetConversationId) {
      isNewConversation = true;
      targetConversationId = createId();
      const newConversation: Conversation = {
        id: targetConversationId,
        title: deriveTitle(text),
        messages: [userMessage],
        updatedAt: now,
        pinned: false,
        titleGenerated: false,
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

    setShowScrollToBottom(false);
    if (isNewConversation) {
      maybeGenerateSmartTitle(targetConversationId, text);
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
        searchInputRef={searchInputRef}
        onClose={() => setSidebarOpen(false)}
        onNewChat={handleNewChat}
        onSelectConversation={handleSelectConversation}
        onRenameConversation={handleRenameConversation}
        onTogglePinConversation={handleTogglePinConversation}
        onDeleteConversation={handleDeleteConversation}
        geminiConfigured={geminiConfigured}
      />

      <main className="relative flex min-w-0 flex-1 flex-col overflow-hidden bg-[radial-gradient(ellipse_at_top,_rgba(59,130,246,0.08),_transparent_55%)] dark:bg-[radial-gradient(ellipse_at_top,_rgba(37,99,235,0.10),_transparent_55%)]">
        <WaterDropletBackground />

        <div className="relative z-10 flex min-h-0 flex-1 flex-col">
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
        <div
          ref={scrollContainerRef}
          onScroll={handleScroll}
          className="flex flex-1 flex-col overflow-y-auto"
        >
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
                  isStreaming={isLoading && index === lastAssistantIndex}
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

        {/* Floating scroll-to-bottom button */}
        {showScrollToBottom && messages.length > 0 && (
          <button
            type="button"
            onClick={() => scrollToBottom('smooth')}
            aria-label="Scroll to bottom"
            title="Scroll to bottom"
            className="absolute bottom-28 left-1/2 z-20 flex h-9 w-9 -translate-x-1/2 items-center justify-center rounded-full border border-slate-200 bg-white/95 text-slate-600 shadow-lg backdrop-blur-sm transition-all hover:border-accent-400 hover:text-accent-600 active:scale-95 dark:border-navy-700 dark:bg-navy-900/95 dark:text-slate-300 dark:hover:border-accent-500/60 dark:hover:text-white animate-fade-in-up"
          >
            <ArrowDown className="h-4 w-4" />
          </button>
        )}

        <ChatInput
          value={input}
          onChange={setInput}
          onSend={() => void submitMessage()}
          onStop={stopGenerating}
          isLoading={isLoading}
        />
        </div>
      </main>
    </div>
  );
}
