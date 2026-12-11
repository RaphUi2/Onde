import type { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  increment,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import {
  generateId,
  generateInviteCode,
  makeDmThreadId,
  normalizeChannelSlug,
  sanitizeString,
  sanitizeUsername,
  SCHEMA_LIMITS,
} from './validation';
import type {
  ChannelType,
  ReactionKey,
  ReactionsMap,
  Server,
  ServerRole,
  UserPublic,
  UserStatus,
} from '../types/onde';

const STARTER_CRESTS = [
  '/src/assets/images/server_crest_design_1797027375225.jpg',
  '/src/assets/images/server_crest_code_1797027372652.jpg',
  '/src/assets/images/server_crest_gaming_1797027373558.jpg',
];

export const SERVER_COLORS = ['#F97316', '#0EA5E9', '#10B981', '#EAB308', '#F43F5E', '#64748B'];

export async function ensureUserProfile(firebaseUser: User): Promise<UserPublic> {
  const userPath = `users/${firebaseUser.uid}`;
  const userRef = doc(db, 'users', firebaseUser.uid);
  const privateRef = doc(db, 'users', firebaseUser.uid, 'private', 'info');

  try {
    const snap = await getDoc(userRef);
    if (snap.exists()) {
      const existing = snap.data() as UserPublic;
      if (existing.status === 'offline') {
        await updateDoc(userRef, {
          status: 'online',
          updatedAt: serverTimestamp(),
        });
        return { ...existing, status: 'online' };
      }
      return existing;
    }

    const displayName = sanitizeString(
      firebaseUser.displayName || firebaseUser.email?.split('@')[0] || 'Membre Onde',
      SCHEMA_LIMITS.DISPLAY_NAME_MAX
    );
    const username = sanitizeUsername(
      firebaseUser.email?.split('@')[0] || displayName
    );
    const accentColor = SERVER_COLORS[Math.floor(Math.random() * SERVER_COLORS.length)];

    const publicPayload: Omit<UserPublic, 'createdAt' | 'updatedAt'> & {
      createdAt: ReturnType<typeof serverTimestamp>;
      updatedAt: ReturnType<typeof serverTimestamp>;
    } = {
      uid: firebaseUser.uid,
      username,
      displayName,
      ...(firebaseUser.photoURL ? { avatarUrl: sanitizeString(firebaseUser.photoURL, SCHEMA_LIMITS.URL_MAX) } : {}),
      bio: 'Présent sur Onde.',
      status: 'online',
      statusText: '',
      accentColor,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    const batch = writeBatch(db);
    batch.set(userRef, publicPayload);
    batch.set(privateRef, {
      uid: firebaseUser.uid,
      email: sanitizeString(firebaseUser.email || 'membre@onde.app', 160),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await batch.commit();

    return {
      uid: firebaseUser.uid,
      username,
      displayName,
      avatarUrl: firebaseUser.photoURL || undefined,
      bio: 'Présent sur Onde.',
      status: 'online',
      statusText: '',
      accentColor,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, userPath);
  }
}

export async function updateUserProfile(
  uid: string,
  updates: {
    displayName?: string;
    username?: string;
    bio?: string;
    status?: UserStatus;
    statusText?: string;
    accentColor?: string;
  }
): Promise<void> {
  const userPath = `users/${uid}`;
  try {
    const clean: Record<string, unknown> = {
      updatedAt: serverTimestamp(),
    };
    if (updates.displayName !== undefined) {
      clean.displayName = sanitizeString(updates.displayName, SCHEMA_LIMITS.DISPLAY_NAME_MAX) || 'Membre';
    }
    if (updates.username !== undefined) {
      clean.username = sanitizeUsername(updates.username);
    }
    if (updates.bio !== undefined) {
      clean.bio = sanitizeString(updates.bio, SCHEMA_LIMITS.BIO_MAX);
    }
    if (updates.status !== undefined) {
      clean.status = updates.status;
    }
    if (updates.statusText !== undefined) {
      clean.statusText = sanitizeString(updates.statusText, SCHEMA_LIMITS.STATUS_TEXT_MAX);
    }
    if (updates.accentColor !== undefined) {
      clean.accentColor = sanitizeString(updates.accentColor, 20);
    }
    await updateDoc(doc(db, 'users', uid), clean);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, userPath);
  }
}

export async function createServer(
  input: {
    name: string;
    description: string;
    isPublic: boolean;
    bannerColor: string;
    iconUrl?: string;
    customId?: string;
    starterChannels?: Array<{ name: string; topic: string; type: ChannelType; category: string }>;
  },
  user: UserPublic
): Promise<string> {
  const serverId = input.customId || generateId('srv');
  const inviteCode = generateInviteCode();
  const cleanName = sanitizeString(input.name, SCHEMA_LIMITS.SERVER_NAME_MAX) || 'Nouvel Espace';
  const cleanDesc = sanitizeString(input.description, SCHEMA_LIMITS.SERVER_DESC_MAX);
  const cleanIcon = input.iconUrl ? sanitizeString(input.iconUrl, SCHEMA_LIMITS.URL_MAX) : undefined;

  const path = `servers/${serverId}`;
  try {
    const batch = writeBatch(db);
    const serverRef = doc(db, 'servers', serverId);
    const memberRef = doc(db, 'servers', serverId, 'members', user.uid);
    const membershipRef = doc(db, 'users', user.uid, 'memberships', serverId);
    const inviteRef = doc(db, 'invites', inviteCode);

    batch.set(serverRef, {
      id: serverId,
      name: cleanName,
      description: cleanDesc,
      ...(cleanIcon ? { iconUrl: cleanIcon } : {}),
      bannerColor: sanitizeString(input.bannerColor || '#F97316', 20),
      ownerId: user.uid,
      inviteCode,
      isPublic: input.isPublic,
      memberCount: 1,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    batch.set(memberRef, {
      uid: user.uid,
      serverId,
      role: 'owner',
      joinedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    batch.set(membershipRef, {
      serverId,
      userId: user.uid,
      serverName: cleanName,
      ...(cleanIcon ? { serverIconUrl: cleanIcon } : {}),
      role: 'owner',
      joinedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    batch.set(inviteRef, {
      code: inviteCode,
      serverId,
      serverName: cleanName,
      ...(cleanIcon ? { serverIconUrl: cleanIcon } : {}),
      createdBy: user.uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    const channels = input.starterChannels || [
      {
        name: 'général',
        topic: 'Discussions générales de la communauté',
        type: 'text' as ChannelType,
        category: 'Salons textuels',
      },
      {
        name: 'annonces',
        topic: 'Actualités et informations importantes',
        type: 'announcement' as ChannelType,
        category: 'Salons textuels',
      },
      {
        name: 'Salon vocal',
        topic: 'Discussion audio en direct',
        type: 'voice' as ChannelType,
        category: 'Salons vocaux',
      },
    ];

    channels.forEach((ch, idx) => {
      const chId = generateId('ch');
      const chRef = doc(db, 'servers', serverId, 'channels', chId);
      batch.set(chRef, {
        id: chId,
        serverId,
        name: ch.type === 'voice' ? sanitizeString(ch.name, SCHEMA_LIMITS.CHANNEL_NAME_MAX) : normalizeChannelSlug(ch.name),
        topic: sanitizeString(ch.topic, SCHEMA_LIMITS.CHANNEL_TOPIC_MAX),
        type: ch.type,
        category: sanitizeString(ch.category, SCHEMA_LIMITS.CHANNEL_CATEGORY_MAX),
        position: idx,
        createdBy: user.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    });

    await batch.commit();
    return serverId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function seedStarterCommunities(user: UserPublic): Promise<void> {
  const starters = [
    {
      customId: 'atelier_sonore',
      name: 'Atelier Sonore',
      description: 'Design interactif, direction artistique, typographie et production audio.',
      bannerColor: '#F97316',
      iconUrl: STARTER_CRESTS[0],
      isPublic: true,
      starterChannels: [
        { name: 'général', topic: 'Échanges ouverts sur le design et la création', type: 'text' as ChannelType, category: 'Studio' },
        { name: 'critiques-visuelles', topic: 'Partagez vos maquettes et interfaces en cours', type: 'text' as ChannelType, category: 'Studio' },
        { name: 'annonces', topic: 'Actualités et lancements du collectif', type: 'announcement' as ChannelType, category: 'Studio' },
        { name: 'Cabine Audio', topic: 'Session d’écoute et co-design en direct', type: 'voice' as ChannelType, category: 'Salons vocaux' },
      ],
    },
    {
      customId: 'systeme_code',
      name: 'Système & Code',
      description: 'Architecture logicielle, TypeScript, WebRTC et systèmes distribués.',
      bannerColor: '#0EA5E9',
      iconUrl: STARTER_CRESTS[1],
      isPublic: true,
      starterChannels: [
        { name: 'général', topic: 'Veille technique et retours d’expérience', type: 'text' as ChannelType, category: 'Ingénierie' },
        { name: 'architecture-web', topic: 'React, performance et sécurité temps réel', type: 'text' as ChannelType, category: 'Ingénierie' },
        { name: 'Pair Programming', topic: 'Relecture de code et débogage vocal', type: 'voice' as ChannelType, category: 'Salons vocaux' },
      ],
    },
    {
      customId: 'ligue_nocturne',
      name: 'Ligue Nocturne',
      description: 'Sessions coopératives, tournois communautaires et soirées vocales.',
      bannerColor: '#10B981',
      iconUrl: STARTER_CRESTS[2],
      isPublic: true,
      starterChannels: [
        { name: 'taverne', topic: 'Retrouvez vos coéquipiers pour la soirée', type: 'text' as ChannelType, category: 'Communauté' },
        { name: 'tournois', topic: 'Calendrier des matchs et résultats', type: 'announcement' as ChannelType, category: 'Communauté' },
        { name: 'Escouade Alpha', topic: 'Audio faible latence pour vos parties', type: 'voice' as ChannelType, category: 'Salons vocaux' },
      ],
    },
  ];

  for (const starter of starters) {
    const snap = await getDoc(doc(db, 'servers', starter.customId));
    if (!snap.exists()) {
      await createServer(starter, user);
    }
  }
}

export async function joinServer(
  server: Server,
  user: UserPublic,
  inviteCode?: string
): Promise<void> {
  const path = `servers/${server.id}/members/${user.uid}`;
  try {
    const existingMember = await getDoc(doc(db, 'servers', server.id, 'members', user.uid));
    if (existingMember.exists()) {
      // Ensure local membership index exists
      const membershipRef = doc(db, 'users', user.uid, 'memberships', server.id);
      const mSnap = await getDoc(membershipRef);
      if (!mSnap.exists()) {
        await setDoc(membershipRef, {
          serverId: server.id,
          userId: user.uid,
          serverName: server.name,
          ...(server.iconUrl ? { serverIconUrl: server.iconUrl } : {}),
          role: existingMember.data().role || 'member',
          joinedAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      return;
    }

    const batch = writeBatch(db);
    batch.set(doc(db, 'servers', server.id, 'members', user.uid), {
      uid: user.uid,
      serverId: server.id,
      role: 'member',
      ...(inviteCode ? { inviteCode } : {}),
      joinedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'users', user.uid, 'memberships', server.id), {
      serverId: server.id,
      userId: user.uid,
      serverName: server.name,
      ...(server.iconUrl ? { serverIconUrl: server.iconUrl } : {}),
      role: 'member',
      joinedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(db, 'servers', server.id), {
      memberCount: increment(1),
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function joinServerByInviteCode(
  rawCode: string,
  user: UserPublic
): Promise<{ status: 'joined' | 'already' | 'not_found'; server?: Server }> {
  const code = rawCode.trim().toUpperCase();
  if (!SCHEMA_LIMITS.INVITE_CODE_PATTERN.test(code) || code.length < SCHEMA_LIMITS.INVITE_CODE_MIN) {
    return { status: 'not_found' };
  }

  try {
    const inviteSnap = await getDoc(doc(db, 'invites', code));
    if (!inviteSnap.exists()) {
      return { status: 'not_found' };
    }
    const { serverId } = inviteSnap.data() as { serverId: string };
    const existingMember = await getDoc(doc(db, 'servers', serverId, 'members', user.uid));
    if (existingMember.exists()) {
      const serverSnap = await getDoc(doc(db, 'servers', serverId));
      return { status: 'already', server: serverSnap.exists() ? (serverSnap.data() as Server) : undefined };
    }

    // Join using inviteCode
    const batch = writeBatch(db);
    batch.set(doc(db, 'servers', serverId, 'members', user.uid), {
      uid: user.uid,
      serverId,
      role: 'member',
      inviteCode: code,
      joinedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'users', user.uid, 'memberships', serverId), {
      serverId,
      userId: user.uid,
      serverName: inviteSnap.data().serverName || 'Espace',
      ...(inviteSnap.data().serverIconUrl ? { serverIconUrl: inviteSnap.data().serverIconUrl } : {}),
      role: 'member',
      joinedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(db, 'servers', serverId), {
      memberCount: increment(1),
      updatedAt: serverTimestamp(),
    });
    await batch.commit();

    const serverSnap = await getDoc(doc(db, 'servers', serverId));
    return { status: 'joined', server: serverSnap.exists() ? (serverSnap.data() as Server) : undefined };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `invites/${code}`);
  }
}

export async function leaveServer(serverId: string, uid: string): Promise<void> {
  const path = `servers/${serverId}/members/${uid}`;
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'servers', serverId, 'members', uid));
    batch.delete(doc(db, 'users', uid, 'memberships', serverId));
    batch.update(doc(db, 'servers', serverId), {
      memberCount: increment(-1),
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function updateServerDetails(
  serverId: string,
  ownerUid: string,
  updates: { name: string; description: string; isPublic: boolean; bannerColor: string }
): Promise<void> {
  const path = `servers/${serverId}`;
  const cleanName = sanitizeString(updates.name, SCHEMA_LIMITS.SERVER_NAME_MAX) || 'Espace';
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'servers', serverId), {
      name: cleanName,
      description: sanitizeString(updates.description, SCHEMA_LIMITS.SERVER_DESC_MAX),
      isPublic: updates.isPublic,
      bannerColor: sanitizeString(updates.bannerColor, 20),
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(db, 'users', ownerUid, 'memberships', serverId), {
      serverName: cleanName,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteServer(serverId: string, ownerUid: string): Promise<void> {
  const path = `servers/${serverId}`;
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'servers', serverId));
    batch.delete(doc(db, 'users', ownerUid, 'memberships', serverId));
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function createChannel(
  serverId: string,
  input: { name: string; topic: string; type: ChannelType; category: string; position: number },
  uid: string
): Promise<string> {
  const channelId = generateId('ch');
  const path = `servers/${serverId}/channels/${channelId}`;
  try {
    await setDoc(doc(db, 'servers', serverId, 'channels', channelId), {
      id: channelId,
      serverId,
      name:
        input.type === 'voice'
          ? sanitizeString(input.name, SCHEMA_LIMITS.CHANNEL_NAME_MAX) || 'Salon vocal'
          : normalizeChannelSlug(input.name),
      topic: sanitizeString(input.topic, SCHEMA_LIMITS.CHANNEL_TOPIC_MAX),
      type: input.type,
      category: sanitizeString(input.category || 'Général', SCHEMA_LIMITS.CHANNEL_CATEGORY_MAX),
      position: Math.max(0, Math.min(500, input.position)),
      createdBy: uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return channelId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteChannel(serverId: string, channelId: string): Promise<void> {
  const path = `servers/${serverId}/channels/${channelId}`;
  try {
    await deleteDoc(doc(db, 'servers', serverId, 'channels', channelId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function sendChannelMessage(params: {
  serverId: string;
  channelId: string;
  author: UserPublic;
  content: string;
  replyTo?: { id: string; authorName: string; snippet: string } | null;
}): Promise<void> {
  const cleanContent = sanitizeString(params.content, SCHEMA_LIMITS.MESSAGE_CONTENT_MAX);
  if (!cleanContent) return;

  const msgId = generateId('msg');
  const path = `servers/${params.serverId}/channels/${params.channelId}/messages/${msgId}`;
  try {
    await setDoc(doc(db, 'servers', params.serverId, 'channels', params.channelId, 'messages', msgId), {
      id: msgId,
      serverId: params.serverId,
      channelId: params.channelId,
      authorId: params.author.uid,
      authorName: sanitizeString(params.author.displayName, SCHEMA_LIMITS.DISPLAY_NAME_MAX),
      ...(params.author.avatarUrl ? { authorAvatar: sanitizeString(params.author.avatarUrl, SCHEMA_LIMITS.URL_MAX) } : {}),
      content: cleanContent,
      ...(params.replyTo
        ? {
            replyToId: params.replyTo.id,
            replyToAuthor: sanitizeString(params.replyTo.authorName, SCHEMA_LIMITS.DISPLAY_NAME_MAX),
            replyToSnippet: sanitizeString(params.replyTo.snippet, 140),
          }
        : {}),
      isPinned: false,
      reactions: {},
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function editChannelMessage(
  serverId: string,
  channelId: string,
  messageId: string,
  content: string
): Promise<void> {
  const cleanContent = sanitizeString(content, SCHEMA_LIMITS.MESSAGE_CONTENT_MAX);
  if (!cleanContent) return;
  const path = `servers/${serverId}/channels/${channelId}/messages/${messageId}`;
  try {
    await updateDoc(doc(db, 'servers', serverId, 'channels', channelId, 'messages', messageId), {
      content: cleanContent,
      editedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function toggleChannelPin(
  serverId: string,
  channelId: string,
  messageId: string,
  nextPinned: boolean
): Promise<void> {
  const path = `servers/${serverId}/channels/${channelId}/messages/${messageId}`;
  try {
    await updateDoc(doc(db, 'servers', serverId, 'channels', channelId, 'messages', messageId), {
      isPinned: nextPinned,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function toggleChannelReaction(
  serverId: string,
  channelId: string,
  messageId: string,
  currentReactions: ReactionsMap,
  key: ReactionKey,
  uid: string
): Promise<void> {
  const path = `servers/${serverId}/channels/${channelId}/messages/${messageId}`;
  const list = currentReactions[key] || [];
  const exists = list.includes(uid);
  const nextList = exists ? list.filter((id) => id !== uid) : [...list, uid].slice(0, 200);
  const nextReactions: ReactionsMap = { ...currentReactions };
  if (nextList.length === 0) {
    delete nextReactions[key];
  } else {
    nextReactions[key] = nextList;
  }

  try {
    await updateDoc(doc(db, 'servers', serverId, 'channels', channelId, 'messages', messageId), {
      reactions: nextReactions,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteChannelMessage(
  serverId: string,
  channelId: string,
  messageId: string
): Promise<void> {
  const path = `servers/${serverId}/channels/${channelId}/messages/${messageId}`;
  try {
    await deleteDoc(doc(db, 'servers', serverId, 'channels', channelId, 'messages', messageId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function updateMemberRole(
  serverId: string,
  targetUid: string,
  role: Exclude<ServerRole, 'owner'>
): Promise<void> {
  const path = `servers/${serverId}/members/${targetUid}`;
  try {
    await updateDoc(doc(db, 'servers', serverId, 'members', targetUid), {
      role,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function kickMember(serverId: string, targetUid: string): Promise<void> {
  const path = `servers/${serverId}/members/${targetUid}`;
  try {
    await deleteDoc(doc(db, 'servers', serverId, 'members', targetUid));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function openOrCreateDmThread(currentUid: string, otherUid: string): Promise<string> {
  const threadId = makeDmThreadId(currentUid, otherUid);
  const path = `dmThreads/${threadId}`;
  try {
    const ref = doc(db, 'dmThreads', threadId);
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        id: threadId,
        participantIds: [currentUid, otherUid].sort(),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    return threadId;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function sendDmMessage(
  threadId: string,
  author: UserPublic,
  content: string
): Promise<void> {
  const cleanContent = sanitizeString(content, SCHEMA_LIMITS.MESSAGE_CONTENT_MAX);
  if (!cleanContent) return;

  const msgId = generateId('dm');
  const path = `dmThreads/${threadId}/messages/${msgId}`;
  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'dmThreads', threadId, 'messages', msgId), {
      id: msgId,
      threadId,
      authorId: author.uid,
      authorName: sanitizeString(author.displayName, SCHEMA_LIMITS.DISPLAY_NAME_MAX),
      ...(author.avatarUrl ? { authorAvatar: sanitizeString(author.avatarUrl, SCHEMA_LIMITS.URL_MAX) } : {}),
      content: cleanContent,
      reactions: {},
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(db, 'dmThreads', threadId), {
      lastMessageText: sanitizeString(cleanContent, SCHEMA_LIMITS.DM_PREVIEW_MAX),
      lastMessageAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function editDmMessage(threadId: string, messageId: string, content: string): Promise<void> {
  const cleanContent = sanitizeString(content, SCHEMA_LIMITS.MESSAGE_CONTENT_MAX);
  if (!cleanContent) return;
  const path = `dmThreads/${threadId}/messages/${messageId}`;
  try {
    await updateDoc(doc(db, 'dmThreads', threadId, 'messages', messageId), {
      content: cleanContent,
      editedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function toggleDmReaction(
  threadId: string,
  messageId: string,
  currentReactions: ReactionsMap,
  key: ReactionKey,
  uid: string
): Promise<void> {
  const path = `dmThreads/${threadId}/messages/${messageId}`;
  const list = currentReactions[key] || [];
  const exists = list.includes(uid);
  const nextList = exists ? list.filter((id) => id !== uid) : [...list, uid].slice(0, 200);
  const nextReactions: ReactionsMap = { ...currentReactions };
  if (nextList.length === 0) {
    delete nextReactions[key];
  } else {
    nextReactions[key] = nextList;
  }

  try {
    await updateDoc(doc(db, 'dmThreads', threadId, 'messages', messageId), {
      reactions: nextReactions,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteDmMessage(threadId: string, messageId: string): Promise<void> {
  const path = `dmThreads/${threadId}/messages/${messageId}`;
  try {
    await deleteDoc(doc(db, 'dmThreads', threadId, 'messages', messageId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
