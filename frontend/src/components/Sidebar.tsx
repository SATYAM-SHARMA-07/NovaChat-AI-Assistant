import { useEffect, useRef, useState, type RefObject } from 'react';
import {
  Check,
  MessageSquare,
  Pencil,
  Pin,
  PinOff,
  Plus,
  Search,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import type { Conversation } from '../types/chat';

interface SidebarProps {
  conversations: Conversation[];
  activeConversationId: string | null;
  isOpen: boolean;
  searchInputRef?: RefObject<HTMLInputElement>;
  onClose: () => void;
  onNewChat: () => void;
  onSelectConversation: (id: string) => void;
  onRenameConversation: (id: string, title: string) => void;
  onTogglePinConversation: (id: string) => void;
  onDeleteConversation: (id: string) => void;
  geminiConfigured: boolean | null;
}

export function Sidebar({
  conversations,
  activeConversationId,
  isOpen,
  searchInputRef,
  onClose,
  onNewChat,
  onSelectConversation,
  onRenameConversation,
  onTogglePinConversation,
  onDeleteConversation,
  geminiConfigured,
}: SidebarProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftTitle, setDraftTitle] = useState('');
  const editInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (editingId && editInputRef.current) {
      editInputRef.current.focus();
      editInputRef.current.select();
    }
  }, [editingId]);

  const trimmedQuery = searchQuery.trim().toLowerCase();
  const filteredConversations = trimmedQuery
    ? conversations.filter(
        (conv) =>
          conv.title.toLowerCase().includes(trimmedQuery) ||
          conv.messages.some((m) => m.content.toLowerCase().includes(trimmedQuery)),
      )
    : conversations;

  const pinnedConversations = filteredConversations.filter((c) => Boolean(c.pinned));
  const recentConversations = filteredConversations.filter((c) => !c.pinned);

  const commitRename = () => {
    if (!editingId) return;
    const cleaned = draftTitle.trim();
    if (cleaned) {
      onRenameConversation(editingId, cleaned);
    }
    setEditingId(null);
  };

  const renderConversationRow = (conv: Conversation) => {
    const isActive = conv.id === activeConversationId;
    const isEditing = editingId === conv.id;
    const isPinned = Boolean(conv.pinned);

    return (
      <div
        key={conv.id}
        className={`group flex items-center gap-1 rounded-xl px-2.5 py-2 text-sm transition-colors ${
          isActive
            ? 'bg-accent-50 text-slate-900 ring-1 ring-accent-500/25 dark:bg-navy-800 dark:text-white dark:ring-navy-600/70'
            : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-navy-850 dark:hover:text-white'
        }`}
      >
        {isEditing ? (
          <>
            <input
              ref={editInputRef}
              type="text"
              value={draftTitle}
              onChange={(e) => setDraftTitle(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  commitRename();
                } else if (e.key === 'Escape') {
                  setEditingId(null);
                }
              }}
              onBlur={commitRename}
              maxLength={80}
              aria-label="Rename conversation"
              className="min-w-0 flex-1 rounded bg-white px-2 py-0.5 text-xs text-slate-900 ring-1 ring-accent-500/60 focus:outline-none dark:bg-navy-950 dark:text-white dark:ring-accent-500/50"
            />
            <button
              type="button"
              onMouseDown={(e) => {
                e.preventDefault();
                commitRename();
              }}
              className="rounded-md p-1 text-emerald-600 hover:bg-slate-200 dark:text-emerald-400 dark:hover:bg-navy-700"
              aria-label="Save name"
            >
              <Check className="h-3.5 w-3.5" />
            </button>
          </>
        ) : (
          <>
            <button
              type="button"
              onClick={() => {
                onSelectConversation(conv.id);
                onClose();
              }}
              className="flex min-w-0 flex-1 items-center gap-2 text-left"
            >
              {isPinned ? (
                <Pin className="h-3.5 w-3.5 shrink-0 text-accent-600 dark:text-accent-400" />
              ) : (
                <MessageSquare
                  className={`h-4 w-4 shrink-0 ${
                    isActive
                      ? 'text-accent-600 dark:text-accent-400'
                      : 'text-slate-400 group-hover:text-slate-600 dark:text-slate-500 dark:group-hover:text-slate-400'
                  }`}
                />
              )}
              <span className="truncate">{conv.title}</span>
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onTogglePinConversation(conv.id);
              }}
              className="rounded-md p-1 text-slate-400 opacity-0 transition-all hover:bg-slate-200 hover:text-accent-600 focus:opacity-100 group-hover:opacity-100 dark:text-slate-500 dark:hover:bg-navy-700 dark:hover:text-accent-400"
              aria-label={isPinned ? `Unpin ${conv.title}` : `Pin ${conv.title}`}
              title={isPinned ? 'Unpin' : 'Pin'}
            >
              {isPinned ? <PinOff className="h-3.5 w-3.5" /> : <Pin className="h-3.5 w-3.5" />}
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setEditingId(conv.id);
                setDraftTitle(conv.title);
              }}
              className="rounded-md p-1 text-slate-400 opacity-0 transition-all hover:bg-slate-200 hover:text-slate-900 focus:opacity-100 group-hover:opacity-100 dark:text-slate-500 dark:hover:bg-navy-700 dark:hover:text-slate-100"
              aria-label={`Rename conversation ${conv.title}`}
              title="Rename"
            >
              <Pencil className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onDeleteConversation(conv.id);
              }}
              className="rounded-md p-1 text-slate-400 opacity-0 transition-all hover:bg-slate-200 hover:text-red-500 focus:opacity-100 group-hover:opacity-100 dark:text-slate-500 dark:hover:bg-navy-700 dark:hover:text-red-400"
              aria-label={`Delete conversation ${conv.title}`}
              title="Delete"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </>
        )}
      </div>
    );
  };

  return (
    <>
      {/* Mobile overlay */}
      <div
        className={`fixed inset-0 z-30 bg-slate-900/40 backdrop-blur-sm transition-opacity duration-200 dark:bg-black/60 lg:hidden ${
          isOpen ? 'opacity-100' : 'pointer-events-none opacity-0'
        }`}
        onClick={onClose}
        aria-hidden="true"
      />

      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-72 flex-col border-r border-slate-200 bg-white/95 backdrop-blur-md transition-all duration-200 ease-out dark:border-navy-700/70 dark:bg-navy-900/95 lg:static lg:translate-x-0 ${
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
              <h1 className="text-base font-semibold tracking-tight text-slate-900 dark:text-white">NovaChat</h1>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">AI Assistant</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-navy-800 dark:hover:text-white lg:hidden"
            aria-label="Close sidebar"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* New Chat button */}
        <div className="px-3 pb-2.5">
          <button
            type="button"
            onClick={() => {
              onNewChat();
              onClose();
            }}
            title="New Chat (Ctrl+Shift+O)"
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-accent-500/30 bg-accent-50 px-3.5 py-2.5 text-sm font-medium text-accent-700 transition-all hover:border-accent-500/50 hover:bg-accent-100 active:scale-[0.98] dark:bg-accent-600/15 dark:text-accent-400 dark:hover:border-accent-400/50 dark:hover:bg-accent-600/25 dark:hover:text-white"
          >
            <Plus className="h-4 w-4" />
            <span>New Chat</span>
          </button>
        </div>

        {/* Search input */}
        {conversations.length > 0 && (
          <div className="px-3 pb-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400 dark:text-slate-500" />
              <input
                ref={searchInputRef}
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search chats..."
                aria-label="Search conversations"
                className="w-full rounded-lg border border-slate-200 bg-slate-50 py-1.5 pl-8 pr-14 text-xs text-slate-800 placeholder-slate-400 transition-colors focus:border-accent-500/60 focus:outline-none dark:border-navy-700/70 dark:bg-navy-950/60 dark:text-slate-200 dark:placeholder-slate-500"
              />
              {searchQuery ? (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-0.5 text-slate-400 hover:text-slate-700 dark:text-slate-500 dark:hover:text-slate-200"
                  aria-label="Clear search"
                >
                  <X className="h-3 w-3" />
                </button>
              ) : (
                <kbd className="pointer-events-none absolute right-2 top-1/2 hidden -translate-y-1/2 rounded border border-slate-200 bg-white px-1 py-0.5 font-mono text-[9px] text-slate-400 dark:border-navy-700 dark:bg-navy-900 dark:text-slate-500 sm:inline-block">
                  Ctrl K
                </kbd>
              )}
            </div>
          </div>
        )}

        {/* Conversation list */}
        <div className="flex-1 overflow-y-auto px-3 py-1">
          {conversations.length === 0 ? (
            <div className="px-2 py-8 text-center">
              <p className="text-xs text-slate-500">No conversations yet.</p>
              <p className="mt-1 text-[11px] text-slate-400 dark:text-slate-600">
                Start chatting to build your history.
              </p>
            </div>
          ) : filteredConversations.length === 0 ? (
            <div className="px-2 py-8 text-center">
              <p className="text-xs text-slate-500">No matching chats.</p>
            </div>
          ) : (
            <div className="space-y-3">
              {pinnedConversations.length > 0 && (
                <div className="space-y-1">
                  <p className="px-2 pb-1 pt-2 text-[11px] font-medium uppercase tracking-wider text-slate-400 dark:text-slate-500">
                    Pinned
                  </p>
                  {pinnedConversations.map(renderConversationRow)}
                </div>
              )}

              {recentConversations.length > 0 && (
                <div className="space-y-1">
                  <p className="px-2 pb-1 pt-1 text-[11px] font-medium uppercase tracking-wider text-slate-400 dark:text-slate-500">
                    {trimmedQuery ? 'Matches' : 'Recent'}
                  </p>
                  {recentConversations.map(renderConversationRow)}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer status */}
        <div className="border-t border-slate-200 px-4 py-3 dark:border-navy-700/60">
          <div className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-400">
            <span
              className={`h-2 w-2 rounded-full ${
                geminiConfigured === true
                  ? 'bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.5)] dark:bg-emerald-400 dark:shadow-[0_0_8px_rgba(52,211,153,0.6)]'
                  : geminiConfigured === false
                    ? 'bg-amber-400'
                    : 'bg-slate-400 dark:bg-slate-500'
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
          <p className="mt-1 text-[11px] text-slate-400 dark:text-slate-500">Powered by FastAPI &amp; Gemini</p>
        </div>
      </aside>
    </>
  );
}
