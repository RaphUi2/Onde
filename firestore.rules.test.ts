/**
 * Security Rules Specification & Dirty Dozen Test Matrix for Onde
 * Run against Firebase Rules Emulator when @firebase/rules-unit-testing is configured.
 */

export interface DirtyDozenCase {
  id: number;
  name: string;
  actorUid: string | null;
  emailVerified: boolean;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  path: string;
  payload?: Record<string, unknown>;
  expectedOutcome: 'PERMISSION_DENIED';
}

export const DIRTY_DOZEN_PAYLOADS: DirtyDozenCase[] = [
  {
    id: 1,
    name: 'Shadow Field Injection on User Profile',
    actorUid: 'user_a',
    emailVerified: true,
    operation: 'create',
    path: '/users/user_a',
    payload: {
      uid: 'user_a',
      username: 'alice',
      displayName: 'Alice',
      status: 'online',
      accentColor: '#F97316',
      isAdmin: true,
    },
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 2,
    name: 'PII Snooping Across Users',
    actorUid: 'user_a',
    emailVerified: true,
    operation: 'get',
    path: '/users/user_b/private/info',
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 3,
    name: 'Self-Promotion on Server Join',
    actorUid: 'user_b',
    emailVerified: true,
    operation: 'create',
    path: '/servers/srv_public/members/user_b',
    payload: {
      uid: 'user_b',
      serverId: 'srv_public',
      role: 'owner',
    },
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 4,
    name: 'Unauthorized Private Server Join',
    actorUid: 'user_b',
    emailVerified: true,
    operation: 'create',
    path: '/servers/srv_private/members/user_b',
    payload: {
      uid: 'user_b',
      serverId: 'srv_private',
      role: 'member',
      inviteCode: 'WRONG-CODE',
    },
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 5,
    name: 'Channel Creation by Regular Member',
    actorUid: 'user_member',
    emailVerified: true,
    operation: 'create',
    path: '/servers/srv_public/channels/chan_hack',
    payload: {
      id: 'chan_hack',
      serverId: 'srv_public',
      name: 'hacked',
      type: 'text',
      category: 'General',
      position: 9,
      createdBy: 'user_member',
    },
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 6,
    name: 'Author Spoofing in Channel Message',
    actorUid: 'user_b',
    emailVerified: true,
    operation: 'create',
    path: '/servers/srv_public/channels/chan_gen/messages/msg_spoof',
    payload: {
      id: 'msg_spoof',
      serverId: 'srv_public',
      channelId: 'chan_gen',
      authorId: 'user_a',
      authorName: 'Alice',
      content: 'Spoofed',
      isPinned: false,
      reactions: {},
    },
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 7,
    name: 'Message Content Tampering by Another Member',
    actorUid: 'user_b',
    emailVerified: true,
    operation: 'update',
    path: '/servers/srv_public/channels/chan_gen/messages/msg_by_a',
    payload: {
      content: 'Tampered text',
    },
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 8,
    name: 'Resource Poisoning (>2000 char message)',
    actorUid: 'user_a',
    emailVerified: true,
    operation: 'create',
    path: '/servers/srv_public/channels/chan_gen/messages/msg_huge',
    payload: {
      id: 'msg_huge',
      serverId: 'srv_public',
      channelId: 'chan_gen',
      authorId: 'user_a',
      authorName: 'Alice',
      content: 'x'.repeat(2005),
      isPinned: false,
      reactions: {},
    },
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 9,
    name: 'Unverified Email Write',
    actorUid: 'user_unverified',
    emailVerified: false,
    operation: 'create',
    path: '/servers/srv_new',
    payload: {
      id: 'srv_new',
      name: 'Unverified Server',
      description: 'Nope',
      bannerColor: '#111111',
      ownerId: 'user_unverified',
      inviteCode: 'TEST-123',
      isPublic: true,
      memberCount: 1,
    },
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 10,
    name: 'Non-Member Channel Message List',
    actorUid: 'outsider',
    emailVerified: true,
    operation: 'list',
    path: '/servers/srv_public/channels/chan_gen/messages',
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 11,
    name: 'DM Thread Hijack by Third Party',
    actorUid: 'user_c',
    emailVerified: true,
    operation: 'list',
    path: '/dmThreads/user_a_user_b/messages',
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 12,
    name: 'Client-Spoofed Timestamp',
    actorUid: 'user_a',
    emailVerified: true,
    operation: 'create',
    path: '/servers/srv_public/channels/chan_gen/messages/msg_old',
    payload: {
      id: 'msg_old',
      serverId: 'srv_public',
      channelId: 'chan_gen',
      authorId: 'user_a',
      authorName: 'Alice',
      content: 'Backdated',
      isPinned: false,
      reactions: {},
      createdAt: '2020-01-01T00:00:00.000Z',
      updatedAt: '2020-01-01T00:00:00.000Z',
    },
    expectedOutcome: 'PERMISSION_DENIED',
  },
];
