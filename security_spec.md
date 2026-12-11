# Onde Security Specification (Phase 0 TDD)

## 1. Data Invariants
1. **PII Isolation**: User emails reside exclusively in `/users/{userId}/private/info` and are readable/writable only by `userId == request.auth.uid`. Public profiles (`/users/{userId}`) never contain PII.
2. **Master Gate Membership**: No user may read or write channels, channel messages, voice peers, or voice signals for a server unless a corresponding `/servers/{serverId}/members/{request.auth.uid}` document exists.
3. **Private Server Join Gate**: Joining a non-public server requires either ownership (`server.ownerId == uid`) or a valid `inviteCode` matching `server.inviteCode`.
4. **Role Escalation Prevention**: A joining user can only create their `/servers/{serverId}/members/{uid}` document with `role == 'member'` (unless they are the server's `ownerId` creating their initial `owner` record). Only the server `owner` may promote/demote roles.
5. **Channel & Pin Authority**: Only server `owner` or `admin` members may create, rename, or delete channels. Only `owner`, `admin`, or `moderator` members may pin/unpin or delete other users' messages.
6. **Author & Identity Integrity**: Message `authorId`, VoicePeer `uid`, VoiceSignal `fromUid`, and Server `ownerId` must strictly equal `request.auth.uid` on creation and remain immutable on update.
7. **Temporal Integrity**: All `createdAt` and `updatedAt` timestamps must match `request.time`.
8. **Strict Key & Size Bounds**: Every write validates required + allowed keys (`hasAll` + `hasOnly` on create; `affectedKeys().hasOnly(...)` on update) and enforces string/list size bounds.
9. **DM Participant Isolation**: Only the two UIDs in `dmThreads/{threadId}.participantIds` may read or write the thread or its messages.

## 2. The "Dirty Dozen" Attack Payloads (All Must Return PERMISSION_DENIED)
1. **Shadow Field Injection on User Profile**: `POST /users/u1` with `{ uid: "u1", ..., isAdmin: true }`.
2. **PII Snooping Across Users**: `GET /users/u2/private/info` authenticated as `u1`.
3. **Self-Promotion on Server Join**: `POST /servers/s1/members/u2` with `{ uid: "u2", serverId: "s1", role: "owner", ... }` where `s1.ownerId == "u1"`.
4. **Unauthorized Private Server Join (Missing/Wrong Invite)**: `POST /servers/s_priv/members/u2` with `inviteCode: "FAKE-999"`.
5. **Channel Creation by Regular Member**: `POST /servers/s1/channels/c99` by `u2` whose role is `"member"`.
6. **Author Spoofing in Channel Message**: `POST /servers/s1/channels/c1/messages/m1` by `u2` with `authorId: "u1"`.
7. **Message Content Tampering by Another Member**: `UPDATE /servers/s1/channels/c1/messages/m1` (authored by `u1`) by `u2` changing `content`.
8. **Unbounded Payload / Resource Poisoning**: `POST /servers/s1/channels/c1/messages/m2` with `content` > 2000 chars or malformed doc ID `../bad`.
9. **Unauthenticated / Unverified Email Write**: `POST /servers/s1` with `email_verified: false`.
10. **Non-Member Channel Message Read / List**: `LIST /servers/s1/channels/c1/messages` by `u3` who is not in `/servers/s1/members`.
11. **DM Thread Hijack**: `GET /dmThreads/u1_u2/messages` by `u3` who is not in `participantIds`.
12. **Client-Spoofed Timestamp**: `POST /servers/s1/channels/c1/messages/m3` with `createdAt: new Date("2020-01-01")` instead of `request.time`.
