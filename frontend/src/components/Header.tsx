import { type MouseEvent } from 'react';
import { Menu, Moon, Sun, Trash2 } from 'lucide-react';

interface HeaderProps {
  title: string;
  modelName: string | null;
  hasMessages: boolean;
  isLoading: boolean;
  theme: 'light' | 'dark';
  onToggleTheme: (event?: MouseEvent<HTMLButtonElement>) => void;
  onOpenSidebar: () => void;
  onClearConversation: () => void;
}

export function Header({
  title,
  modelName,
  hasMessages,
  isLoading,
  theme,
  onToggleTheme,
  onOpenSidebar,
  onClearConversation,
}: HeaderProps) {
  const isDark = theme === 'dark';

  return (
    <header className="flex h-14 shrink-0 items-center justify-between border-b border-slate-200 bg-white/80 px-4 backdrop-blur-md transition-colors duration-200 dark:border-navy-800/80 dark:bg-navy-950/80">
      <div className="flex min-w-0 items-center gap-3">
        <button
          type="button"
          onClick={onOpenSidebar}
          className="rounded-lg p-1.5 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-navy-800 dark:hover:text-white lg:hidden"
          aria-label="Open sidebar"
        >
          <Menu className="h-5 w-5" />
        </button>
        <div className="flex min-w-0 items-center gap-2.5">
          <h2 className="truncate text-sm font-medium text-slate-900 dark:text-slate-100">{title}</h2>
          {modelName && (
            <span className="hidden rounded-full border border-slate-200 bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium text-slate-600 dark:border-navy-700 dark:bg-navy-900 dark:text-slate-400 sm:inline-flex">
              {modelName}
            </span>
          )}
        </div>
      </div>

      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={(e) => onToggleTheme(e)}
          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition-all hover:scale-105 hover:border-slate-300 hover:bg-slate-100 hover:text-slate-900 active:scale-95 dark:border-navy-700/80 dark:bg-navy-900/70 dark:text-slate-300 dark:hover:border-accent-500/40 dark:hover:bg-navy-800 dark:hover:text-amber-300"
          aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
          title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
        >
          {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
        </button>

        {hasMessages && (
          <button
            type="button"
            onClick={onClearConversation}
            disabled={isLoading}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-600 transition-colors hover:border-red-300 hover:bg-red-50 hover:text-red-600 disabled:cursor-not-allowed disabled:opacity-50 dark:border-navy-700/80 dark:bg-navy-900/70 dark:text-slate-300 dark:hover:border-red-500/40 dark:hover:bg-red-500/10 dark:hover:text-red-300"
            title="Clear conversation"
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Clear chat</span>
          </button>
        )}
      </div>
    </header>
  );
}
