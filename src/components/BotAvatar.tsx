import { useEffect, useState } from 'react';
import type { BotPersona } from '../types/chat';

interface BotAvatarProps {
  persona: BotPersona;
  size?: 'sm' | 'md' | 'lg';
}

export function BotAvatar({ persona, size = 'md' }: BotAvatarProps) {
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    setImgError(false);
  }, [persona.avatarUrl]);

  const dims =
    size === 'sm'
      ? 'w-8 h-8 rounded-lg'
      : size === 'lg'
        ? 'w-20 h-20 rounded-2xl'
        : 'w-10 h-10 rounded-xl';

  const iconSize = size === 'lg' ? 'w-12 h-12' : size === 'sm' ? 'w-5 h-5' : 'w-6 h-6';

  if (persona.avatarUrl && !imgError) {
    return (
      <div
        className={`${dims} overflow-hidden shrink-0 border border-[#E2E0DA] dark:border-[#2A2D33] bg-[#EAE8E1] dark:bg-[#23252A]`}
      >
        <img
          key={persona.avatarUrl}
          src={persona.avatarUrl}
          alt={`${persona.name} robot avatar`}
          referrerPolicy="no-referrer"
          onError={() => setImgError(true)}
          className="w-full h-full object-cover"
        />
      </div>
    );
  }

  return (
    <div
      className={`${dims} shrink-0 flex items-center justify-center border border-[#E2E0DA] dark:border-[#2A2D33] bg-[#EAE8E1] dark:bg-[#23252A] text-[#18191B] dark:text-[#F1F0EC]`}
      aria-label={`${persona.name} unit badge`}
    >
      <svg viewBox="0 0 40 40" className={iconSize} fill="none" aria-hidden="true">
        <rect
          x="6"
          y="9"
          width="28"
          height="22"
          rx="5"
          fill="#E2E0DA"
          stroke="currentColor"
          strokeWidth="2.2"
        />
        <rect
          x="11"
          y="15"
          width="7"
          height="5"
          rx="1.2"
          fill={persona.accentHex || '#2563EB'}
        />
        <rect
          x="22"
          y="15"
          width="7"
          height="5"
          rx="1.2"
          fill={persona.accentHex || '#2563EB'}
        />
        <path
          d="M12 25.5H28"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
      </svg>
    </div>
  );
}
