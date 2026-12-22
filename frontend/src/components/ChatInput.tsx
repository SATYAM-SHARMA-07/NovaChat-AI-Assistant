import { useEffect, useRef, type FormEvent, type KeyboardEvent } from 'react';
import { ArrowUp, Square } from 'lucide-react';

interface ChatInputProps {
  value: string;
  onChange: (value: string) => void;
  onSend: () => void;
  onStop: () => void;
  isLoading: boolean;
}

export function ChatInput({ value, onChange, onSend, onStop, isLoading }: ChatInputProps) {
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 180)}px`;
  }, [value]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (isLoading) {
      onStop();
      return;
    }
    if (!value.trim()) return;
    onSend();
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      if (!value.trim() || isLoading) return;
      onSend();
    }
  };

  const canSend = value.trim().length > 0 && !isLoading;

  return (
    <div className="shrink-0 border-t border-slate-200/80 bg-gradient-to-t from-slate-50 via-slate-50/95 to-slate-50/80 px-4 pb-4 pt-3 backdrop-blur-md transition-colors duration-200 dark:border-navy-800/70 dark:from-navy-950 dark:via-navy-950/95 dark:to-navy-950/80">
      <form
        onSubmit={handleSubmit}
        className="mx-auto flex w-full max-w-3xl items-end gap-2 rounded-2xl border border-slate-200 bg-white p-2 pl-4 shadow-lg shadow-slate-200/60 transition-colors focus-within:border-accent-500/60 focus-within:ring-1 focus-within:ring-accent-500/20 dark:border-navy-700/80 dark:bg-navy-900/90 dark:shadow-xl dark:shadow-black/25 dark:focus-within:ring-accent-500/25"
      >
        <textarea
          ref={textareaRef}
          rows={1}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Message NovaChat..."
          disabled={isLoading}
          className="max-h-44 flex-1 resize-none bg-transparent py-2 text-sm leading-relaxed text-slate-900 placeholder-slate-400 focus:outline-none disabled:opacity-60 dark:text-slate-100 dark:placeholder-slate-500"
          aria-label="Message input"
        />
        {isLoading ? (
          <button
            type="button"
            onClick={onStop}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-slate-100 text-slate-700 transition-all hover:border-red-300 hover:bg-red-50 hover:text-red-600 active:scale-95 dark:border-navy-600 dark:bg-navy-800 dark:text-slate-100 dark:hover:border-red-500/50 dark:hover:bg-red-500/20 dark:hover:text-red-200"
            aria-label="Stop generating"
            title="Stop generating"
          >
            <Square className="h-3.5 w-3.5 fill-current" />
          </button>
        ) : (
          <button
            type="submit"
            disabled={!canSend}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-accent-600 text-white shadow-md shadow-accent-600/30 transition-all hover:bg-accent-500 active:scale-95 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-400 disabled:shadow-none dark:disabled:bg-navy-800 dark:disabled:text-slate-500"
            aria-label="Send message"
            title="Send message (Enter)"
          >
            <ArrowUp className="h-4 w-4 stroke-[2.5]" />
          </button>
        )}
      </form>
      <p className="mx-auto mt-2 max-w-3xl text-center text-[11px] text-slate-400 dark:text-slate-500">
        Press <kbd className="rounded bg-slate-200/80 px-1.5 py-0.5 font-mono text-[10px] text-slate-600 dark:bg-navy-800 dark:text-slate-400">Enter</kbd> to send &middot;{' '}
        <kbd className="rounded bg-slate-200/80 px-1.5 py-0.5 font-mono text-[10px] text-slate-600 dark:bg-navy-800 dark:text-slate-400">Shift + Enter</kbd> for a new line
      </p>
    </div>
  );
}
