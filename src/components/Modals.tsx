import React, { useState } from 'react';
import { Copy, Check, KeyRound, LogOut, MessageSquare, Shield, Trash2, UserMinus, X } from 'lucide-react';
import { Avatar } from './Avatar';
import { SERVER_COLORS } from '../lib/ondeService';
import { SCHEMA_LIMITS } from '../lib/validation';
import type { ChannelType, Server, ServerMember, ServerRole, UserPublic, UserStatus } from '../types/onde';

const CREST_OPTIONS = [
  { label: 'Aucun', url: '' },
  { label: 'Studio', url: '/src/assets/images/server_crest_design_1797027375225.jpg' },
  { label: 'Système', url: '/src/assets/images/server_crest_code_1797027372652.jpg' },
  { label: 'Nocturne', url: '/src/assets/images/server_crest_gaming_1797027373558.jpg' },
];

export function CreateServerModal({
  onClose,
  onCreate,
  onJoinCode,
}: {
  onClose: () => void;
  onCreate: (data: {
    name: string;
    description: string;
    isPublic: boolean;
    bannerColor: string;
    iconUrl?: string;
  }) => Promise<void>;
  onJoinCode: (code: string) => Promise<string | null>;
}) {
  const [tab, setTab] = useState<'create' | 'join'>('create');
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [isPublic, setIsPublic] = useState(true);
  const [bannerColor, setBannerColor] = useState(SERVER_COLORS[0]);
  const [iconUrl, setIconUrl] = useState('');
  const [inviteCode, setInviteCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (name.trim().length < 2) {
      setError('Le nom doit contenir au moins 2 caractères.');
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      await onCreate({
        name,
        description,
        isPublic,
        bannerColor,
        iconUrl: iconUrl || undefined,
      });
      onClose();
    } catch {
      setError('Impossible de créer cet espace.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleJoin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inviteCode.trim()) return;
    setSubmitting(true);
    setError(null);
    try {
      const errMsg = await onJoinCode(inviteCode);
      if (errMsg) {
        setError(errMsg);
      } else {
        onClose();
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-2xl bg-[#12151C] border border-white/10 overflow-hidden shadow-2xl">
        <div className="px-6 py-4 border-b border-white/[0.07] flex items-center justify-between">
          <h2 className="font-display text-lg font-semibold text-white">
            {tab === 'create' ? 'Créer un espace' : 'Rejoindre par invitation'}
          </h2>
          <button onClick={onClose} className="text-[#8E96A4] hover:text-white cursor-pointer">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="px-6 pt-4">
          <div className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-[#0B0D11]">
            <button
              type="button"
              onClick={() => {
                setTab('create');
                setError(null);
              }}
              className={`py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                tab === 'create' ? 'bg-[#1D222D] text-white' : 'text-[#8E96A4] hover:text-white'
              }`}
            >
              Nouvel espace
            </button>
            <button
              type="button"
              onClick={() => {
                setTab('join');
                setError(null);
              }}
              className={`py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                tab === 'join' ? 'bg-[#1D222D] text-white' : 'text-[#8E96A4] hover:text-white'
              }`}
            >
              Code d’invitation
            </button>
          </div>
        </div>

        {tab === 'create' ? (
          <form onSubmit={handleCreate} className="p-6 space-y-4">
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-[#D1D5DB]">Nom de l’espace</label>
              <input
                type="text"
                required
                maxLength={SCHEMA_LIMITS.SERVER_NAME_MAX}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="ex. Studio Graphique"
                className="w-full px-3.5 py-2.5 rounded-lg bg-[#0B0D11] border border-white/10 text-sm text-white focus:outline-none focus:border-[#F97316]"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-[#D1D5DB]">Description</label>
              <textarea
                rows={2}
                maxLength={SCHEMA_LIMITS.SERVER_DESC_MAX}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Sujet de la communauté..."
                className="w-full px-3.5 py-2 rounded-lg bg-[#0B0D11] border border-white/10 text-sm text-white focus:outline-none focus:border-[#F97316] resize-none"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-[#D1D5DB]">Emblème & couleur</label>
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  {SERVER_COLORS.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setBannerColor(c)}
                      className={`w-6 h-6 rounded-full cursor-pointer transition-transform ${
                        bannerColor === c ? 'ring-2 ring-white ring-offset-2 ring-offset-[#12151C] scale-110' : ''
                      }`}
                      style={{ backgroundColor: c }}
                    />
                  ))}
                </div>
                <select
                  value={iconUrl}
                  onChange={(e) => setIconUrl(e.target.value)}
                  className="px-2.5 py-1.5 rounded-lg bg-[#0B0D11] border border-white/10 text-xs text-white focus:outline-none"
                >
                  {CREST_OPTIONS.map((opt) => (
                    <option key={opt.label} value={opt.url}>
                      Blason : {opt.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <label className="flex items-center justify-between gap-3 p-3 rounded-lg bg-[#0B0D11] border border-white/[0.07] cursor-pointer">
              <div>
                <p className="text-sm font-medium text-white">Espace public</p>
                <p className="text-xs text-[#8E96A4]">Visible dans la page Découverte</p>
              </div>
              <input
                type="checkbox"
                checked={isPublic}
                onChange={(e) => setIsPublic(e.target.checked)}
                className="w-4 h-4 accent-[#F97316]"
              />
            </label>

            {error && <p className="text-xs text-rose-400">{error}</p>}

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-lg text-sm text-[#9CA3AF] hover:text-white cursor-pointer"
              >
                Annuler
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="px-5 py-2 rounded-lg bg-[#F97316] hover:bg-[#FB923C] text-[#0B0D11] font-semibold text-sm cursor-pointer disabled:opacity-60"
              >
                {submitting ? 'Création...' : 'Créer'}
              </button>
            </div>
          </form>
        ) : (
          <form onSubmit={handleJoin} className="p-6 space-y-4">
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-[#D1D5DB]">Code d’invitation</label>
              <div className="relative">
                <KeyRound className="w-4 h-4 text-[#8E96A4] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  required
                  maxLength={SCHEMA_LIMITS.INVITE_CODE_MAX}
                  value={inviteCode}
                  onChange={(e) => setInviteCode(e.target.value.toUpperCase())}
                  placeholder="ONDE-XXXXXX"
                  className="w-full pl-10 pr-3.5 py-2.5 rounded-lg bg-[#0B0D11] border border-white/10 font-mono text-sm text-white focus:outline-none focus:border-[#F97316]"
                />
              </div>
            </div>
            {error && <p className="text-xs text-rose-400">{error}</p>}
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-lg text-sm text-[#9CA3AF] hover:text-white cursor-pointer"
              >
                Annuler
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="px-5 py-2 rounded-lg bg-[#F97316] hover:bg-[#FB923C] text-[#0B0D11] font-semibold text-sm cursor-pointer disabled:opacity-60"
              >
                {submitting ? 'Vérification...' : 'Rejoindre'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}

export function CreateChannelModal({
  onClose,
  onCreate,
}: {
  onClose: () => void;
  onCreate: (data: { name: string; topic: string; type: ChannelType; category: string }) => Promise<void>;
}) {
  const [name, setName] = useState('');
  const [topic, setTopic] = useState('');
  const [type, setType] = useState<ChannelType>('text');
  const [category, setCategory] = useState('Salons textuels');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setSubmitting(true);
    try {
      await onCreate({ name, topic, type, category });
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-2xl bg-[#12151C] border border-white/10 overflow-hidden shadow-2xl">
        <div className="px-6 py-4 border-b border-white/[0.07] flex items-center justify-between">
          <h2 className="font-display text-lg font-semibold text-white">Créer un salon</h2>
          <button onClick={onClose} className="text-[#8E96A4] hover:text-white cursor-pointer">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-[#D1D5DB]">Type de salon</label>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  { id: 'text', label: 'Textuel' },
                  { id: 'voice', label: 'Vocal' },
                  { id: 'announcement', label: 'Annonces' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    setType(opt.id);
                    setCategory(opt.id === 'voice' ? 'Salons vocaux' : 'Salons textuels');
                  }}
                  className={`py-2 px-3 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                    type === opt.id
                      ? 'bg-[#F97316]/15 border-[#F97316] text-white'
                      : 'bg-[#0B0D11] border-white/10 text-[#9CA3AF] hover:text-white'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-[#D1D5DB]">Nom du salon</label>
            <input
              type="text"
              required
              maxLength={SCHEMA_LIMITS.CHANNEL_NAME_MAX}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={type === 'voice' ? 'ex. Studio Écoute' : 'ex. ressources-design'}
              className="w-full px-3.5 py-2.5 rounded-lg bg-[#0B0D11] border border-white/10 text-sm text-white focus:outline-none focus:border-[#F97316]"
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-[#D1D5DB]">Catégorie</label>
            <input
              type="text"
              required
              maxLength={SCHEMA_LIMITS.CHANNEL_CATEGORY_MAX}
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full px-3.5 py-2 rounded-lg bg-[#0B0D11] border border-white/10 text-sm text-white focus:outline-none focus:border-[#F97316]"
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-[#D1D5DB]">Sujet (optionnel)</label>
            <input
              type="text"
              maxLength={SCHEMA_LIMITS.CHANNEL_TOPIC_MAX}
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              placeholder="Décrivez le thème de ce salon"
              className="w-full px-3.5 py-2 rounded-lg bg-[#0B0D11] border border-white/10 text-sm text-white focus:outline-none focus:border-[#F97316]"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg text-sm text-[#9CA3AF] hover:text-white cursor-pointer"
            >
              Annuler
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2 rounded-lg bg-[#F97316] hover:bg-[#FB923C] text-[#0B0D11] font-semibold text-sm cursor-pointer disabled:opacity-60"
            >
              {submitting ? 'Création...' : 'Créer le salon'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export function ServerSettingsModal({
  server,
  isOwner,
  onClose,
  onSave,
  onDelete,
}: {
  server: Server;
  isOwner: boolean;
  onClose: () => void;
  onSave: (updates: { name: string; description: string; isPublic: boolean; bannerColor: string }) => Promise<void>;
  onDelete: () => Promise<void>;
}) {
  const [name, setName] = useState(server.name);
  const [description, setDescription] = useState(server.description);
  const [isPublic, setIsPublic] = useState(server.isPublic);
  const [bannerColor, setBannerColor] = useState(server.bannerColor);
  const [copied, setCopied] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [saving, setSaving] = useState(false);

  const copyInvite = () => {
    void navigator.clipboard.writeText(server.inviteCode);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isOwner) return;
    setSaving(true);
    try {
      await onSave({ name, description, isPublic, bannerColor });
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-2xl bg-[#12151C] border border-white/10 overflow-hidden shadow-2xl">
        <div className="px-6 py-4 border-b border-white/[0.07] flex items-center justify-between">
          <h2 className="font-display text-lg font-semibold text-white">Paramètres de l’espace</h2>
          <button onClick={onClose} className="text-[#8E96A4] hover:text-white cursor-pointer">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          {/* Invite Code Share Box */}
          <div className="p-3.5 rounded-xl bg-[#0B0D11] border border-white/[0.08] flex items-center justify-between gap-3">
            <div>
              <p className="text-xs text-[#8E96A4]">Code d’invitation</p>
              <p className="font-mono text-base font-semibold text-white">{server.inviteCode}</p>
            </div>
            <button
              type="button"
              onClick={copyInvite}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 text-xs font-medium text-white cursor-pointer"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copied ? 'Copié' : 'Copier'}</span>
            </button>
          </div>

          {isOwner && (
            <form onSubmit={handleSave} className="space-y-4">
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-[#D1D5DB]">Nom</label>
                <input
                  type="text"
                  required
                  maxLength={SCHEMA_LIMITS.SERVER_NAME_MAX}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-lg bg-[#0B0D11] border border-white/10 text-sm text-white focus:outline-none focus:border-[#F97316]"
                />
              </div>
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-[#D1D5DB]">Description</label>
                <textarea
                  rows={2}
                  maxLength={SCHEMA_LIMITS.SERVER_DESC_MAX}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-lg bg-[#0B0D11] border border-white/10 text-sm text-white focus:outline-none focus:border-[#F97316] resize-none"
                />
              </div>
              <div className="flex items-center gap-2">
                {SERVER_COLORS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setBannerColor(c)}
                    className={`w-6 h-6 rounded-full cursor-pointer ${
                      bannerColor === c ? 'ring-2 ring-white ring-offset-2 ring-offset-[#12151C]' : ''
                    }`}
                    style={{ backgroundColor: c }}
                  />
                ))}
              </div>
              <label className="flex items-center justify-between p-3 rounded-lg bg-[#0B0D11] border border-white/[0.07] cursor-pointer">
                <span className="text-sm text-white">Visible dans Découverte</span>
                <input
                  type="checkbox"
                  checked={isPublic}
                  onChange={(e) => setIsPublic(e.target.checked)}
                  className="w-4 h-4 accent-[#F97316]"
                />
              </label>

              <div className="flex items-center justify-between pt-2 border-t border-white/[0.07]">
                {confirmDelete ? (
                  <button
                    type="button"
                    onClick={onDelete}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-rose-600 text-white text-xs font-semibold cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" /> Confirmer la suppression
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(true)}
                    className="inline-flex items-center gap-1.5 text-xs text-rose-400 hover:text-rose-300 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" /> Supprimer l’espace
                  </button>
                )}

                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 rounded-lg bg-[#F97316] hover:bg-[#FB923C] text-[#0B0D11] font-semibold text-sm cursor-pointer disabled:opacity-60"
                >
                  {saving ? 'Enregistrement...' : 'Enregistrer'}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}

export function ProfileSettingsModal({
  user,
  onClose,
  onSave,
  onSignOut,
}: {
  user: UserPublic;
  onClose: () => void;
  onSave: (updates: {
    displayName: string;
    username: string;
    bio: string;
    status: UserStatus;
    statusText: string;
    accentColor: string;
  }) => Promise<void>;
  onSignOut: () => Promise<void>;
}) {
  const [displayName, setDisplayName] = useState(user.displayName);
  const [username, setUsername] = useState(user.username);
  const [bio, setBio] = useState(user.bio || '');
  const [status, setStatus] = useState<UserStatus>(user.status);
  const [statusText, setStatusText] = useState(user.statusText || '');
  const [accentColor, setAccentColor] = useState(user.accentColor);
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onSave({ displayName, username, bio, status, statusText, accentColor });
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-2xl bg-[#12151C] border border-white/10 overflow-hidden shadow-2xl">
        <div className="px-6 py-4 border-b border-white/[0.07] flex items-center justify-between">
          <h2 className="font-display text-lg font-semibold text-white">Profil & Présence</h2>
          <button onClick={onClose} className="text-[#8E96A4] hover:text-white cursor-pointer">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div className="flex items-center gap-4 pb-2">
            <Avatar name={displayName} src={user.avatarUrl} accentColor={accentColor} size="xl" status={status} />
            <div className="min-w-0">
              <p className="font-display font-semibold text-white truncate">{displayName}</p>
              <p className="font-mono text-xs text-[#8E96A4] truncate">@{username}</p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-[#D1D5DB]">Nom affiché</label>
              <input
                type="text"
                required
                maxLength={SCHEMA_LIMITS.DISPLAY_NAME_MAX}
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-[#0B0D11] border border-white/10 text-sm text-white focus:outline-none focus:border-[#F97316]"
              />
            </div>
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-[#D1D5DB]">Identifiant</label>
              <input
                type="text"
                required
                maxLength={SCHEMA_LIMITS.USERNAME_MAX}
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-[#0B0D11] border border-white/10 font-mono text-sm text-white focus:outline-none focus:border-[#F97316]"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-[#D1D5DB]">Statut</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as UserStatus)}
                className="w-full px-3 py-2 rounded-lg bg-[#0B0D11] border border-white/10 text-sm text-white focus:outline-none"
              >
                <option value="online">En ligne</option>
                <option value="idle">Absent</option>
                <option value="dnd">Ne pas déranger</option>
                <option value="offline">Invisible</option>
              </select>
            </div>
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-[#D1D5DB]">Humeur</label>
              <input
                type="text"
                maxLength={SCHEMA_LIMITS.STATUS_TEXT_MAX}
                value={statusText}
                onChange={(e) => setStatusText(e.target.value)}
                placeholder="En session studio..."
                className="w-full px-3 py-2 rounded-lg bg-[#0B0D11] border border-white/10 text-sm text-white focus:outline-none focus:border-[#F97316]"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-[#D1D5DB]">Biographie</label>
            <textarea
              rows={2}
              maxLength={SCHEMA_LIMITS.BIO_MAX}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-[#0B0D11] border border-white/10 text-sm text-white focus:outline-none focus:border-[#F97316] resize-none"
            />
          </div>

          <div className="flex items-center justify-between pt-2 border-t border-white/[0.07]">
            <button
              type="button"
              onClick={onSignOut}
              className="inline-flex items-center gap-1.5 text-xs text-rose-400 hover:text-rose-300 cursor-pointer"
            >
              <LogOut className="w-4 h-4" /> Déconnexion
            </button>

            <div className="flex items-center gap-2">
              {SERVER_COLORS.slice(0, 4).map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setAccentColor(c)}
                  className={`w-4 h-4 rounded-full cursor-pointer ${accentColor === c ? 'ring-2 ring-white' : ''}`}
                  style={{ backgroundColor: c }}
                />
              ))}
              <button
                type="submit"
                disabled={saving}
                className="ml-2 px-4 py-2 rounded-lg bg-[#F97316] hover:bg-[#FB923C] text-[#0B0D11] font-semibold text-sm cursor-pointer"
              >
                {saving ? 'Sauvegarde...' : 'Enregistrer'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}

export function MemberInspectModal({
  targetUser,
  targetMember,
  currentUid,
  isCurrentUserOwner,
  onClose,
  onStartDm,
  onChangeRole,
  onKick,
}: {
  targetUser: UserPublic;
  targetMember?: ServerMember;
  currentUid: string;
  isCurrentUserOwner: boolean;
  onClose: () => void;
  onStartDm: (uid: string) => void;
  onChangeRole?: (uid: string, role: Exclude<ServerRole, 'owner'>) => Promise<void>;
  onKick?: (uid: string) => Promise<void>;
}) {
  const isMe = targetUser.uid === currentUid;

  return (
    <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="w-full max-w-sm rounded-2xl bg-[#12151C] border border-white/10 overflow-hidden shadow-2xl">
        <div className="h-20 relative" style={{ backgroundColor: targetUser.accentColor || '#F97316' }}>
          <button
            onClick={onClose}
            className="absolute top-3 right-3 p-1.5 rounded-full bg-black/40 text-white hover:bg-black/60 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="px-6 pb-6 -mt-8 space-y-4">
          <Avatar
            name={targetUser.displayName}
            src={targetUser.avatarUrl}
            accentColor={targetUser.accentColor}
            size="xl"
            status={targetUser.status}
            className="ring-4 ring-[#12151C]"
          />
          <div>
            <h3 className="font-display text-lg font-bold text-white">{targetUser.displayName}</h3>
            <p className="font-mono text-xs text-[#8E96A4]">@{targetUser.username}</p>
            {targetUser.statusText && (
              <p className="text-xs text-[#D1D5DB] mt-1">{targetUser.statusText}</p>
            )}
          </div>
          {targetUser.bio && (
            <p className="text-sm text-[#9CA3AF] leading-relaxed border-t border-white/[0.07] pt-3">
              {targetUser.bio}
            </p>
          )}

          {!isMe && (
            <button
              type="button"
              onClick={() => {
                onStartDm(targetUser.uid);
                onClose();
              }}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#F97316] hover:bg-[#FB923C] text-[#0B0D11] font-semibold text-sm cursor-pointer"
            >
              <MessageSquare className="w-4 h-4" />
              Envoyer un message privé
            </button>
          )}

          {isCurrentUserOwner && targetMember && !isMe && targetMember.role !== 'owner' && onChangeRole && onKick && (
            <div className="pt-3 border-t border-white/[0.07] space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs text-[#9CA3AF]">
                  <Shield className="w-3.5 h-3.5" /> Rôle serveur
                </span>
                <select
                  value={targetMember.role}
                  onChange={(e) => onChangeRole(targetUser.uid, e.target.value as Exclude<ServerRole, 'owner'>)}
                  className="px-2.5 py-1 rounded-lg bg-[#0B0D11] border border-white/10 text-xs text-white focus:outline-none"
                >
                  <option value="admin">Administrateur</option>
                  <option value="moderator">Modérateur</option>
                  <option value="member">Membre</option>
                </select>
              </div>
              <button
                type="button"
                onClick={async () => {
                  await onKick(targetUser.uid);
                  onClose();
                }}
                className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 text-xs font-medium cursor-pointer"
              >
                <UserMinus className="w-3.5 h-3.5" /> Retirer de l’espace
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
