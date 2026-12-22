import { useEffect, useRef, useState, type ReactNode } from 'react';
import ReactMarkdown from 'react-markdown';
import rehypeHighlight from 'rehype-highlight';
import remarkGfm from 'remark-gfm';
import {
  Check,
  Copy,
  Pencil,
  RotateCcw,
  Sparkles,
  User,
  X,
} from 'lucide-react';
import type { ChatMessage as ChatMessageType } from '../types/chat';

interface ChatMessageProps {
  message: ChatMessageType;
  isLastAssistant?: boolean;
  isLoading?: boolean;
  isStreaming?: boolean;
  onEditMessage?: (id: string, newContent: string) => void;
  onRegenerate?: () => void;
}

function extractText(node: ReactNode): string {
  if (typeof node === 'string' || typeof node === 'number') {
    return String(node);
  }
  if (Array.isArray(node)) {
    return node.map(extractText).join('');
  }
  if (node && typeof node === 'object' && 'props' in node) {
    return extractText((node as { props?: { children?: ReactNode } }).props?.children);
  }
  return '';
}

interface CodeBlockProps {
  language?: string;
  children: ReactNode;
}

function CodeBlock({ language, children }: CodeBlockProps) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      const code = extractText(children).replace(/\n$/, '');
      await navigator.clipboard.writeText(code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard API may be unavailable in some contexts
    }
  };

  return (
    <div className="my-3 overflow-hidden rounded-xl border border-navy-700/80 bg-navy-950">
      <div className="flex items-center justify-between border-b border-navy-800 bg-navy-900/90 px-3.5 py-1.5">
        <span className="font-mono text-[11px] uppercase tracking-wider text-slate-400">
          {language || 'code'}
        </span>
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] text-slate-400 transition-colors hover:bg-navy-800 hover:text-white"
        >
          {copied ? (
            <>
              <Check className="h-3 w-3 text-emerald-400 animate-check-pop" />
              <span className="text-emerald-400">Copied</span>
            </>
          ) : (
            <>
              <Copy className="h-3 w-3" />
              <span>Copy</span>
            </>
          )}
        </button>
      </div>
      <pre className="overflow-x-auto p-3.5 font-mono text-[13px] leading-relaxed text-slate-200">
        {children}
      </pre>
    </div>
  );
}

function formatTime(iso: string): string {
  try {
    return new Date(iso).toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
}

function countWords(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).length;
}

function formatDuration(ms: number): string {
  if (ms < 1000) return `${Math.max(1, Math.round(ms))}ms`;
  return `${(ms / 1000).toFixed(1)}s`;
}

export function ChatMessage({
  message,
  isLastAssistant = false,
  isLoading = false,
  isStreaming = false,
  onEditMessage,
  onRegenerate,
}: ChatMessageProps) {
  const isUser = message.role === 'user';
  const [copiedResponse, setCopiedResponse] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [draft, setDraft] = useState(message.content);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (isEditing && textareaRef.current) {
      textareaRef.current.focus();
      textareaRef.current.style.height = 'auto';
      textareaRef.current.style.height = `${Math.min(textareaRef.current.scrollHeight, 200)}px`;
    }
  }, [isEditing, draft]);

  const handleCopyMessage = async () => {
    try {
      await navigator.clipboard.writeText(message.content);
      setCopiedResponse(true);
      window.setTimeout(() => setCopiedResponse(false), 1800);
    } catch {
      // Clipboard API may be unavailable
    }
  };

  const handleSaveEdit = () => {
    const trimmed = draft.trim();
    if (!trimmed || !onEditMessage) return;
    setIsEditing(false);
    onEditMessage(message.id, trimmed);
  };

  const handleCancelEdit = () => {
    setDraft(message.content);
    setIsEditing(false);
  };

  return (
    <div
      className={`group flex w-full gap-3 animate-fade-in-up ${
        isUser ? 'justify-end' : 'justify-start'
      }`}
    >
      {!isUser && (
        <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-accent-500 to-accent-700 shadow-md shadow-accent-700/25">
          <Sparkles className="h-4 w-4 text-white" />
        </div>
      )}

      <div
        className={`flex max-w-[85%] flex-col sm:max-w-[78%] ${
          isUser ? 'items-end' : 'items-start'
        }`}
      >
        {isUser && isEditing ? (
          <div className="w-full min-w-[260px] rounded-2xl border border-accent-500/50 bg-white p-3 shadow-lg dark:bg-navy-900 sm:min-w-[360px]">
            <textarea
              ref={textareaRef}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  handleSaveEdit();
                } else if (e.key === 'Escape') {
                  handleCancelEdit();
                }
              }}
              className="w-full resize-none bg-transparent text-sm leading-relaxed text-slate-900 focus:outline-none dark:text-slate-100"
              rows={2}
              aria-label="Edit message"
            />
            <div className="mt-2 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={handleCancelEdit}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:border-navy-700 dark:text-slate-300 dark:hover:bg-navy-800 dark:hover:text-white"
              >
                <X className="h-3 w-3" />
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSaveEdit}
                disabled={!draft.trim()}
                className="inline-flex items-center gap-1 rounded-lg bg-accent-600 px-2.5 py-1 text-xs font-medium text-white transition-colors hover:bg-accent-500 disabled:opacity-50"
              >
                Save &amp; Send
              </button>
            </div>
          </div>
        ) : (
          <div
            className={`rounded-2xl px-4 py-3 text-sm leading-relaxed shadow-sm ${
              isUser
                ? 'rounded-br-md bg-gradient-to-br from-accent-600 to-accent-700 text-white shadow-accent-600/20 dark:shadow-accent-950/40'
                : 'rounded-bl-md border border-slate-200 bg-white text-slate-900 dark:border-navy-700/70 dark:bg-navy-900/90 dark:text-slate-100'
            }`}
          >
            {isUser ? (
              <p className="whitespace-pre-wrap break-words text-[0.9375rem]">{message.content}</p>
            ) : (
              <div className="markdown-body">
                <ReactMarkdown
                  remarkPlugins={[remarkGfm]}
                  rehypePlugins={[rehypeHighlight]}
                  components={{
                    pre({ children }: { children?: ReactNode }) {
                      return <>{children}</>;
                    },
                    code({ className, children, ...props }) {
                      const match = /language-(\w+)/.exec(className || '');
                      const isHljs = className?.includes('hljs');
                      const rawText = extractText(children);
                      const isBlock = Boolean(match) || Boolean(isHljs) || rawText.includes('\n');

                      if (isBlock) {
                        return (
                          <CodeBlock language={match?.[1]}>
                            <code className={className} {...props}>
                              {children}
                            </code>
                          </CodeBlock>
                        );
                      }

                      return (
                        <code className={className} {...props}>
                          {children}
                        </code>
                      );
                    },
                    a({ href, children }) {
                      return (
                        <a href={href} target="_blank" rel="noopener noreferrer">
                          {children}
                        </a>
                      );
                    },
                  }}
                >
                  {message.content}
                </ReactMarkdown>
                {isStreaming && (
                  <span className="streaming-cursor" aria-hidden="true" />
                )}
              </div>
            )}
          </div>
        )}

        {/* Timestamp & quick actions */}
        <div
          className={`mt-1 flex items-center gap-2 px-1 text-[10px] text-slate-400 dark:text-slate-500 ${
            isUser ? 'flex-row-reverse' : 'flex-row'
          }`}
        >
          <span>{formatTime(message.timestamp)}</span>

          {!isUser && message.content && (
            <span className="text-[10px] text-slate-400/90 dark:text-slate-500">
              &middot; {countWords(message.content)} {countWords(message.content) === 1 ? 'word' : 'words'}
              {typeof message.responseTimeMs === 'number'
                ? ` · ${formatDuration(message.responseTimeMs)}`
                : ''}
            </span>
          )}

          {!isEditing && message.content && (
            <div className="flex items-center gap-0.5 opacity-100 transition-opacity sm:opacity-0 sm:group-hover:opacity-100 sm:focus-within:opacity-100">
              <button
                type="button"
                onClick={handleCopyMessage}
                className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] text-slate-500 transition-colors hover:bg-slate-200 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-navy-800 dark:hover:text-slate-100"
                title={isUser ? 'Copy message' : 'Copy response'}
                aria-label={isUser ? 'Copy message' : 'Copy response'}
              >
                {copiedResponse ? (
                  <Check className="h-3 w-3 text-emerald-500 dark:text-emerald-400 animate-check-pop" />
                ) : (
                  <Copy className="h-3 w-3" />
                )}
              </button>

              {isUser && onEditMessage && !isLoading && (
                <button
                  type="button"
                  onClick={() => {
                    setDraft(message.content);
                    setIsEditing(true);
                  }}
                  className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] text-slate-500 transition-colors hover:bg-slate-200 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-navy-800 dark:hover:text-slate-100"
                  title="Edit & resend"
                  aria-label="Edit message"
                >
                  <Pencil className="h-3 w-3" />
                </button>
              )}

              {!isUser && isLastAssistant && onRegenerate && !isLoading && (
                <button
                  type="button"
                  onClick={onRegenerate}
                  className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] text-slate-500 transition-colors hover:bg-slate-200 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-navy-800 dark:hover:text-slate-100"
                  title="Regenerate response"
                  aria-label="Regenerate response"
                >
                  <RotateCcw className="h-3 w-3" />
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      {isUser && (
        <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-slate-100 text-slate-600 dark:border-navy-700 dark:bg-navy-800 dark:text-slate-300">
          <User className="h-4 w-4" />
        </div>
      )}
    </div>
  );
}
