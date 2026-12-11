import { useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut } from 'firebase/auth';
import {
  collection,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
  where,
} from 'firebase/firestore';
import {
  Check,
  Compass,
  Copy,
  Hash,
  Headphones,
  LogOut,
  Megaphone,
  Menu,
  MessageSquare,
  Mic,
  MicOff,
  PhoneOff,
  Plus,
  Search,
  Settings,
  SlidersHorizontal,
  Trash2,
  UserPlus,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { auth, db, googleProvider, handleFirestoreError, OperationType } from './lib/firebase';
import {
  createChannel,
  createServer,
  deleteChannel,
  deleteChannelMessage,
  deleteDmMessage,
  deleteServer,
  editChannelMessage,
  editDmMessage,
  ensureUserProfile,
  joinServer,
  joinServerByInviteCode,
  kickMember,
  leaveServer,
  openOrCreateDmThread,
  seedStarterCommunities,
  sendChannelMessage,
  sendDmMessage,
  toggleChannelPin,
  toggleChannelReaction,
  toggleDmReaction,
  updateMemberRole,
  updateServerDetails,
  updateUserProfile,
} from './lib/ondeService';
import { useVoiceChannel } from './hooks/useVoiceChannel';
import { AuthLanding } from './components/AuthLanding';
import { Avatar } from './components/Avatar';
import { DiscoveryView } from './components/DiscoveryView';
import { MemberSidebar } from './components/MemberSidebar';
import { MessageStream } from './components/MessageStream';
import {
  CreateChannelModal,
  CreateServerModal,
  MemberInspectModal,
  ProfileSettingsModal,
  ServerSettingsModal,
} from './components/Modals';
import { VoiceStage } from './components/VoiceStage';
import type {
  Channel,
  ChannelMessage,
  DmMessage,
  DmThread,
  ReactionKey,
  ReactionsMap,
  Server,
  ServerMember,
  UserMembership,
  UserPublic,
  VoicePeer,
} from './types/onde';

type ViewMode = 'dm' | 'discovery' | 'server';

export default function App() {
  const [authReady, setAuthReady] = useState(false);
  const [currentUser, setCurrentUser] = useState<UserPublic | null>(null);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [viewMode, setViewMode] = useState<ViewMode>('discovery');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [showMembers, setShowMembers] = useState(true);

  // Global synced collections
  const [memberships, setMemberships] = useState<UserMembership[]>([]);
  const [publicServers, setPublicServers] = useState<Server[]>([]);
  const [publicLoading, setPublicLoading] = useState(true);
  const [usersList, setUsersList] = useState<UserPublic[]>([]);
  const [dmThreads, setDmThreads] = useState<DmThread[]>([]);

  // Active server state
  const [activeServerId, setActiveServerId] = useState<string | null>(null);
  const [activeServer, setActiveServer] = useState<Server | null>(null);
  const [serverMembers, setServerMembers] = useState<ServerMember[]>([]);
  const [channels, setChannels] = useState<Channel[]>([]);
  const [activeChannelId, setActiveChannelId] = useState<string | null>(null);
  const [channelMessages, setChannelMessages] = useState<ChannelMessage[]>([]);
  const [channelMsgsLoading, setChannelMsgsLoading] = useState(false);
  const [stageVoicePeers, setStageVoicePeers] = useState<VoicePeer[]>([]);

  // Active DM state
  const [activeDmThreadId, setActiveDmThreadId] = useState<string | null>(null);
  const [dmMessages, setDmMessages] = useState<DmMessage[]>([]);
  const [dmMsgsLoading, setDmMsgsLoading] = useState(false);
  const [dmUserSearch, setDmUserSearch] = useState('');

  // Modals & Popovers
  const [createServerOpen, setCreateServerOpen] = useState(false);
  const [createChannelOpen, setCreateChannelOpen] = useState(false);
  const [serverSettingsOpen, setServerSettingsOpen] = useState(false);
  const [profileSettingsOpen, setProfileSettingsOpen] = useState(false);
  const [inspectedMember, setInspectedMember] = useState<{
    user: UserPublic;
    member?: ServerMember;
  } | null>(null);
  const [copiedCodeBanner, setCopiedCodeBanner] = useState(false);

  // Voice WebRTC Hook
  const voice = useVoiceChannel(currentUser);

  // Auth listener
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (fbUser) => {
      if (!fbUser) {
        setCurrentUser(null);
        setAuthReady(true);
        return;
      }
      try {
        const profile = await ensureUserProfile(fbUser);
        setCurrentUser(profile);
      } catch (err) {
        console.error(err);
      } finally {
        setAuthReady(true);
      }
    });
    return unsub;
  }, []);

  // Subscribe to own profile, memberships, public servers, users directory, DM threads
  useEffect(() => {
    if (!authReady || !currentUser?.uid) return;
    const uid = currentUser.uid;

    const unsubSelf = onSnapshot(
      doc(db, 'users', uid),
      (snap) => {
        if (snap.exists()) {
          setCurrentUser(snap.data() as UserPublic);
        }
      },
      (err) => handleFirestoreError(err, OperationType.GET, `users/${uid}`)
    );

    const membershipsPath = `users/${uid}/memberships`;
    const unsubMemberships = onSnapshot(
      query(collection(db, 'users', uid, 'memberships'), limit(50)),
      (snap) => {
        const list = snap.docs.map((d) => d.data() as UserMembership);
        setMemberships(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, membershipsPath)
    );

    const serversPath = 'servers';
    const unsubPublic = onSnapshot(
      query(collection(db, 'servers'), where('isPublic', '==', true), limit(30)),
      (snap) => {
        setPublicServers(snap.docs.map((d) => d.data() as Server));
        setPublicLoading(false);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, serversPath)
    );

    const usersPath = 'users';
    const unsubUsers = onSnapshot(
      query(collection(db, 'users'), limit(100)),
      (snap) => {
        setUsersList(snap.docs.map((d) => d.data() as UserPublic));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, usersPath)
    );

    const dmPath = 'dmThreads';
    const unsubDms = onSnapshot(
      query(collection(db, 'dmThreads'), where('participantIds', 'array-contains', uid), limit(40)),
      (snap) => {
        const list = snap.docs.map((d) => d.data() as DmThread);
        list.sort((a, b) => {
          const ta = a.lastMessageAt?.toMillis?.() || a.updatedAt?.toMillis?.() || 0;
          const tb = b.lastMessageAt?.toMillis?.() || b.updatedAt?.toMillis?.() || 0;
          return tb - ta;
        });
        setDmThreads(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, dmPath)
    );

    return () => {
      unsubSelf();
      unsubMemberships();
      unsubPublic();
      unsubUsers();
      unsubDms();
    };
  }, [authReady, currentUser?.uid]);

  // Active server listeners
  useEffect(() => {
    if (!authReady || !currentUser?.uid || viewMode !== 'server' || !activeServerId) {
      setActiveServer(null);
      setServerMembers([]);
      setChannels([]);
      return;
    }

    const unsubServer = onSnapshot(
      doc(db, 'servers', activeServerId),
      (snap) => {
        if (!snap.exists()) {
          setViewMode('discovery');
          setActiveServerId(null);
          return;
        }
        setActiveServer(snap.data() as Server);
      },
      (err) => handleFirestoreError(err, OperationType.GET, `servers/${activeServerId}`)
    );

    const membersPath = `servers/${activeServerId}/members`;
    const unsubMembers = onSnapshot(
      query(collection(db, 'servers', activeServerId, 'members'), limit(100)),
      (snap) => {
        setServerMembers(snap.docs.map((d) => d.data() as ServerMember));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, membersPath)
    );

    const channelsPath = `servers/${activeServerId}/channels`;
    const unsubChannels = onSnapshot(
      query(collection(db, 'servers', activeServerId, 'channels'), orderBy('position', 'asc'), limit(60)),
      (snap) => {
        const list = snap.docs.map((d) => d.data() as Channel);
        setChannels(list);
        setActiveChannelId((prev) => {
          if (prev && list.some((c) => c.id === prev)) return prev;
          return list[0]?.id || null;
        });
      },
      (err) => handleFirestoreError(err, OperationType.LIST, channelsPath)
    );

    return () => {
      unsubServer();
      unsubMembers();
      unsubChannels();
    };
  }, [authReady, currentUser?.uid, viewMode, activeServerId]);

  const activeChannel = useMemo(
    () => channels.find((c) => c.id === activeChannelId) || null,
    [channels, activeChannelId]
  );

  // Active channel messages or voice peers
  useEffect(() => {
    if (!authReady || !currentUser?.uid || viewMode !== 'server' || !activeServerId || !activeChannel) {
      setChannelMessages([]);
      setStageVoicePeers([]);
      return;
    }

    if (activeChannel.type === 'voice') {
      const vpPath = `servers/${activeServerId}/channels/${activeChannel.id}/voicePeers`;
      const unsubPeers = onSnapshot(
        collection(db, 'servers', activeServerId, 'channels', activeChannel.id, 'voicePeers'),
        (snap) => {
          setStageVoicePeers(snap.docs.map((d) => d.data() as VoicePeer));
        },
        (err) => handleFirestoreError(err, OperationType.LIST, vpPath)
      );
      return unsubPeers;
    }

    setChannelMsgsLoading(true);
    const msgsPath = `servers/${activeServerId}/channels/${activeChannel.id}/messages`;
    const unsubMsgs = onSnapshot(
      query(
        collection(db, 'servers', activeServerId, 'channels', activeChannel.id, 'messages'),
        orderBy('createdAt', 'asc'),
        limit(100)
      ),
      (snap) => {
        setChannelMessages(snap.docs.map((d) => d.data() as ChannelMessage));
        setChannelMsgsLoading(false);
      },
      (err) => {
        setChannelMsgsLoading(false);
        handleFirestoreError(err, OperationType.LIST, msgsPath);
      }
    );
    return unsubMsgs;
  }, [authReady, currentUser?.uid, viewMode, activeServerId, activeChannel]);

  // Active DM messages listener
  useEffect(() => {
    if (!authReady || !currentUser?.uid || viewMode !== 'dm' || !activeDmThreadId) {
      setDmMessages([]);
      return;
    }

    setDmMsgsLoading(true);
    const dmMsgsPath = `dmThreads/${activeDmThreadId}/messages`;
    const unsub = onSnapshot(
      query(
        collection(db, 'dmThreads', activeDmThreadId, 'messages'),
        orderBy('createdAt', 'asc'),
        limit(100)
      ),
      (snap) => {
        setDmMessages(snap.docs.map((d) => d.data() as DmMessage));
        setDmMsgsLoading(false);
      },
      (err) => {
        setDmMsgsLoading(false);
        handleFirestoreError(err, OperationType.LIST, dmMsgsPath);
      }
    );
    return unsub;
  }, [authReady, currentUser?.uid, viewMode, activeDmThreadId]);

  const usersMap = useMemo(() => {
    const map: Record<string, UserPublic> = {};
    usersList.forEach((u) => {
      map[u.uid] = u;
    });
    if (currentUser) {
      map[currentUser.uid] = currentUser;
    }
    return map;
  }, [usersList, currentUser]);

  const joinedServerIds = useMemo(
    () => new Set(memberships.map((m) => m.serverId)),
    [memberships]
  );

  const currentMemberRecord = useMemo(
    () => serverMembers.find((m) => m.uid === currentUser?.uid),
    [serverMembers, currentUser?.uid]
  );

  const isServerAdminOrOwner =
    currentMemberRecord?.role === 'owner' || currentMemberRecord?.role === 'admin';

  const channelsByCategory = useMemo(() => {
    const grouped: Record<string, Channel[]> = {};
    channels.forEach((ch) => {
      const cat = ch.category || 'Général';
      if (!grouped[cat]) grouped[cat] = [];
      grouped[cat].push(ch);
    });
    return Object.entries(grouped);
  }, [channels]);

  const activeDmThread = useMemo(
    () => dmThreads.find((t) => t.id === activeDmThreadId) || null,
    [dmThreads, activeDmThreadId]
  );

  const activeDmTarget = useMemo(() => {
    if (!activeDmThread || !currentUser) return null;
    const otherId = activeDmThread.participantIds.find((id) => id !== currentUser.uid);
    return otherId ? usersMap[otherId] || null : null;
  }, [activeDmThread, currentUser, usersMap]);

  const handleSignIn = async () => {
    setAuthLoading(true);
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      setAuthError(
        err instanceof Error ? err.message : 'La connexion Google a échoué.'
      );
    } finally {
      setAuthLoading(false);
    }
  };

  const handleSignOut = async () => {
    await voice.leaveVoice();
    if (currentUser) {
      await updateUserProfile(currentUser.uid, { status: 'offline' }).catch(() => {});
    }
    await signOut(auth);
    setProfileSettingsOpen(false);
  };

  const handleOpenServer = (serverId: string) => {
    setActiveServerId(serverId);
    setActiveChannelId(null);
    setViewMode('server');
    setMobileNavOpen(false);
  };

  const handleStartDm = async (otherUid: string) => {
    if (!currentUser || otherUid === currentUser.uid) return;
    const threadId = await openOrCreateDmThread(currentUser.uid, otherUid);
    setActiveDmThreadId(threadId);
    setViewMode('dm');
    setMobileNavOpen(false);
  };

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#0B0D11] flex items-center justify-center">
        <div className="flex items-center gap-3 text-sm text-[#9CA3AF]">
          <img
            src="/src/assets/images/onde_logo_mark_1797027371847.jpg"
            alt="Onde"
            className="w-8 h-8 rounded-lg object-cover"
          />
          <span className="font-display text-white font-semibold">Chargement d’Onde...</span>
        </div>
      </div>
    );
  }

  if (!currentUser) {
    return <AuthLanding onSignIn={handleSignIn} loading={authLoading} error={authError} />;
  }

  const otherUsersForDm = usersList.filter((u) => {
    if (u.uid === currentUser.uid) return false;
    const q = dmUserSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      u.displayName.toLowerCase().includes(q) ||
      u.username.toLowerCase().includes(q)
    );
  });

  return (
    <div className="h-screen w-screen overflow-hidden bg-[#0B0D11] text-[#F4F5F7] flex">
      {/* Mobile Drawer Backdrop */}
      {mobileNavOpen && (
        <div
          onClick={() => setMobileNavOpen(false)}
          className="fixed inset-0 bg-black/60 z-30 md:hidden"
        />
      )}

      {/* Left Navigation Cluster (Server Rail + Channel/DM Sidebar) */}
      <div
        className={`fixed md:static inset-y-0 left-0 z-40 flex h-full transition-transform duration-200 ${
          mobileNavOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0'
        }`}
      >
        {/* Rail 1: Server Rail (72px) */}
        <nav
          aria-label="Navigation des espaces"
          className="w-[72px] shrink-0 bg-[#08090C] border-r border-white/[0.07] flex flex-col items-center py-3 gap-2.5 overflow-y-auto"
        >
          {/* Home / DMs */}
          <button
            type="button"
            onClick={() => {
              setViewMode('dm');
              setMobileNavOpen(false);
            }}
            title="Messages directs"
            className={`relative group w-12 h-12 rounded-2xl overflow-hidden border transition-all cursor-pointer shrink-0 ${
              viewMode === 'dm'
                ? 'border-[#F97316] ring-2 ring-[#F97316]/30'
                : 'border-white/10 hover:border-white/25'
            }`}
          >
            <img
              src="/src/assets/images/onde_logo_mark_1797027371847.jpg"
              alt="Onde Accueil"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          </button>

          <div className="w-8 h-px bg-white/[0.08]" />

          {/* Joined Servers */}
          <div className="flex flex-col items-center gap-2.5 flex-1 w-full">
            {memberships.map((m) => {
              const active = viewMode === 'server' && activeServerId === m.serverId;
              return (
                <div key={m.serverId} className="relative flex items-center justify-center w-full">
                  {active && (
                    <span className="absolute left-0 w-1 h-7 rounded-r-full bg-[#F97316]" />
                  )}
                  <button
                    type="button"
                    onClick={() => handleOpenServer(m.serverId)}
                    title={m.serverName}
                    className={`w-12 h-12 overflow-hidden flex items-center justify-center font-display font-bold text-sm transition-all cursor-pointer border ${
                      active
                        ? 'rounded-2xl border-[#F97316] text-white bg-[#1B202B]'
                        : 'rounded-xl border-white/[0.08] text-[#D1D5DB] bg-[#131720] hover:rounded-2xl hover:border-white/20'
                    }`}
                  >
                    {m.serverIconUrl ? (
                      <img
                        src={m.serverIconUrl}
                        alt={m.serverName}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <span>{m.serverName.slice(0, 2).toUpperCase()}</span>
                    )}
                  </button>
                </div>
              );
            })}

            {/* Add / Join Server */}
            <button
              type="button"
              onClick={() => setCreateServerOpen(true)}
              title="Créer ou rejoindre un espace"
              className="w-12 h-12 rounded-xl bg-[#131720] hover:bg-[#F97316] text-[#F97316] hover:text-[#0B0D11] border border-white/[0.08] flex items-center justify-center transition-colors cursor-pointer shrink-0"
            >
              <Plus className="w-5 h-5" />
            </button>

            {/* Discovery */}
            <button
              type="button"
              onClick={() => {
                setViewMode('discovery');
                setMobileNavOpen(false);
              }}
              title="Découvrir des communautés"
              className={`w-12 h-12 rounded-xl border flex items-center justify-center transition-colors cursor-pointer shrink-0 ${
                viewMode === 'discovery'
                  ? 'bg-[#F97316]/15 border-[#F97316] text-[#FB923C]'
                  : 'bg-[#131720] border-white/[0.08] text-[#9CA3AF] hover:text-white'
              }`}
            >
              <Compass className="w-5 h-5" />
            </button>
          </div>
        </nav>

        {/* Rail 2: Secondary Sidebar (260px) */}
        <aside className="w-[260px] shrink-0 bg-[#10131A] border-r border-white/[0.07] flex flex-col">
          {/* Sidebar Header */}
          {viewMode === 'server' && activeServer ? (
            <div className="h-14 shrink-0 px-4 border-b border-white/[0.07] flex items-center justify-between gap-2">
              <div className="min-w-0">
                <h2 className="font-display font-semibold text-white text-[15px] truncate">
                  {activeServer.name}
                </h2>
                <p className="font-mono text-[11px] text-[#8E96A4] tabular-nums">
                  {activeServer.memberCount} {activeServer.memberCount > 1 ? 'membres' : 'membre'}
                </p>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  title="Copier le code d’invitation"
                  onClick={() => {
                    void navigator.clipboard.writeText(activeServer.inviteCode);
                    setCopiedCodeBanner(true);
                    setTimeout(() => setCopiedCodeBanner(false), 1800);
                  }}
                  className="p-1.5 rounded-lg text-[#8E96A4] hover:text-white hover:bg-white/[0.06] cursor-pointer"
                >
                  {copiedCodeBanner ? (
                    <Check className="w-4 h-4 text-emerald-400" />
                  ) : (
                    <UserPlus className="w-4 h-4" />
                  )}
                </button>
                <button
                  type="button"
                  title="Paramètres de l’espace"
                  onClick={() => setServerSettingsOpen(true)}
                  className="p-1.5 rounded-lg text-[#8E96A4] hover:text-white hover:bg-white/[0.06] cursor-pointer"
                >
                  <Settings className="w-4 h-4" />
                </button>
              </div>
            </div>
          ) : viewMode === 'dm' ? (
            <div className="h-14 shrink-0 px-4 border-b border-white/[0.07] flex items-center justify-between">
              <h2 className="font-display font-semibold text-white text-[15px]">Messages directs</h2>
              <span className="font-mono text-xs text-[#8E96A4] tabular-nums">{dmThreads.length}</span>
            </div>
          ) : (
            <div className="h-14 shrink-0 px-4 border-b border-white/[0.07] flex items-center justify-between">
              <h2 className="font-display font-semibold text-white text-[15px]">Onde · Découverte</h2>
            </div>
          )}

          {/* Sidebar Body */}
          <div className="flex-1 overflow-y-auto p-3 space-y-5">
            {viewMode === 'server' && activeServer ? (
              <>
                {isServerAdminOrOwner && (
                  <button
                    type="button"
                    onClick={() => setCreateChannelOpen(true)}
                    className="w-full flex items-center justify-between px-3 py-2 rounded-lg bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.07] text-xs font-medium text-[#D1D5DB] transition-colors cursor-pointer"
                  >
                    <span>Nouveau salon</span>
                    <Plus className="w-3.5 h-3.5 text-[#F97316]" />
                  </button>
                )}

                {channelsByCategory.map(([category, list]) => (
                  <div key={category} className="space-y-1">
                    <div className="px-2 flex items-center justify-between text-[11px] font-semibold text-[#8E96A4]">
                      <span className="truncate">{category}</span>
                      <span className="font-mono tabular-nums">{list.length}</span>
                    </div>
                    <div className="space-y-0.5">
                      {list.map((ch) => {
                        const isSelected = activeChannelId === ch.id;
                        const isVoiceConnectedHere =
                          voice.connection?.serverId === activeServer.id &&
                          voice.connection?.channelId === ch.id;

                        return (
                          <div key={ch.id} className="space-y-1">
                            <div
                              className={`group flex items-center justify-between gap-1 rounded-lg px-2.5 py-1.5 transition-colors ${
                                isSelected
                                  ? 'bg-white/[0.09] text-white'
                                  : 'text-[#9CA3AF] hover:text-white hover:bg-white/[0.05]'
                              }`}
                            >
                              <button
                                type="button"
                                onClick={() => {
                                  setActiveChannelId(ch.id);
                                  setMobileNavOpen(false);
                                }}
                                className="flex items-center gap-2 min-w-0 flex-1 text-left cursor-pointer"
                              >
                                {ch.type === 'voice' ? (
                                  <Volume2
                                    className={`w-4 h-4 shrink-0 ${
                                      isVoiceConnectedHere ? 'text-emerald-400' : 'text-[#8E96A4]'
                                    }`}
                                  />
                                ) : ch.type === 'announcement' ? (
                                  <Megaphone className="w-4 h-4 shrink-0 text-[#F97316]" />
                                ) : (
                                  <Hash className="w-4 h-4 shrink-0 text-[#8E96A4]" />
                                )}
                                <span className="text-sm font-medium truncate">{ch.name}</span>
                              </button>

                              {isServerAdminOrOwner && channels.length > 1 && (
                                <button
                                  type="button"
                                  title="Supprimer ce salon"
                                  onClick={() => void deleteChannel(activeServer.id, ch.id)}
                                  className="opacity-0 group-hover:opacity-100 p-1 text-[#6B7280] hover:text-rose-400 cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>

                            {/* Live voice participants preview under the active voice channel */}
                            {ch.type === 'voice' && isVoiceConnectedHere && voice.peers.length > 0 && (
                              <div className="pl-7 pr-2 space-y-1">
                                {voice.peers.map((vp) => (
                                  <div key={vp.uid} className="flex items-center gap-2 py-0.5 text-xs text-[#D1D5DB]">
                                    <Avatar
                                      name={vp.displayName}
                                      src={vp.avatarUrl}
                                      size="xs"
                                      speaking={vp.speaking && !vp.muted}
                                    />
                                    <span className="truncate flex-1">{vp.displayName}</span>
                                    {vp.muted && <MicOff className="w-3 h-3 text-rose-400 shrink-0" />}
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}

                {currentMemberRecord && currentMemberRecord.role !== 'owner' && (
                  <div className="pt-4 border-t border-white/[0.07]">
                    <button
                      type="button"
                      onClick={async () => {
                        await leaveServer(activeServer.id, currentUser.uid);
                        setViewMode('discovery');
                        setActiveServerId(null);
                      }}
                      className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs text-rose-400 hover:bg-rose-500/10 transition-colors cursor-pointer"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      <span>Quitter cet espace</span>
                    </button>
                  </div>
                )}
              </>
            ) : viewMode === 'dm' ? (
              <>
                {/* Existing DM Threads */}
                {dmThreads.length > 0 && (
                  <div className="space-y-1">
                    <p className="px-2 text-[11px] font-semibold text-[#8E96A4]">Conversations récentes</p>
                    {dmThreads.map((t) => {
                      const otherId = t.participantIds.find((id) => id !== currentUser.uid) || '';
                      const other = usersMap[otherId];
                      const active = activeDmThreadId === t.id;
                      return (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => {
                            setActiveDmThreadId(t.id);
                            setMobileNavOpen(false);
                          }}
                          className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-left transition-colors cursor-pointer ${
                            active
                              ? 'bg-white/[0.09] text-white'
                              : 'text-[#9CA3AF] hover:text-white hover:bg-white/[0.05]'
                          }`}
                        >
                          <Avatar
                            name={other?.displayName || 'Membre'}
                            src={other?.avatarUrl}
                            accentColor={other?.accentColor}
                            size="sm"
                            status={other?.status || 'offline'}
                          />
                          <div className="min-w-0 flex-1">
                            <p className="text-sm font-medium text-white truncate">
                              {other?.displayName || 'Utilisateur Onde'}
                            </p>
                            {t.lastMessageText && (
                              <p className="text-xs text-[#8E96A4] truncate">{t.lastMessageText}</p>
                            )}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}

                {/* Directory to start new DM */}
                <div className="space-y-2 pt-2 border-t border-white/[0.07]">
                  <p className="px-2 text-[11px] font-semibold text-[#8E96A4]">Démarrer un message</p>
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-[#6B7280] absolute left-2.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={dmUserSearch}
                      onChange={(e) => setDmUserSearch(e.target.value)}
                      placeholder="Chercher un membre..."
                      className="w-full pl-8 pr-3 py-1.5 rounded-lg bg-[#0B0D11] border border-white/[0.08] text-xs text-white placeholder:text-[#6B7280] focus:outline-none focus:border-[#F97316]"
                    />
                  </div>
                  <div className="space-y-0.5 max-h-64 overflow-y-auto">
                    {otherUsersForDm.length === 0 ? (
                      <p className="px-2 py-2 text-xs text-[#6B7280]">
                        Aucun autre membre inscrit pour le moment.
                      </p>
                    ) : (
                      otherUsersForDm.map((u) => (
                        <button
                          key={u.uid}
                          type="button"
                          onClick={() => void handleStartDm(u.uid)}
                          className="w-full flex items-center gap-2.5 px-2 py-1.5 rounded-lg hover:bg-white/[0.05] text-left cursor-pointer"
                        >
                          <Avatar
                            name={u.displayName}
                            src={u.avatarUrl}
                            accentColor={u.accentColor}
                            size="xs"
                            status={u.status}
                          />
                          <div className="min-w-0 flex-1">
                            <p className="text-xs font-medium text-[#E5E7EB] truncate">{u.displayName}</p>
                            <p className="font-mono text-[10px] text-[#6B7280] truncate">@{u.username}</p>
                          </div>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              </>
            ) : (
              <div className="space-y-3 text-xs text-[#9CA3AF] px-1">
                <p className="leading-relaxed">
                  Parcourez les communautés publiques ou utilisez un code d’invitation pour rejoindre un espace privé.
                </p>
                <button
                  type="button"
                  onClick={() => setCreateServerOpen(true)}
                  className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg bg-[#F97316] hover:bg-[#FB923C] text-[#0B0D11] font-semibold cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  Créer un espace
                </button>
              </div>
            )}
          </div>

          {/* Active Voice Connection Dock */}
          {voice.connection && (
            <div className="px-3 py-2.5 bg-[#0D1411] border-t border-emerald-500/25 space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => {
                    if (voice.connection) {
                      setActiveServerId(voice.connection.serverId);
                      setActiveChannelId(voice.connection.channelId);
                      setViewMode('server');
                    }
                  }}
                  className="min-w-0 text-left cursor-pointer"
                >
                  <p className="text-xs font-semibold text-emerald-400 flex items-center gap-1.5">
                    <Headphones className="w-3.5 h-3.5 shrink-0" />
                    <span>Voix connectée</span>
                  </p>
                  <p className="text-[11px] text-[#9CA3AF] truncate">
                    {voice.connection.channelName} · {voice.connection.serverName}
                  </p>
                </button>
                <button
                  type="button"
                  onClick={() => void voice.leaveVoice()}
                  title="Raccrocher"
                  className="p-1.5 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 text-rose-400 cursor-pointer shrink-0"
                >
                  <PhoneOff className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          {/* User Control Dock */}
          <div className="h-14 shrink-0 px-3 bg-[#0C0E13] border-t border-white/[0.07] flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setProfileSettingsOpen(true)}
              className="flex items-center gap-2.5 min-w-0 flex-1 text-left rounded-lg p-1 -ml-1 hover:bg-white/[0.05] transition-colors cursor-pointer"
            >
              <Avatar
                name={currentUser.displayName}
                src={currentUser.avatarUrl}
                accentColor={currentUser.accentColor}
                size="sm"
                status={currentUser.status}
              />
              <div className="min-w-0">
                <p className="text-xs font-semibold text-white truncate">{currentUser.displayName}</p>
                <p className="font-mono text-[10px] text-[#8E96A4] truncate">
                  {currentUser.statusText || `@${currentUser.username}`}
                </p>
              </div>
            </button>

            <div className="flex items-center gap-0.5 shrink-0">
              <button
                type="button"
                onClick={() => void voice.toggleMute()}
                title={voice.muted ? 'Réactiver le micro' : 'Couper le micro'}
                className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                  voice.muted ? 'text-rose-400 bg-rose-500/15' : 'text-[#8E96A4] hover:text-white hover:bg-white/[0.06]'
                }`}
              >
                {voice.muted ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
              </button>
              <button
                type="button"
                onClick={() => void voice.toggleDeafen()}
                title={voice.deafened ? 'Activer l’audio' : 'Mode sourdine'}
                className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                  voice.deafened ? 'text-amber-400 bg-amber-500/15' : 'text-[#8E96A4] hover:text-white hover:bg-white/[0.06]'
                }`}
              >
                {voice.deafened ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
              </button>
              <button
                type="button"
                onClick={() => setProfileSettingsOpen(true)}
                title="Profil et paramètres"
                className="p-1.5 rounded-lg text-[#8E96A4] hover:text-white hover:bg-white/[0.06] transition-colors cursor-pointer"
              >
                <SlidersHorizontal className="w-4 h-4" />
              </button>
            </div>
          </div>
        </aside>
      </div>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 h-full">
        {/* Mobile Header Trigger Bar */}
        <div className="md:hidden h-12 shrink-0 px-3 bg-[#0D1016] border-b border-white/[0.07] flex items-center justify-between">
          <button
            type="button"
            onClick={() => setMobileNavOpen((v) => !v)}
            className="inline-flex items-center gap-2 text-sm font-medium text-white cursor-pointer"
          >
            {mobileNavOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            <span className="font-display">Onde</span>
          </button>
          <span className="text-xs text-[#9CA3AF] truncate max-w-[180px]">
            {viewMode === 'server'
              ? activeChannel?.name || activeServer?.name
              : viewMode === 'dm'
              ? activeDmTarget?.displayName || 'Messages'
              : 'Découverte'}
          </span>
        </div>

        {/* Viewport Switcher */}
        <div className="flex-1 flex min-h-0">
          {viewMode === 'discovery' ? (
            <DiscoveryView
              publicServers={publicServers}
              joinedServerIds={joinedServerIds}
              loading={publicLoading}
              onJoinServer={(srv) => joinServer(srv, currentUser)}
              onOpenServer={handleOpenServer}
              onJoinByCode={(code) => joinServerByInviteCode(code, currentUser)}
              onOpenCreateServer={() => setCreateServerOpen(true)}
              onSeedStarters={() => seedStarterCommunities(currentUser)}
            />
          ) : viewMode === 'dm' ? (
            activeDmThreadId && activeDmTarget ? (
              <MessageStream
                mode="dm"
                dmTarget={activeDmTarget}
                currentUser={currentUser}
                usersMap={usersMap}
                messages={dmMessages}
                loading={dmMsgsLoading}
                showMembers={false}
                onToggleMembers={() => {}}
                onSendMessage={(content) => sendDmMessage(activeDmThreadId, currentUser, content)}
                onEditMessage={(msgId, content) => editDmMessage(activeDmThreadId, msgId, content)}
                onDeleteMessage={(msgId) => deleteDmMessage(activeDmThreadId, msgId)}
                onToggleReaction={(msgId, currentReactions, key) =>
                  toggleDmReaction(activeDmThreadId, msgId, currentReactions, key, currentUser.uid)
                }
                onOpenUserProfile={(u) => setInspectedMember({ user: u })}
              />
            ) : (
              <div className="flex-1 flex flex-col items-center justify-center p-8 text-center space-y-4">
                <div className="w-14 h-14 rounded-2xl bg-[#141821] border border-white/[0.08] flex items-center justify-center text-[#F97316]">
                  <MessageSquare className="w-7 h-7" />
                </div>
                <div className="space-y-1.5 max-w-md">
                  <h2 className="font-display text-xl font-bold text-white">Vos messages directs</h2>
                  <p className="text-sm text-[#8E96A4]">
                    Sélectionnez un membre dans la barre de gauche pour démarrer une discussion privée en temps réel.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setViewMode('discovery')}
                  className="px-4 py-2 rounded-lg bg-white/[0.08] hover:bg-white/[0.12] text-sm font-medium text-white cursor-pointer"
                >
                  Explorer les serveurs publics
                </button>
              </div>
            )
          ) : activeServer && activeChannel ? (
            <>
              {activeChannel.type === 'voice' ? (
                <VoiceStage
                  channel={activeChannel}
                  serverId={activeServer.id}
                  serverName={activeServer.name}
                  currentUser={currentUser}
                  activeConnection={voice.connection}
                  channelPeers={stageVoicePeers}
                  muted={voice.muted}
                  deafened={voice.deafened}
                  micLevel={voice.micLevel}
                  micError={voice.micError}
                  onJoin={() =>
                    voice.joinVoice({
                      serverId: activeServer.id,
                      serverName: activeServer.name,
                      channelId: activeChannel.id,
                      channelName: activeChannel.name,
                    })
                  }
                  onLeave={voice.leaveVoice}
                  onToggleMute={voice.toggleMute}
                  onToggleDeafen={voice.toggleDeafen}
                />
              ) : (
                <MessageStream
                  mode="channel"
                  channel={activeChannel}
                  currentUser={currentUser}
                  currentRole={currentMemberRecord?.role}
                  usersMap={usersMap}
                  messages={channelMessages}
                  loading={channelMsgsLoading}
                  showMembers={showMembers}
                  onToggleMembers={() => setShowMembers((v) => !v)}
                  onSendMessage={(content, replyTo) =>
                    sendChannelMessage({
                      serverId: activeServer.id,
                      channelId: activeChannel.id,
                      author: currentUser,
                      content,
                      replyTo,
                    })
                  }
                  onEditMessage={(msgId, content) =>
                    editChannelMessage(activeServer.id, activeChannel.id, msgId, content)
                  }
                  onDeleteMessage={(msgId) =>
                    deleteChannelMessage(activeServer.id, activeChannel.id, msgId)
                  }
                  onToggleReaction={(msgId, currentReactions: ReactionsMap, key: ReactionKey) =>
                    toggleChannelReaction(
                      activeServer.id,
                      activeChannel.id,
                      msgId,
                      currentReactions,
                      key,
                      currentUser.uid
                    )
                  }
                  onTogglePin={(msgId, nextPinned) =>
                    toggleChannelPin(activeServer.id, activeChannel.id, msgId, nextPinned)
                  }
                  onOpenUserProfile={(u) => {
                    const member = serverMembers.find((m) => m.uid === u.uid);
                    setInspectedMember({ user: u, member });
                  }}
                />
              )}

              {showMembers && (
                <MemberSidebar
                  members={serverMembers}
                  usersMap={usersMap}
                  currentUid={currentUser.uid}
                  onSelectMember={(user, member) => setInspectedMember({ user, member })}
                />
              )}
            </>
          ) : (
            <div className="flex-1 flex items-center justify-center text-sm text-[#8E96A4]">
              Chargement de l’espace...
            </div>
          )}
        </div>
      </div>

      {/* Modals */}
      {createServerOpen && (
        <CreateServerModal
          onClose={() => setCreateServerOpen(false)}
          onCreate={async (data) => {
            const newId = await createServer(data, currentUser);
            handleOpenServer(newId);
          }}
          onJoinCode={async (code) => {
            const res = await joinServerByInviteCode(code, currentUser);
            if (res.status === 'not_found') return 'Code d’invitation introuvable.';
            if (res.server) handleOpenServer(res.server.id);
            return null;
          }}
        />
      )}

      {createChannelOpen && activeServer && (
        <CreateChannelModal
          onClose={() => setCreateChannelOpen(false)}
          onCreate={async (data) => {
            const chId = await createChannel(
              activeServer.id,
              { ...data, position: channels.length },
              currentUser.uid
            );
            setActiveChannelId(chId);
          }}
        />
      )}

      {serverSettingsOpen && activeServer && (
        <ServerSettingsModal
          server={activeServer}
          isOwner={activeServer.ownerId === currentUser.uid}
          onClose={() => setServerSettingsOpen(false)}
          onSave={(updates) => updateServerDetails(activeServer.id, currentUser.uid, updates)}
          onDelete={async () => {
            await deleteServer(activeServer.id, currentUser.uid);
            setServerSettingsOpen(false);
            setViewMode('discovery');
            setActiveServerId(null);
          }}
        />
      )}

      {profileSettingsOpen && (
        <ProfileSettingsModal
          user={currentUser}
          onClose={() => setProfileSettingsOpen(false)}
          onSave={(updates) => updateUserProfile(currentUser.uid, updates)}
          onSignOut={handleSignOut}
        />
      )}

      {inspectedMember && (
        <MemberInspectModal
          targetUser={inspectedMember.user}
          targetMember={inspectedMember.member}
          currentUid={currentUser.uid}
          isCurrentUserOwner={activeServer?.ownerId === currentUser.uid}
          onClose={() => setInspectedMember(null)}
          onStartDm={(uid) => void handleStartDm(uid)}
          onChangeRole={
            activeServer
              ? (uid, role) => updateMemberRole(activeServer.id, uid, role)
              : undefined
          }
          onKick={
            activeServer ? (uid) => kickMember(activeServer.id, uid) : undefined
          }
        />
      )}
    </div>
  );
}
