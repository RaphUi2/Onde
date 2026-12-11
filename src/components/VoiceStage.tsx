import { Headphones, Mic, MicOff, PhoneOff, Radio, Volume2, VolumeX } from 'lucide-react';
import { Avatar } from './Avatar';
import type { ActiveVoiceConnection } from '../hooks/useVoiceChannel';
import type { Channel, UserPublic, VoicePeer } from '../types/onde';

interface VoiceStageProps {
  channel: Channel;
  serverId: string;
  serverName: string;
  currentUser: UserPublic;
  activeConnection: ActiveVoiceConnection | null;
  channelPeers: VoicePeer[];
  muted: boolean;
  deafened: boolean;
  micLevel: number;
  micError: string | null;
  onJoin: () => Promise<void>;
  onLeave: () => Promise<void>;
  onToggleMute: () => Promise<void>;
  onToggleDeafen: () => Promise<void>;
}

export function VoiceStage({
  channel,
  serverId,
  serverName,
  currentUser,
  activeConnection,
  channelPeers,
  muted,
  deafened,
  micLevel,
  micError,
  onJoin,
  onLeave,
  onToggleMute,
  onToggleDeafen,
}: VoiceStageProps) {
  const isConnectedHere =
    activeConnection?.serverId === serverId && activeConnection?.channelId === channel.id;

  return (
    <div className="flex-1 flex flex-col justify-between bg-[#0B0D11] p-6 sm:p-8 overflow-y-auto">
      <div className="max-w-4xl w-full mx-auto space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/[0.07] pb-5">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs font-mono text-[#9CA3AF]">
              <Radio className="w-3.5 h-3.5 text-[#F97316]" />
              <span>{serverName}</span>
              <span aria-hidden="true">·</span>
              <span>Salon vocal WebRTC</span>
            </div>
            <h2 className="font-display text-2xl font-bold text-white flex items-center gap-2.5">
              <Volume2 className="w-6 h-6 text-[#F97316]" />
              <span>{channel.name}</span>
            </h2>
            {channel.topic && <p className="text-sm text-[#8E96A4]">{channel.topic}</p>}
          </div>

          <div className="flex items-center gap-3">
            {isConnectedHere ? (
              <span className="inline-flex items-center gap-2 text-xs font-mono text-emerald-400">
                <span className="w-2 h-2 rounded-full bg-emerald-400" />
                Connecté ({channelPeers.length} {channelPeers.length > 1 ? 'participants' : 'participant'})
              </span>
            ) : (
              <span className="text-xs font-mono text-[#8E96A4] tabular-nums">
                {channelPeers.length} {channelPeers.length > 1 ? 'connectés' : 'connecté'}
              </span>
            )}
          </div>
        </div>

        {micError && isConnectedHere && (
          <div className="rounded-lg bg-amber-500/10 border border-amber-500/25 px-4 py-3 text-xs text-amber-300">
            {micError}
          </div>
        )}

        {/* Participant Grid */}
        {channelPeers.length === 0 ? (
          <div className="rounded-2xl bg-[#12151C] border border-white/[0.07] p-12 text-center space-y-4">
            <div className="w-14 h-14 mx-auto rounded-2xl bg-[#1A1E28] border border-white/[0.08] flex items-center justify-center text-[#F97316]">
              <Headphones className="w-7 h-7" />
            </div>
            <div className="space-y-1.5">
              <h3 className="font-display text-lg font-semibold text-white">
                Le salon vocal est calme
              </h3>
              <p className="text-sm text-[#8E96A4] max-w-md mx-auto">
                Rejoignez l’espace audio pour parler en direct avec les membres du serveur via WebRTC.
              </p>
            </div>
            {!isConnectedHere && (
              <button
                type="button"
                onClick={onJoin}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#F97316] hover:bg-[#FB923C] text-[#0B0D11] font-semibold text-sm transition-colors cursor-pointer"
              >
                <Volume2 className="w-4 h-4" />
                Rejoindre le salon vocal
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {channelPeers.map((peer) => {
              const isMe = peer.uid === currentUser.uid;
              return (
                <div
                  key={peer.uid}
                  className={`rounded-2xl bg-[#12151C] border p-5 flex flex-col items-center justify-center gap-3 transition-colors ${
                    peer.speaking && !peer.muted
                      ? 'border-emerald-500/60 bg-emerald-500/[0.04]'
                      : 'border-white/[0.07]'
                  }`}
                >
                  <Avatar
                    name={peer.displayName}
                    src={peer.avatarUrl}
                    size="xl"
                    speaking={peer.speaking && !peer.muted}
                  />
                  <div className="text-center space-y-1">
                    <p className="font-medium text-sm text-white">
                      {peer.displayName} {isMe && <span className="text-xs text-[#8E96A4]">(Vous)</span>}
                    </p>
                    <div className="flex items-center justify-center gap-2 text-xs text-[#8E96A4]">
                      {peer.muted ? (
                        <span className="inline-flex items-center gap-1 text-rose-400">
                          <MicOff className="w-3.5 h-3.5" /> Micro coupé
                        </span>
                      ) : peer.speaking ? (
                        <span className="inline-flex items-center gap-1 text-emerald-400">
                          <Mic className="w-3.5 h-3.5" /> En train de parler
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1">
                          <Mic className="w-3.5 h-3.5" /> À l’écoute
                        </span>
                      )}
                      {peer.deafened && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="inline-flex items-center gap-1 text-amber-400">
                            <VolumeX className="w-3.5 h-3.5" /> Sourdine
                          </span>
                        </>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Bottom Audio Control Bar */}
      <div className="max-w-4xl w-full mx-auto mt-6 pt-5 border-t border-white/[0.07] flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <span className="text-xs font-mono text-[#8E96A4] w-28">Niveau micro</span>
          <div className="w-40 h-2 rounded-full bg-white/[0.08] overflow-hidden">
            <div
              className="h-full bg-emerald-500 transition-all duration-75"
              style={{ width: `${isConnectedHere ? micLevel : 0}%` }}
            />
          </div>
          <span className="font-mono text-xs text-[#9CA3AF] tabular-nums w-10">
            {isConnectedHere ? `${micLevel}%` : '0%'}
          </span>
        </div>

        <div className="flex items-center gap-2.5">
          {isConnectedHere ? (
            <>
              <button
                type="button"
                onClick={onToggleMute}
                className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-colors cursor-pointer ${
                  muted
                    ? 'bg-rose-500/20 text-rose-300 border border-rose-500/30'
                    : 'bg-[#171B24] hover:bg-[#1F2430] text-white border border-white/10'
                }`}
              >
                {muted ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                <span>{muted ? 'Réactiver micro' : 'Couper micro'}</span>
              </button>
              <button
                type="button"
                onClick={onToggleDeafen}
                className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-colors cursor-pointer ${
                  deafened
                    ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                    : 'bg-[#171B24] hover:bg-[#1F2430] text-white border border-white/10'
                }`}
              >
                {deafened ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                <span>{deafened ? 'Activer le son' : 'Sourdine'}</span>
              </button>
              <button
                type="button"
                onClick={onLeave}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-sm font-semibold transition-colors cursor-pointer"
              >
                <PhoneOff className="w-4 h-4" />
                <span>Quitter</span>
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={onJoin}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#F97316] hover:bg-[#FB923C] text-[#0B0D11] text-sm font-semibold transition-colors cursor-pointer"
            >
              <Volume2 className="w-4 h-4" />
              <span>Rejoindre l’audio</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
