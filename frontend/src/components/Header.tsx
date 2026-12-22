import { Menu, Trash2 } from 'lucide-react';

interface HeaderProps {
  title: string;
  modelName: string | null;
  hasMessages: boolean;
  isLoading: boolean;
  onOpenSidebar: () => void;
  onClearConversation: () => void;
}

export function Header({
  title,
  modelName,
  hasMessages,
  isLoading,
  onOpenSidebar,
  onClearConversation,
}: HeaderProps) {
  return (
    <header className="flex h-14 shrink-0 items-center justify-between border-b border-navy-800/80 bg-navy-950/80 px-4 backdrop-blur-md">
      <div className="flex min-w-0 items-center gap-3">
        <button
          type="button"
          onClick={onOpenSidebar}
          className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-navy-800 hover:text-white lg:hidden"
          aria-label="Open sidebar"
        >
          <Menu className="h-5 w-5" />
        </button>
        <div className="flex min-w-0 items-center gap-2.5">
          <h2 className="truncate text-sm font-medium text-slate-100">{title}</h2>
          {modelName && (
            <span className="hidden rounded-full border border-navy-700 bg-navy-900 px-2.5 py-0.5 text-[11px] font-medium text-slate-400 sm:inline-flex">
              {modelName}
            </span>
          )}
        </div>
      </div>

      {hasMessages && (
        <button
          type="button"
          onClick={onClearConversation}
          disabled={isLoading}
          className="inline-flex items-center gap-1.5 rounded-lg border border-navy-700/80 bg-navy-900/70 px-3 py-1.5 text-xs font-medium text-slate-300 transition-colors hover:border-red-500/40 hover:bg-red-500/10 hover:text-red-300 disabled:cursor-not-allowed disabled:opacity-50"
          title="Clear conversation"
        >
          <Trash2 className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Clear chat</span>
        </button>
      )}
    </header>
  );
}
