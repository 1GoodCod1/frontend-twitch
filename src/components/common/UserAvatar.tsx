import { useState } from 'react';
import { getTwitchAvatarUrl } from '../../utils/avatar';

interface UserAvatarProps {
  url?: string | null;
  username: string;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

export function UserAvatar({
  url,
  username,
  size = 'md',
  className = '',
}: UserAvatarProps) {
  const [loadError, setLoadError] = useState(false);

  const dimensionClass = {
    sm: 'h-8 w-8 text-xs',
    md: 'h-10 w-10 text-sm',
    lg: 'h-12 w-12 text-base',
  }[size];

  const targetSize = size === 'lg' ? 150 : 70;
  const avatarSrc = !loadError && url ? getTwitchAvatarUrl(url, targetSize) : null;
  const initial = (username?.trim() || '?').slice(0, 1).toUpperCase();

  if (avatarSrc) {
    return (
      <img
        src={avatarSrc}
        alt={username}
        onError={() => setLoadError(true)}
        className={`${dimensionClass} shrink-0 rounded-full object-cover ring-1 ring-mist/15 ${className}`}
      />
    );
  }

  return (
    <div
      className={`${dimensionClass} grid shrink-0 place-items-center rounded-full bg-veil font-semibold text-mist ring-1 ring-line ${className}`}
      aria-label={username}
    >
      {initial}
    </div>
  );
}

