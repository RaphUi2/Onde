import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  CornerUpLeft,
  Edit3,
  Hash,
  Megaphone,
  MessageSquare,
  Pin,
  Search,
  Send,
  SmilePlus,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { Avatar } from './Avatar';
import { RichMessageText } from './RichMessageText';
import {
  REACTION_CATALOG,
  type Channel,
  type ChannelMessage,
  type DmMessage,
  type ReactionKey,
  type ReactionsMap,
  type ServerRole,
  type UserPublic,
} from '../types/onde';
import { SCHEMA_LIMITS } from '../lib/validation';

type UnifiedMessage = (ChannelMessage | DmMessage) & {
  replyToId?: string;
  replyToAuthor?: string;
  replyToSnippet?: string;
  isPinned?: boolean;
};

interface MessageStreamProps {
  mode: 'channel' | 'dm';
  channel?: Channel | null;
  dmTarget?: UserPublic | null;
  currentUser: UserPublic;
  currentRole?: ServerRole;
  usersMap: Record<string, UserPublic>;
  messages: UnifiedMessage[];
  loading: boolean;
  showMembers: boolean;
  onToggleMembers: () => void;
  onSendMessage: (content: string, replyTo?: { id: string; authorName: string; snippet: string } | null) => Promise<void>;
  onEditMessage: (messageId: string, content: string) => Promise<void>;
  onDeleteMessage: (messageId: string) => Promise<void>;
  onToggleReaction: (messageId: string, currentReactions: ReactionsMap, key: ReactionKey) => Promise<void>;
  onTogglePin?: (messageId: string, nextPinned: boolean) => Promise<void>;
  onOpenUserProfile: (user: UserPublic) => void;
}

const COMPOSER_EMOJIS = ['👋', '👍', '🔥', '🎉', '❤️', '🚀', '✨', '💡', '🎧', '⚡', '👀', '✅'];

function formatTime(ts?: { toDate?: () => Date }): string {
  if (!ts?.toDate) return '';
  const d = ts.toDate();
  return d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
}

function formatDayLabel(ts?: { toDate?: () => Date }): string {
  if (!ts?.toDate) return '';
  const d = ts.toDate();
  const today = new Date();
  if (d.toDateString() === today.toDateString()) return "Aujourd'hui";
  const yesterday = new Date(today);
  yesterday.setDate(today.getDate() - 1);
  if (d.toDateString() === yesterday.toDateString()) return 'Hier';
  return d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });
}

export function MessageStream({
  mode,
  channel,
  dmTarget,
  currentUser,
  currentRole,
  usersMap,
  messages,
  loading,
  showMembers,
  onToggleMembers,
  onSendMessage,
  onEditMessage,
  onDeleteMessage,
  onToggleReaction,
  onTogglePin,
  onOpenUserProfile,
}: MessageStreamProps) {
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [replyTo, setReplyTo] = useState<{ id: string; authorName: string; snippet: string } | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [pinsOpen, setPinsOpen] = useState(false);
  const [emojiMenuId, setEmojiMenuId] = useState<string | null>(null);
  const [composerEmojiOpen, setComposerEmojiOpen] = useState(false);

  const scrollEndRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLTextAreaElement | null>(null);

  const isStaff = currentRole === 'owner' || currentRole === 'admin' || currentRole === 'moderator';

  const filteredMessages = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return messages;
    return messages.filter(
      (m) =>
        m.content.toLowerCase().includes(q) ||
        m.authorName.toLowerCase().includes(q)
    );
  }, [messages, searchQuery]);

  const pinnedMessages = useMemo(
    () => messages.filter((m) => Boolean(m.isPinned)),
    [messages]
  );

  useEffect(() => {
    setReplyTo(null);
    setEditingId(null);
    setPinsOpen(false);
    setSearchOpen(false);
    setSearchQuery('');
  }, [channel?.id, dmTarget?.uid]);

  useEffect(() => {
    if (!searchQuery) {
      scrollEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages.length, searchQuery]);

  const handleSubmit = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const trimmed = draft.trim();
    if (!trimmed || sending) return;
    setSending(true);
    try {
      await onSendMessage(trimmed, replyTo);
      setDraft('');
      setReplyTo(null);
      setComposerEmojiOpen(false);
    } finally {
      setSending(false);
      inputRef.current?.focus();
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      void handleSubmit();
    }
  };

  const handleSaveEdit = async (msgId: string) => {
    const trimmed = editDraft.trim();
    if (!trimmed) return;
    await onEditMessage(msgId, trimmed);
    setEditingId(null);
    setEditDraft('');
  };

  const title =
    mode === 'channel'
      ? channel?.name || 'salon'
      : dmTarget?.displayName || 'Conversation';

  const subtitle =
    mode === 'channel'
      ? channel?.topic
      : dmTarget
      ? `@${dmTarget.username}${dmTarget.statusText ? ` · ${dmTarget.statusText}` : ''}`
      : undefined;

  return (
    <div className="flex-1 flex flex-col min-w-0 bg-[#0B0D11] relative">
      {/* Top Contextual Header */}
      <header className="h-14 shrink-0 px-4 sm:px-6 border-b border-white/[0.07] flex items-center justify-between gap-4 bg-[#0D1016]">
        <div className="flex items-center gap-2.5 min-w-0">
          {mode === 'channel' ? (
            channel?.type === 'announcement' ? (
              <Megaphone className="w-4.5 h-4.5 text-[#F97316] shrink-0" />
            ) : (
              <Hash className="w-4.5 h-4.5 text-[#8E96A4] shrink-0" />
            )
          ) : dmTarget ? (
            <Avatar
              name={dmTarget.displayName}
              src={dmTarget.avatarUrl}
              accentColor={dmTarget.accentColor}
              size="xs"
              status={dmTarget.status}
            />
          ) : (
            <MessageSquare className="w-4.5 h-4.5 text-[#F97316] shrink-0" />
          )}
          <h1 className="font-display font-semibold text-white text-[15px] truncate">{title}</h1>
          {subtitle && (
            <>
              <span className="hidden sm:inline text-white/20" aria-hidden="true">·</span>
              <p className="hidden sm:block text-xs text-[#8E96A4] truncate">{subtitle}</p>
            </>
          )}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {searchOpen && (
            <div className="relative">
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Filtrer les messages..."
                autoFocus
                className="w-40 sm:w-52 px-3 py-1.5 rounded-lg bg-[#151922] border border-white/10 text-xs text-white placeholder:text-[#6B7280] focus:outline-none focus:border-[#F97316]"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-[#8E96A4] hover:text-white cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          )}

          <button
            type="button"
            onClick={() => setSearchOpen((v) => !v)}
            title="Rechercher dans la conversation"
            className={`p-2 rounded-lg transition-colors cursor-pointer ${
              searchOpen ? 'bg-white/10 text-white' : 'text-[#8E96A4] hover:text-white hover:bg-white/[0.06]'
            }`}
          >
            <Search className="w-4 h-4" />
          </button>

          {mode === 'channel' && (
            <button
              type="button"
              onClick={() => setPinsOpen((v) => !v)}
              title="Messages épinglés"
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-mono transition-colors cursor-pointer ${
                pinsOpen ? 'bg-[#F97316]/15 text-[#FB923C]' : 'text-[#8E96A4] hover:text-white hover:bg-white/[0.06]'
              }`}
            >
              <Pin className="w-3.5 h-3.5" />
              {pinnedMessages.length > 0 && <span className="tabular-nums">{pinnedMessages.length}</span>}
            </button>
          )}

          {mode === 'channel' && (
            <button
              type="button"
              onClick={onToggleMembers}
              title="Afficher ou masquer les membres"
              className={`p-2 rounded-lg transition-colors cursor-pointer ${
                showMembers ? 'bg-white/10 text-white' : 'text-[#8E96A4] hover:text-white hover:bg-white/[0.06]'
              }`}
            >
              <Users className="w-4 h-4" />
            </button>
          )}
        </div>
      </header>

      {/* Pinned Messages Drawer */}
      {pinsOpen && mode === 'channel' && (
        <div className="border-b border-white/[0.08] bg-[#12151C] px-4 sm:px-6 py-3 max-h-60 overflow-y-auto space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-white">Messages épinglés</span>
            <button
              type="button"
              onClick={() => setPinsOpen(false)}
              className="text-xs text-[#8E96A4] hover:text-white cursor-pointer"
            >
              Fermer
            </button>
          </div>
          {pinnedMessages.length === 0 ? (
            <p className="text-xs text-[#8E96A4]">Aucun message épinglé dans ce salon.</p>
          ) : (
            pinnedMessages.map((pm) => (
              <div
                key={pm.id}
                className="p-2.5 rounded-lg bg-[#0B0D11] border border-white/[0.06] flex items-start justify-between gap-3"
              >
                <div className="min-w-0 space-y-0.5">
                  <div className="flex items-center gap-2 text-xs text-[#9CA3AF]">
                    <span className="font-semibold text-white">{pm.authorName}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">{formatTime(pm.createdAt)}</span>
                  </div>
                  <p className="text-xs text-[#D1D5DB] break-words">{pm.content}</p>
                </div>
                {isStaff && onTogglePin && (
                  <button
                    type="button"
                    onClick={() => onTogglePin(pm.id, false)}
                    className="text-xs text-[#8E96A4] hover:text-rose-400 shrink-0 cursor-pointer"
                  >
                    Désépingler
                  </button>
                )}
              </div>
            ))
          )}
        </div>
      )}

      {/* Messages Timeline */}
      <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-5 space-y-1">
        {loading ? (
          <div className="space-y-4 py-4">
            {[1, 2, 3, 4].map((n) => (
              <div key={n} className="flex items-start gap-3 animate-pulse">
                <div className="w-9 h-9 rounded-full bg-white/[0.07] shrink-0" />
                <div className="space-y-2 flex-1 max-w-lg">
                  <div className="h-3.5 w-32 rounded bg-white/[0.07]" />
                  <div className="h-4 w-full rounded bg-white/[0.05]" />
                </div>
              </div>
            ))}
          </div>
        ) : filteredMessages.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center py-12 space-y-3">
            <div className="w-12 h-12 rounded-2xl bg-[#141821] border border-white/[0.08] flex items-center justify-center text-[#F97316]">
              {mode === 'channel' ? <Hash className="w-6 h-6" /> : <MessageSquare className="w-6 h-6" />}
            </div>
            <div className="space-y-1 max-w-sm">
              <h2 className="font-display text-lg font-semibold text-white">
                {searchQuery
                  ? 'Aucun résultat pour cette recherche'
                  : mode === 'channel'
                  ? `Bienvenue dans #${title}`
                  : `Début de votre échange avec ${title}`}
              </h2>
              <p className="text-sm text-[#8E96A4]">
                {searchQuery
                  ? 'Essayez un autre mot-clé.'
                  : 'Envoyez le premier message ci-dessous pour lancer la discussion.'}
              </p>
            </div>
          </div>
        ) : (
          filteredMessages.map((msg, idx) => {
            const prev = idx > 0 ? filteredMessages[idx - 1] : null;
            const prevDate = prev?.createdAt?.toDate ? prev.createdAt.toDate() : null;
            const currDate = msg.createdAt?.toDate ? msg.createdAt.toDate() : null;
            const showDayDivider =
              currDate && (!prevDate || prevDate.toDateString() !== currDate.toDateString());

            const sameAuthor = prev && prev.authorId === msg.authorId && !msg.replyToId && !showDayDivider;
            const withinFiveMin =
              sameAuthor &&
              prevDate &&
              currDate &&
              currDate.getTime() - prevDate.getTime() < 5 * 60 * 1000;

            const authorObj = usersMap[msg.authorId];
            const displayAuthor = authorObj?.displayName || msg.authorName;
            const displayAvatar = authorObj?.avatarUrl || msg.authorAvatar;
            const isAuthor = msg.authorId === currentUser.uid;
            const canDelete = isAuthor || (mode === 'channel' && isStaff);

            const reactionEntries = Object.entries(msg.reactions || {}).filter(
              ([, uids]) => Array.isArray(uids) && uids.length > 0
            ) as Array<[ReactionKey, string[]]>;

            return (
              <React.Fragment key={msg.id}>
                {showDayDivider && (
                  <div className="flex items-center gap-3 py-4">
                    <div className="flex-1 h-px bg-white/[0.07]" />
                    <span className="font-mono text-[11px] text-[#8E96A4]">
                      {formatDayLabel(msg.createdAt)}
                    </span>
                    <div className="flex-1 h-px bg-white/[0.07]" />
                  </div>
                )}

                <div
                  className={`group relative rounded-lg px-2.5 py-1 -mx-2.5 hover:bg-white/[0.03] transition-colors ${
                    withinFiveMin ? 'mt-0.5' : 'mt-3 pt-1.5'
                  } ${msg.isPinned ? 'bg-[#F97316]/[0.04]' : ''}`}
                >
                  {/* Reply Reference */}
                  {msg.replyToId && msg.replyToAuthor && (
                    <div className="flex items-center gap-2 pl-12 pb-1 text-xs text-[#8E96A4]">
                      <CornerUpLeft className="w-3 h-3 text-[#F97316] shrink-0" />
                      <span className="font-medium text-[#D1D5DB]">{msg.replyToAuthor}</span>
                      <span className="truncate max-w-md">{msg.replyToSnippet}</span>
                    </div>
                  )}

                  <div className="flex items-start gap-3">
                    {withinFiveMin ? (
                      <span className="w-9 shrink-0 text-[10px] font-mono text-[#6B7280] opacity-0 group-hover:opacity-100 text-right pr-1 pt-1 tabular-nums select-none">
                        {formatTime(msg.createdAt)}
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() =>
                          authorObj && onOpenUserProfile(authorObj)
                        }
                        className="mt-0.5 shrink-0 cursor-pointer"
                      >
                        <Avatar
                          name={displayAuthor}
                          src={displayAvatar}
                          accentColor={authorObj?.accentColor}
                          size="md"
                        />
                      </button>
                    )}

                    <div className="flex-1 min-w-0">
                      {!withinFiveMin && (
                        <div className="flex items-baseline gap-2 mb-0.5">
                          <button
                            type="button"
                            onClick={() => authorObj && onOpenUserProfile(authorObj)}
                            className="font-semibold text-sm text-white hover:underline cursor-pointer"
                          >
                            {displayAuthor}
                          </button>
                          <span className="font-mono text-[11px] text-[#6B7280] tabular-nums">
                            {formatTime(msg.createdAt)}
                          </span>
                          {msg.editedAt && (
                            <span className="text-[11px] text-[#6B7280]">(modifié)</span>
                          )}
                          {msg.isPinned && (
                            <span className="inline-flex items-center gap-1 text-[11px] text-[#FB923C]">
                              <Pin className="w-3 h-3" /> Épinglé
                            </span>
                          )}
                        </div>
                      )}

                      {editingId === msg.id ? (
                        <div className="space-y-2 py-1">
                          <textarea
                            value={editDraft}
                            onChange={(e) => setEditDraft(e.target.value)}
                            maxLength={SCHEMA_LIMITS.MESSAGE_CONTENT_MAX}
                            rows={2}
                            autoFocus
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' && !e.shiftKey) {
                                e.preventDefault();
                                void handleSaveEdit(msg.id);
                              } else if (e.key === 'Escape') {
                                setEditingId(null);
                              }
                            }}
                            className="w-full rounded-lg bg-[#141821] border border-[#F97316]/60 px-3 py-2 text-sm text-white focus:outline-none resize-none"
                          />
                          <div className="flex items-center gap-2 text-xs">
                            <button
                              type="button"
                              onClick={() => void handleSaveEdit(msg.id)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[#F97316] text-black font-semibold cursor-pointer"
                            >
                              <Check className="w-3 h-3" /> Enregistrer
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingId(null)}
                              className="px-2.5 py-1 rounded bg-white/[0.08] text-[#D1D5DB] cursor-pointer"
                            >
                              Annuler
                            </button>
                          </div>
                        </div>
                      ) : (
                        <RichMessageText content={msg.content} />
                      )}

                      {/* Reactions Row */}
                      {reactionEntries.length > 0 && (
                        <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
                          {reactionEntries.map(([key, uids]) => {
                            const meta = REACTION_CATALOG.find((r) => r.key === key);
                            if (!meta) return null;
                            const reacted = uids.includes(currentUser.uid);
                            return (
                              <button
                                key={key}
                                type="button"
                                onClick={() => onToggleReaction(msg.id, msg.reactions || {}, key)}
                                className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-xs font-mono tabular-nums border transition-colors cursor-pointer ${
                                  reacted
                                    ? 'bg-[#F97316]/15 border-[#F97316]/50 text-[#FDBA74]'
                                    : 'bg-[#141821] border-white/[0.08] text-[#9CA3AF] hover:border-white/20'
                                }`}
                              >
                                <span>{meta.emoji}</span>
                                <span>{uids.length}</span>
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Hover Action Bar */}
                  {editingId !== msg.id && (
                    <div className="absolute -top-3 right-2 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity flex items-center gap-0.5 bg-[#161A23] border border-white/10 rounded-lg p-0.5 shadow-lg z-10">
                      <button
                        type="button"
                        onClick={() => setEmojiMenuId(emojiMenuId === msg.id ? null : msg.id)}
                        title="Réagir"
                        className="p-1.5 rounded text-[#9CA3AF] hover:text-white hover:bg-white/[0.07] cursor-pointer"
                      >
                        <SmilePlus className="w-3.5 h-3.5" />
                      </button>

                      {mode === 'channel' && (
                        <button
                          type="button"
                          onClick={() => {
                            setReplyTo({
                              id: msg.id,
                              authorName: displayAuthor,
                              snippet: msg.content.slice(0, 120),
                            });
                            inputRef.current?.focus();
                          }}
                          title="Répondre"
                          className="p-1.5 rounded text-[#9CA3AF] hover:text-white hover:bg-white/[0.07] cursor-pointer"
                        >
                          <CornerUpLeft className="w-3.5 h-3.5" />
                        </button>
                      )}

                      {isAuthor && (
                        <button
                          type="button"
                          onClick={() => {
                            setEditingId(msg.id);
                            setEditDraft(msg.content);
                          }}
                          title="Modifier"
                          className="p-1.5 rounded text-[#9CA3AF] hover:text-white hover:bg-white/[0.07] cursor-pointer"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                      )}

                      {mode === 'channel' && isStaff && onTogglePin && (
                        <button
                          type="button"
                          onClick={() => onTogglePin(msg.id, !msg.isPinned)}
                          title={msg.isPinned ? 'Désépingler' : 'Épingler'}
                          className={`p-1.5 rounded hover:bg-white/[0.07] cursor-pointer ${
                            msg.isPinned ? 'text-[#FB923C]' : 'text-[#9CA3AF] hover:text-white'
                          }`}
                        >
                          <Pin className="w-3.5 h-3.5" />
                        </button>
                      )}

                      {canDelete && (
                        <button
                          type="button"
                          onClick={() => onDeleteMessage(msg.id)}
                          title="Supprimer"
                          className="p-1.5 rounded text-[#9CA3AF] hover:text-rose-400 hover:bg-white/[0.07] cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}

                      {emojiMenuId === msg.id && (
                        <div className="absolute right-0 top-8 bg-[#161A23] border border-white/10 rounded-lg p-1.5 flex items-center gap-1 shadow-xl z-20">
                          {REACTION_CATALOG.map((r) => (
                            <button
                              key={r.key}
                              type="button"
                              title={r.label}
                              onClick={() => {
                                void onToggleReaction(msg.id, msg.reactions || {}, r.key);
                                setEmojiMenuId(null);
                              }}
                              className="w-7 h-7 rounded hover:bg-white/10 flex items-center justify-center text-sm cursor-pointer"
                            >
                              {r.emoji}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </React.Fragment>
            );
          })
        )}
        <div ref={scrollEndRef} />
      </div>

      {/* Composer */}
      <div className="shrink-0 px-4 sm:px-6 pb-5 pt-2">
        {replyTo && (
          <div className="mb-1.5 px-3 py-1.5 rounded-lg bg-[#141821] border border-white/[0.08] flex items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2 min-w-0">
              <CornerUpLeft className="w-3.5 h-3.5 text-[#F97316] shrink-0" />
              <span className="text-[#9CA3AF]">Réponse à</span>
              <span className="font-semibold text-white">{replyTo.authorName}</span>
              <span className="text-[#6B7280] truncate">{replyTo.snippet}</span>
            </div>
            <button
              type="button"
              onClick={() => setReplyTo(null)}
              className="text-[#8E96A4] hover:text-white cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        <form
          onSubmit={handleSubmit}
          className="relative flex items-end gap-2 rounded-xl bg-[#141821] border border-white/[0.09] focus-within:border-[#F97316]/60 px-3 py-2 transition-colors"
        >
          <div className="relative">
            <button
              type="button"
              onClick={() => setComposerEmojiOpen((v) => !v)}
              title="Insérer un emoji"
              className="p-2 rounded-lg text-[#8E96A4] hover:text-white hover:bg-white/[0.06] cursor-pointer"
            >
              <SmilePlus className="w-4.5 h-4.5" />
            </button>
            {composerEmojiOpen && (
              <div className="absolute bottom-12 left-0 w-56 bg-[#161A23] border border-white/10 rounded-xl p-2 grid grid-cols-6 gap-1 shadow-2xl z-20">
                {COMPOSER_EMOJIS.map((em) => (
                  <button
                    key={em}
                    type="button"
                    onClick={() => {
                      setDraft((prev) => (prev + em).slice(0, SCHEMA_LIMITS.MESSAGE_CONTENT_MAX));
                      setComposerEmojiOpen(false);
                      inputRef.current?.focus();
                    }}
                    className="h-8 rounded hover:bg-white/10 flex items-center justify-center text-base cursor-pointer"
                  >
                    {em}
                  </button>
                ))}
              </div>
            )}
          </div>

          <textarea
            ref={inputRef}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={handleKeyDown}
            rows={1}
            maxLength={SCHEMA_LIMITS.MESSAGE_CONTENT_MAX}
            placeholder={
              mode === 'channel'
                ? `Écrire dans #${title}...`
                : `Message à ${title}...`
            }
            className="flex-1 bg-transparent text-sm text-white placeholder:text-[#6B7280] focus:outline-none resize-none max-h-36 py-2 leading-relaxed"
          />

          {draft.length > 1600 && (
            <span className="font-mono text-[11px] text-[#8E96A4] tabular-nums pb-2">
              {draft.length}/{SCHEMA_LIMITS.MESSAGE_CONTENT_MAX}
            </span>
          )}

          <button
            type="submit"
            disabled={!draft.trim() || sending}
            title="Envoyer"
            className="p-2 rounded-lg bg-[#F97316] hover:bg-[#FB923C] text-[#0B0D11] disabled:opacity-35 disabled:hover:bg-[#F97316] transition-colors cursor-pointer shrink-0"
          >
            <Send className="w-4 h-4" />
          </button>
        </form>
      </div>
    </div>
  );
}
