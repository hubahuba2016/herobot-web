import type { BotPersona } from '../types/chat';

interface BotAvatarProps {
  persona: BotPersona;
  size?: 'sm' | 'md' | 'lg';
}

export function BotAvatar({ persona, size = 'md' }: BotAvatarProps) {
  const dims =
    size === 'sm'
      ? 'w-8 h-8 rounded-lg'
      : size === 'lg'
        ? 'w-20 h-20 rounded-2xl'
        : 'w-10 h-10 rounded-xl';

  const iconSize = size === 'lg' ? 'w-12 h-12' : size === 'sm' ? 'w-5 h-5' : 'w-6 h-6';

  return (
    <div
      className={`${dims} shrink-0 flex items-center justify-center border border-[#E2E0DA] dark:border-[#2A2D33] bg-[#EAE8E1] dark:bg-[#23252A] text-[#18191B] dark:text-[#F1F0EC]`}
      aria-label={`${persona.name} unit badge`}
    >
      {persona.id === 'atlas' ? (
        <svg viewBox="0 0 40 40" className={iconSize} fill="none" aria-hidden="true">
          <rect x="6" y="8" width="28" height="24" rx="7" fill="#F5F4F0" stroke="currentColor" strokeWidth="2.2" />
          <circle cx="20" cy="20" r="9" fill="#D9D6CE" stroke="currentColor" strokeWidth="1.6" />
          <rect x="13" y="17.5" width="14" height="5" rx="2.5" fill="#E84D24" />
          <circle cx="10.5" cy="12.5" r="1.2" fill="currentColor" />
          <circle cx="29.5" cy="12.5" r="1.2" fill="currentColor" />
        </svg>
      ) : persona.id === 'pixel' ? (
        <svg viewBox="0 0 40 40" className={iconSize} fill="none" aria-hidden="true">
          <line x1="20" y1="3" x2="20" y2="9" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
          <circle cx="20" cy="3" r="2" fill="#2563EB" />
          <rect x="6" y="9" width="28" height="23" rx="5" fill="#DCE5F2" stroke="currentColor" strokeWidth="2.2" />
          <rect x="10" y="13" width="20" height="12" rx="2.5" fill="#18191B" />
          <rect x="13" y="17" width="4" height="4" rx="0.8" fill="#F59E0B" />
          <rect x="23" y="17" width="4" height="4" rx="0.8" fill="#F59E0B" />
          <rect x="16" y="27.5" width="8" height="2" rx="1" fill="currentColor" />
        </svg>
      ) : persona.id === 'scribe' ? (
        <svg viewBox="0 0 40 40" className={iconSize} fill="none" aria-hidden="true">
          <rect x="9" y="6" width="22" height="28" rx="11" fill="#32343A" stroke="currentColor" strokeWidth="2.2" />
          <rect x="13" y="12" width="14" height="8" rx="4" fill="#FDE68A" />
          <circle cx="20" cy="25" r="2.5" fill="#D97706" />
          <circle cx="20" cy="30.5" r="1.5" fill="#D97706" />
        </svg>
      ) : (
        <svg viewBox="0 0 40 40" className={iconSize} fill="none" aria-hidden="true">
          <rect x="6" y="9" width="28" height="22" rx="5" fill="#E2E0DA" stroke="currentColor" strokeWidth="2.2" />
          <rect x="11" y="15" width="7" height="5" rx="1.2" fill={persona.accentHex || '#0F766E'} />
          <rect x="22" y="15" width="7" height="5" rx="1.2" fill={persona.accentHex || '#0F766E'} />
          <path d="M12 25.5H28" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
        </svg>
      )}
    </div>
  );
}
