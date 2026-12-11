import { Crown, Shield, ShieldCheck } from 'lucide-react';
import { Avatar } from './Avatar';
import type { ServerMember, ServerRole, UserPublic } from '../types/onde';

interface MemberSidebarProps {
  members: ServerMember[];
  usersMap: Record<string, UserPublic>;
  currentUid: string;
  onSelectMember: (user: UserPublic, member: ServerMember) => void;
}

const ROLE_ORDER: ServerRole[] = ['owner', 'admin', 'moderator', 'member'];

const ROLE_LABELS: Record<ServerRole, string> = {
  owner: 'Fondateur',
  admin: 'Administrateurs',
  moderator: 'Modérateurs',
  member: 'Membres',
};

export function MemberSidebar({
  members,
  usersMap,
  currentUid,
  onSelectMember,
}: MemberSidebarProps) {
  return (
    <aside className="w-60 shrink-0 bg-[#10131A] border-l border-white/[0.07] overflow-y-auto p-3 space-y-5 hidden lg:block">
      {ROLE_ORDER.map((role) => {
        const group = members.filter((m) => m.role === role);
        if (group.length === 0) return null;

        return (
          <div key={role} className="space-y-1.5">
            <div className="px-2 flex items-center justify-between text-[11px] font-semibold text-[#8E96A4] tracking-wide">
              <span>{ROLE_LABELS[role]}</span>
              <span className="font-mono tabular-nums">{group.length}</span>
            </div>
            <div className="space-y-0.5">
              {group.map((m) => {
                const profile = usersMap[m.uid] || {
                  uid: m.uid,
                  username: 'membre',
                  displayName: 'Membre Onde',
                  status: 'offline',
                  accentColor: '#64748B',
                };
                const isMe = m.uid === currentUid;

                return (
                  <button
                    key={m.uid}
                    type="button"
                    onClick={() => onSelectMember(profile, m)}
                    className="w-full flex items-center gap-2.5 px-2 py-1.5 rounded-lg hover:bg-white/[0.06] transition-colors text-left cursor-pointer"
                  >
                    <Avatar
                      name={m.nickname || profile.displayName}
                      src={profile.avatarUrl}
                      accentColor={profile.accentColor}
                      size="sm"
                      status={profile.status}
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <span className="text-sm font-medium text-[#E5E7EB] truncate">
                          {m.nickname || profile.displayName}
                        </span>
                        {isMe && <span className="text-[11px] text-[#6B7280]">(Vous)</span>}
                        {role === 'owner' && <Crown className="w-3.5 h-3.5 text-[#F97316] shrink-0" />}
                        {role === 'admin' && <ShieldCheck className="w-3.5 h-3.5 text-sky-400 shrink-0" />}
                        {role === 'moderator' && <Shield className="w-3.5 h-3.5 text-emerald-400 shrink-0" />}
                      </div>
                      {profile.statusText && (
                        <p className="text-[11px] text-[#8E96A4] truncate">{profile.statusText}</p>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        );
      })}
    </aside>
  );
}
