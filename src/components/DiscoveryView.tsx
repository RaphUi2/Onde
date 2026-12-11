import React, { useState } from 'react';
import { Compass, KeyRound, Plus, Sparkles, Users } from 'lucide-react';
import type { Server } from '../types/onde';

interface DiscoveryViewProps {
  publicServers: Server[];
  joinedServerIds: Set<string>;
  loading: boolean;
  onJoinServer: (server: Server) => Promise<void>;
  onOpenServer: (serverId: string) => void;
  onJoinByCode: (code: string) => Promise<{ status: 'joined' | 'already' | 'not_found'; server?: Server }>;
  onOpenCreateServer: () => void;
  onSeedStarters: () => Promise<void>;
}

export function DiscoveryView({
  publicServers,
  joinedServerIds,
  loading,
  onJoinServer,
  onOpenServer,
  onJoinByCode,
  onOpenCreateServer,
  onSeedStarters,
}: DiscoveryViewProps) {
  const [inviteInput, setInviteInput] = useState('');
  const [inviteStatus, setInviteStatus] = useState<string | null>(null);
  const [joiningId, setJoiningId] = useState<string | null>(null);
  const [seeding, setSeeding] = useState(false);

  const handleJoinCode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inviteInput.trim()) return;
    setInviteStatus(null);
    const result = await onJoinByCode(inviteInput);
    if (result.status === 'not_found') {
      setInviteStatus('Code d’invitation introuvable ou invalide.');
    } else if (result.status === 'already' && result.server) {
      setInviteInput('');
      onOpenServer(result.server.id);
    } else if (result.status === 'joined' && result.server) {
      setInviteInput('');
      onOpenServer(result.server.id);
    }
  };

  const handleSeed = async () => {
    setSeeding(true);
    try {
      await onSeedStarters();
    } finally {
      setSeeding(false);
    }
  };

  return (
    <div className="flex-1 overflow-y-auto bg-[#0B0D11]">
      <div className="max-w-5xl mx-auto px-6 py-8 space-y-8">
        {/* Hero Banner */}
        <div className="relative rounded-2xl overflow-hidden border border-white/[0.08] bg-[#12151C]">
          <img
            src="/src/assets/images/onde_welcome_backdrop_1797027373176.jpg"
            alt="Découverte des espaces Onde"
            referrerPolicy="no-referrer"
            className="w-full h-56 object-cover opacity-55"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#0B0D11] via-[#0B0D11]/85 to-transparent" />
          <div className="relative lg:absolute inset-0 flex flex-col justify-center p-6 sm:p-8 max-w-2xl space-y-4">
            <div className="flex items-center gap-2 text-xs font-mono text-[#FB923C]">
              <Compass className="w-4 h-4" />
              <span>Exploration des communautés</span>
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-white leading-tight [text-wrap:balance]">
              Trouvez votre espace ou lancez le vôtre.
            </h1>
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={onOpenCreateServer}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#F97316] hover:bg-[#FB923C] text-[#0B0D11] font-semibold text-sm transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <Plus className="w-4 h-4" />
                Créer un espace
              </button>
              <form onSubmit={handleJoinCode} className="flex items-center gap-2">
                <div className="relative">
                  <KeyRound className="w-3.5 h-3.5 text-[#8E96A4] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={inviteInput}
                    onChange={(e) => setInviteInput(e.target.value.toUpperCase())}
                    placeholder="Code ONDE-XXXXXX"
                    maxLength={16}
                    className="pl-8 pr-3 py-2 rounded-lg bg-[#141821] border border-white/10 text-sm font-mono text-white placeholder:text-[#6B7280] focus:outline-none focus:border-[#F97316] w-44 sm:w-48"
                  />
                </div>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-white/10 hover:bg-white/15 text-white text-sm font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  Rejoindre
                </button>
              </form>
            </div>
            {inviteStatus && (
              <p className="text-xs text-rose-400">{inviteStatus}</p>
            )}
          </div>
        </div>

        {/* Public Communities Grid */}
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h2 className="font-display text-lg font-semibold text-white">Espaces publics ouverts</h2>
              <p className="text-sm text-[#8E96A4]">
                Rejoignez librement une communauté active en un clic.
              </p>
            </div>
            <span className="font-mono text-xs text-[#8E96A4] tabular-nums">
              {publicServers.length} {publicServers.length > 1 ? 'espaces' : 'espace'}
            </span>
          </div>

          {loading ? (
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {[1, 2, 3].map((n) => (
                <div key={n} className="h-44 rounded-xl bg-[#12151C] border border-white/[0.06] animate-pulse" />
              ))}
            </div>
          ) : publicServers.length === 0 ? (
            <div className="rounded-xl bg-[#12151C] border border-white/[0.08] p-8 text-center space-y-4">
              <p className="text-sm text-[#D1D5DB] max-w-md mx-auto">
                Aucun espace public n’a encore été créé sur cette instance. Lancez les 3 communautés de départ ou créez votre propre serveur.
              </p>
              <div className="flex flex-wrap items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={handleSeed}
                  disabled={seeding}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#F97316] hover:bg-[#FB923C] text-[#0B0D11] font-semibold text-sm transition-colors cursor-pointer disabled:opacity-60"
                >
                  <Sparkles className="w-4 h-4" />
                  {seeding ? 'Création en cours...' : 'Créer les 3 communautés de départ'}
                </button>
                <button
                  type="button"
                  onClick={onOpenCreateServer}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-white/[0.08] hover:bg-white/[0.12] text-white text-sm font-medium transition-colors cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  Créer un espace personnalisé
                </button>
              </div>
            </div>
          ) : (
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {publicServers.map((srv) => {
                const isJoined = joinedServerIds.has(srv.id);
                return (
                  <div
                    key={srv.id}
                    className="flex flex-col justify-between rounded-xl bg-[#12151C] border border-white/[0.07] hover:border-white/15 transition-colors p-5 space-y-4"
                  >
                    <div className="space-y-3">
                      <div className="flex items-center gap-3">
                        {srv.iconUrl ? (
                          <img
                            src={srv.iconUrl}
                            alt={srv.name}
                            referrerPolicy="no-referrer"
                            className="w-11 h-11 rounded-xl object-cover border border-white/10 shrink-0"
                          />
                        ) : (
                          <div
                            className="w-11 h-11 rounded-xl flex items-center justify-center font-display font-bold text-white text-base shrink-0"
                            style={{ backgroundColor: srv.bannerColor || '#F97316' }}
                          >
                            {srv.name.slice(0, 2).toUpperCase()}
                          </div>
                        )}
                        <div className="min-w-0">
                          <h3 className="font-display font-semibold text-white truncate">{srv.name}</h3>
                          <div className="flex items-center gap-2 text-xs text-[#8E96A4] font-mono tabular-nums">
                            <Users className="w-3.5 h-3.5" />
                            <span>{srv.memberCount} {srv.memberCount > 1 ? 'membres' : 'membre'}</span>
                          </div>
                        </div>
                      </div>
                      <p className="text-sm text-[#9CA3AF] line-clamp-2 leading-relaxed">
                        {srv.description || 'Espace de discussion communautaire.'}
                      </p>
                    </div>

                    <div className="pt-2 border-t border-white/[0.06] flex items-center justify-between gap-2">
                      <span className="font-mono text-xs text-[#6B7280]">{srv.inviteCode}</span>
                      {isJoined ? (
                        <button
                          type="button"
                          onClick={() => onOpenServer(srv.id)}
                          className="px-3.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 text-white text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0"
                        >
                          Ouvrir
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={joiningId === srv.id}
                          onClick={async () => {
                            setJoiningId(srv.id);
                            try {
                              await onJoinServer(srv);
                              onOpenServer(srv.id);
                            } finally {
                              setJoiningId(null);
                            }
                          }}
                          className="px-3.5 py-1.5 rounded-lg bg-[#F97316] hover:bg-[#FB923C] text-[#0B0D11] text-xs font-semibold transition-colors cursor-pointer disabled:opacity-60 whitespace-nowrap shrink-0"
                        >
                          {joiningId === srv.id ? 'Connexion...' : 'Rejoindre'}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
