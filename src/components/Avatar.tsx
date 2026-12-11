import { useState } from 'react';
import type { UserStatus } from '../types/onde';

interface AvatarProps {
  name: string;
  src?: string;
  accentColor?: string;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  status?: UserStatus;
  speaking?: boolean;
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<AvatarProps['size']>, string> = {
  xs: 'w-6 h-6 text-[11px]',
  sm: 'w-8 h-8 text-xs',
  md: 'w-9 h-9 text-sm',
  lg: 'w-12 h-12 text-base',
  xl: 'w-16 h-16 text-xl',
};

const STATUS_COLORS: Record<UserStatus, string> = {
  online: 'bg-emerald-500',
  idle: 'bg-amber-500',
  dnd: 'bg-rose-500',
  offline: 'bg-zinc-500',
};

export function Avatar({
  name,
  src,
  accentColor = '#F97316',
  size = 'md',
  status,
  speaking = false,
  className = '',
}: AvatarProps) {
  const [failed, setFailed] = useState(false);
  const initials = name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('') || 'O';

  return (
    <div
      className={`relative inline-flex shrink-0 items-center justify-center rounded-full select-none ${
        SIZE_CLASSES[size]
      } ${speaking ? 'ring-2 ring-emerald-400 ring-offset-2 ring-offset-[#11141B]' : ''} ${className}`}
    >
      {src && !failed ? (
        <img
          src={src}
          alt={name}
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          className="w-full h-full object-cover rounded-full bg-[#1C212B]"
        />
      ) : (
        <div
          className="w-full h-full rounded-full flex items-center justify-center font-display font-semibold text-white"
          style={{ backgroundColor: accentColor }}
        >
          {initials}
        </div>
      )}

      {status && (
        <span
          title={
            status === 'online'
              ? 'En ligne'
              : status === 'idle'
              ? 'Absent'
              : status === 'dnd'
              ? 'Ne pas déranger'
              : 'Hors ligne'
          }
          className={`absolute -bottom-0.5 -right-0.5 block w-3 h-3 rounded-full border-2 border-[#11141B] ${STATUS_COLORS[status]}`}
        />
      )}
    </div>
  );
}
