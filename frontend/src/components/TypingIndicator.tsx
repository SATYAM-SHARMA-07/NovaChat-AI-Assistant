import { Sparkles } from 'lucide-react';

export function TypingIndicator() {
  return (
    <div className="flex w-full justify-start gap-3 animate-fade-in-up" aria-label="AI is typing">
      <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-accent-500 to-accent-700 shadow-md shadow-accent-700/25">
        <Sparkles className="h-4 w-4 text-white" />
      </div>
      <div className="flex items-center gap-1.5 rounded-2xl rounded-bl-md border border-navy-700/70 bg-navy-900/90 px-4 py-3.5">
        <span
          className="h-2 w-2 rounded-full bg-accent-400 animate-pulse-dot"
          style={{ animationDelay: '-0.32s' }}
        />
        <span
          className="h-2 w-2 rounded-full bg-accent-400 animate-pulse-dot"
          style={{ animationDelay: '-0.16s' }}
        />
        <span className="h-2 w-2 rounded-full bg-accent-400 animate-pulse-dot" />
      </div>
    </div>
  );
}
