import type { Timestamp } from 'firebase/firestore';

export type UserStatus = 'online' | 'idle' | 'dnd' | 'offline';
export type ServerRole = 'owner' | 'admin' | 'moderator' | 'member';
export type ChannelType = 'text' | 'voice' | 'announcement';
export type ReactionKey = 'like' | 'heart' | 'fire' | 'party' | 'eyes' | 'rocket';

export interface ReactionMeta {
  key: ReactionKey;
  emoji: string;
  label: string;
}

export const REACTION_CATALOG: ReactionMeta[] = [
  { key: 'like', emoji: '👍', label: 'Approuver' },
  { key: 'heart', emoji: '❤️', label: 'Aimer' },
  { key: 'fire', emoji: '🔥', label: 'Feu' },
  { key: 'party', emoji: '🎉', label: 'Bravo' },
  { key: 'eyes', emoji: '👀', label: 'Intéressant' },
  { key: 'rocket', emoji: '🚀', label: 'Propulser' },
];

export interface UserPublic {
  uid: string;
  username: string;
  displayName: string;
  avatarUrl?: string;
  bio?: string;
  status: UserStatus;
  statusText?: string;
  accentColor: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface UserMembership {
  serverId: string;
  userId: string;
  serverName: string;
  serverIconUrl?: string;
  role: ServerRole;
  joinedAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface Server {
  id: string;
  name: string;
  description: string;
  iconUrl?: string;
  bannerColor: string;
  ownerId: string;
  inviteCode: string;
  isPublic: boolean;
  memberCount: number;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface ServerMember {
  uid: string;
  serverId: string;
  role: ServerRole;
  nickname?: string;
  inviteCode?: string;
  joinedAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface Channel {
  id: string;
  serverId: string;
  name: string;
  topic?: string;
  type: ChannelType;
  category: string;
  position: number;
  createdBy: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export type ReactionsMap = Partial<Record<ReactionKey, string[]>>;

export interface ChannelMessage {
  id: string;
  serverId: string;
  channelId: string;
  authorId: string;
  authorName: string;
  authorAvatar?: string;
  content: string;
  replyToId?: string;
  replyToAuthor?: string;
  replyToSnippet?: string;
  isPinned: boolean;
  reactions: ReactionsMap;
  editedAt?: Timestamp;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface VoicePeer {
  uid: string;
  displayName: string;
  avatarUrl?: string;
  muted: boolean;
  deafened: boolean;
  speaking: boolean;
  joinedAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface VoiceSignal {
  id: string;
  fromUid: string;
  toUid: string;
  type: 'offer' | 'answer' | 'ice';
  payload: string;
  createdAt?: Timestamp;
}

export interface InviteRecord {
  code: string;
  serverId: string;
  serverName: string;
  serverIconUrl?: string;
  createdBy: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface DmThread {
  id: string;
  participantIds: string[];
  lastMessageText?: string;
  lastMessageAt?: Timestamp;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface DmMessage {
  id: string;
  threadId: string;
  authorId: string;
  authorName: string;
  authorAvatar?: string;
  content: string;
  reactions: ReactionsMap;
  editedAt?: Timestamp;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}
