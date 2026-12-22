import { MessageSquare, Plus, Sparkles, Trash2, X } from 'lucide-react';
import type { Conversation } from '../types/chat';

interface SidebarProps {
  conversations: Conversation[];
  activeConversationId: string | null;
  isOpen: boolean;
  onClose: () => void;
  onNewChat: () => void;
  onSelectConversation: (id: string) => void;
  onDeleteConversation: (id: string) => void;
  geminiConfigured: boolean | null;
}

export function Sidebar({
  conversations,
  activeConversationId,
  isOpen,
  onClose,
  onNewChat,
  onSelectConversation,
  onDeleteConversation,
  geminiConfigured,
}: SidebarProps) {
  return (
    <>
      {/* Mobile overlay */}
      <div
        className={`fixed inset-0 z-30 bg-black/60 backdrop-blur-sm transition-opacity duration-200 lg:hidden ${
          isOpen ? 'opacity-100' : 'pointer-events-none opacity-0'
        }`}
        onClick={onClose}
        aria-hidden="true"
      />

      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-72 flex-col border-r border-navy-700/70 bg-navy-900/95 backdrop-blur-md transition-transform duration-200 ease-out lg:static lg:translate-x-0 ${
          isOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
        aria-label="Chat navigation"
      >
        {/* Brand header */}
        <div className="flex items-center justify-between px-4 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-accent-500 to-accent-700 shadow-lg shadow-accent-600/25">
              <Sparkles className="h-5 w-5 text-white" />
            </div>
            <div>
              <h1 className="text-base font-semibold tracking-tight text-white">NovaChat</h1>
              <p className="text-[11px] text-slate-400">AI Assistant</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-navy-800 hover:text-white lg:hidden"
            aria-label="Close sidebar"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* New Chat button */}
        <div className="px-3 pb-3">
          <button
            type="button"
            onClick={() => {
              onNewChat();
              onClose();
            }}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-accent-500/30 bg-accent-600/15 px-3.5 py-2.5 text-sm font-medium text-accent-400 transition-all hover:border-accent-400/50 hover:bg-accent-600/25 hover:text-white active:scale-[0.98]"
          >
            <Plus className="h-4 w-4" />
            <span>New Chat</span>
          </button>
        </div>

        {/* Conversation list */}
        <div className="flex-1 overflow-y-auto px-3 py-1">
          {conversations.length === 0 ? (
            <div className="px-2 py-8 text-center">
              <p className="text-xs text-slate-500">No conversations yet.</p>
              <p className="mt-1 text-[11px] text-slate-600">
                Start chatting to build your history.
              </p>
            </div>
          ) : (
            <div className="space-y-1">
              <p className="px-2 pb-1.5 pt-2 text-[11px] font-medium uppercase tracking-wider text-slate-500">
                Recent
              </p>
              {conversations.map((conv) => {
                const isActive = conv.id === activeConversationId;
                return (
                  <div
                    key={conv.id}
                    className={`group flex items-center gap-2 rounded-xl px-2.5 py-2 text-sm transition-colors ${
                      isActive
                        ? 'bg-navy-800 text-white ring-1 ring-navy-600/70'
                        : 'text-slate-300 hover:bg-navy-850 hover:text-white'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        onSelectConversation(conv.id);
                        onClose();
                      }}
                      className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
                    >
                      <MessageSquare
                        className={`h-4 w-4 shrink-0 ${
                          isActive ? 'text-accent-400' : 'text-slate-500 group-hover:text-slate-400'
                        }`}
                      />
                      <span className="truncate">{conv.title}</span>
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onDeleteConversation(conv.id);
                      }}
                      className="rounded-md p-1 text-slate-500 opacity-0 transition-all hover:bg-navy-700 hover:text-red-400 focus:opacity-100 group-hover:opacity-100"
                      aria-label={`Delete conversation ${conv.title}`}
                      title="Delete conversation"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Footer status */}
        <div className="border-t border-navy-700/60 px-4 py-3">
          <div className="flex items-center gap-2 text-xs text-slate-400">
            <span
              className={`h-2 w-2 rounded-full ${
                geminiConfigured === true
                  ? 'bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.6)]'
                  : geminiConfigured === false
                    ? 'bg-amber-400'
                    : 'bg-slate-500'
              }`}
            />
            <span className="truncate">
              {geminiConfigured === true
                ? 'API Connected'
                : geminiConfigured === false
                  ? 'API Key Needed'
                  : 'Checking Backend...'}
            </span>
          </div>
          <p className="mt-1 text-[11px] text-slate-500">Powered by FastAPI &amp; Gemini</p>
        </div>
      </aside>
    </>
  );
}
