import React from 'react';

export function IconSpriteSheet() {
  return (
    <svg
      aria-hidden="true"
      className="hidden"
      width="0"
      height="0"
      xmlns="http://www.w3.org/2000/svg"
    >
      <defs>
        {/* 6 Custom Brewing Bad Duotone SVGs */}
        <symbol id="ico-periodic-tile" viewBox="0 0 24 24">
          <rect x="3" y="3" width="18" height="18" rx="2.5" fill="currentColor" fillOpacity="0.2" stroke="currentColor" strokeWidth="2" />
          <path d="M7.5 16V8h3.5a2 2 0 0 1 0 4H7.5m3.8 0a2 2 0 0 1 0 4H7.5" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M16 11v5m0-3.5c.8-1 1.8-1.5 2.5-1.5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
        </symbol>

        <symbol id="ico-blue-crystal" viewBox="0 0 24 24">
          <polygon points="12,2 19,8 16,21 8,21 5,8" fill="currentColor" fillOpacity="0.24" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
          <polyline points="5,8 12,11 19,8" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
          <line x1="12" y1="2" x2="12" y2="21" stroke="currentColor" strokeWidth="1.6" />
        </symbol>

        <symbol id="ico-chili-p" viewBox="0 0 24 24">
          <path d="M17 5c1 5-1.5 11.5-8 14.5-2.5 1-5-1-3.5-3.5 3-2.5 6.5-5.5 7.5-10.5 1-1.5 3-2 4-.5z" fill="currentColor" fillOpacity="0.24" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
          <path d="M16.5 5.5c.5-1.5 2-2.5 3.5-2.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        </symbol>

        <symbol id="ico-floorboard-hatch" viewBox="0 0 24 24">
          <rect x="3" y="5" width="18" height="14" rx="2" fill="currentColor" fillOpacity="0.2" stroke="currentColor" strokeWidth="2" />
          <line x1="3" y1="10" x2="21" y2="10" stroke="currentColor" strokeWidth="1.8" />
          <rect x="10" y="13" width="4" height="3" rx="0.8" fill="none" stroke="currentColor" strokeWidth="1.8" />
        </symbol>

        <symbol id="ico-turret-keyfob" viewBox="0 0 24 24">
          <rect x="6" y="4" width="12" height="16" rx="3" fill="currentColor" fillOpacity="0.2" stroke="currentColor" strokeWidth="2" />
          <circle cx="12" cy="10" r="2.2" fill="currentColor" />
          <line x1="12" y1="15" x2="12" y2="17" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        </symbol>

        <symbol id="ico-pixelilo-badge" viewBox="0 0 24 24">
          <path d="M5 7l2-3 3 3h4l3-3 2 3v9a4 4 0 0 1-4 4H9a4 4 0 0 1-4-4V7z" fill="currentColor" fillOpacity="0.22" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
          <rect x="9" y="11" width="2" height="2" fill="currentColor" />
          <rect x="13" y="11" width="2" height="2" fill="currentColor" />
          <line x1="11" y1="15" x2="13" y2="15" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        </symbol>

        {/* Phosphor Duotone Core Set (2px stroke + 0.2 fillOpacity via currentColor) */}
        <symbol id="ico-coffee-bean" viewBox="0 0 24 24">
          <ellipse cx="12" cy="12" rx="7" ry="9.5" transform="rotate(-24 12 12)" fill="currentColor" fillOpacity="0.2" stroke="currentColor" strokeWidth="2" />
          <path d="M8.5 5.2c3.5 3.5 3.5 10.1 7 13.6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        </symbol>

        <symbol id="ico-flame" viewBox="0 0 24 24">
          <path d="M12 2.5c3.5 4 6.5 6.8 6.5 11.2a6.5 6.5 0 0 1-13 0c0-2.8 1.5-5.3 3-7.2 0 1.8.9 2.7 1.8 3.2-.5-2.6.2-5.1 1.7-7.2z" fill="currentColor" fillOpacity="0.22" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
        </symbol>

        <symbol id="ico-flask" viewBox="0 0 24 24">
          <path d="M9 3h6m-5 0v5.5L5.2 18a2 2 0 0 0 1.8 3h10a2 2 0 0 0 1.8-3L14 8.5V3" fill="currentColor" fillOpacity="0.2" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          <line x1="7.5" y1="15" x2="16.5" y2="15" stroke="currentColor" strokeWidth="1.8" />
        </symbol>

        <symbol id="ico-milk" viewBox="0 0 24 24">
          <path d="M8 4h8l2 4v11a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2V8l2-4z" fill="currentColor" fillOpacity="0.2" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
          <line x1="6" y1="8" x2="18" y2="8" stroke="currentColor" strokeWidth="2" />
        </symbol>

        <symbol id="ico-drop" viewBox="0 0 24 24">
          <path d="M12 3.5C8.5 8 6 11.2 6 14.5a6 6 0 0 0 12 0c0-3.3-2.5-6.5-6-11z" fill="currentColor" fillOpacity="0.22" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
        </symbol>

        <symbol id="ico-cup" viewBox="0 0 24 24">
          <path d="M5 7h12v7a5 5 0 0 1-5 5h-2a5 5 0 0 1-5-5V7z" fill="currentColor" fillOpacity="0.2" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
          <path d="M17 9h2a2.5 2.5 0 0 1 0 5h-2" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        </symbol>

        <symbol id="ico-cookie" viewBox="0 0 24 24">
          <circle cx="12" cy="12" r="8.5" fill="currentColor" fillOpacity="0.2" stroke="currentColor" strokeWidth="2" />
          <circle cx="9.5" cy="9.5" r="1.1" fill="currentColor" />
          <circle cx="14.5" cy="10.5" r="1.1" fill="currentColor" />
          <circle cx="11" cy="14.8" r="1.1" fill="currentColor" />
        </symbol>

        <symbol id="ico-map" viewBox="0 0 24 24">
          <polygon points="3,6 9,4 15,6 21,4 21,18 15,20 9,18 3,20" fill="currentColor" fillOpacity="0.2" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
          <line x1="9" y1="4" x2="9" y2="18" stroke="currentColor" strokeWidth="1.8" />
          <line x1="15" y1="6" x2="15" y2="20" stroke="currentColor" strokeWidth="1.8" />
        </symbol>

        <symbol id="ico-pantry" viewBox="0 0 24 24">
          <rect x="4" y="4" width="16" height="16" rx="2" fill="currentColor" fillOpacity="0.2" stroke="currentColor" strokeWidth="2" />
          <line x1="4" y1="12" x2="20" y2="12" stroke="currentColor" strokeWidth="2" />
          <line x1="10" y1="8" x2="14" y2="8" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          <line x1="10" y1="16" x2="14" y2="16" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        </symbol>

        <symbol id="ico-book" viewBox="0 0 24 24">
          <path d="M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 0-3 3V4z" fill="currentColor" fillOpacity="0.2" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
          <line x1="9" y1="9" x2="15" y2="9" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
          <line x1="9" y1="13" x2="14" y2="13" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
        </symbol>

        <symbol id="ico-store" viewBox="0 0 24 24">
          <path d="M4 9l2-5h12l2 5v10a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V9z" fill="currentColor" fillOpacity="0.2" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
          <line x1="4" y1="9" x2="20" y2="9" stroke="currentColor" strokeWidth="2" />
          <rect x="9.5" y="13" width="5" height="7" fill="none" stroke="currentColor" strokeWidth="1.8" />
        </symbol>

        <symbol id="ico-cash" viewBox="0 0 24 24">
          <rect x="3" y="6" width="18" height="12" rx="2" fill="currentColor" fillOpacity="0.2" stroke="currentColor" strokeWidth="2" />
          <circle cx="12" cy="12" r="2.8" fill="none" stroke="currentColor" strokeWidth="2" />
        </symbol>

        <symbol id="ico-trash" viewBox="0 0 24 24">
          <path d="M4 7h16M9 7V4h6v3m-8 0l1 13h8l1-13" fill="currentColor" fillOpacity="0.2" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </symbol>

        <symbol id="ico-bolt" viewBox="0 0 24 24">
          <polygon points="13,2 4,14 11,14 10,22 20,10 13,10" fill="currentColor" fillOpacity="0.22" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
        </symbol>

        <symbol id="ico-sparkle" viewBox="0 0 24 24">
          <path d="M12 3l2.2 6.8L21 12l-6.8 2.2L12 21l-2.2-6.8L3 12l6.8-2.2L12 3z" fill="currentColor" fillOpacity="0.22" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
        </symbol>

        <symbol id="ico-paw" viewBox="0 0 24 24">
          <circle cx="7.5" cy="9" r="1.8" fill="currentColor" />
          <circle cx="12" cy="7" r="1.8" fill="currentColor" />
          <circle cx="16.5" cy="9" r="1.8" fill="currentColor" />
          <path d="M12 12c-3 0-5.5 2.4-5.5 4.8 0 1.6 1.2 2.7 2.8 2.7h5.4c1.6 0 2.8-1.1 2.8-2.7 0-2.4-2.5-4.8-5.5-4.8z" fill="currentColor" fillOpacity="0.24" stroke="currentColor" strokeWidth="2" />
        </symbol>

        <symbol id="ico-skull" viewBox="0 0 24 24">
          <path d="M12 3a7 7 0 0 0-7 7c0 2.5 1.3 4.6 3 5.8V19h8v-3.2c1.7-1.2 3-3.3 3-5.8a7 7 0 0 0-7-7z" fill="currentColor" fillOpacity="0.2" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
          <circle cx="9.5" cy="11" r="1.3" fill="currentColor" />
          <circle cx="14.5" cy="11" r="1.3" fill="currentColor" />
        </symbol>

        <symbol id="ico-music" viewBox="0 0 24 24">
          <path d="M9 17V6l10-2v11" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="6.5" cy="17.5" r="2.5" fill="currentColor" fillOpacity="0.22" stroke="currentColor" strokeWidth="2" />
          <circle cx="16.5" cy="15.5" r="2.5" fill="currentColor" fillOpacity="0.22" stroke="currentColor" strokeWidth="2" />
        </symbol>

        <symbol id="ico-volume" viewBox="0 0 24 24">
          <polygon points="4,9 9,9 14,5 14,19 9,15 4,15" fill="currentColor" fillOpacity="0.22" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
          <path d="M17.5 9a4.5 4.5 0 0 1 0 6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        </symbol>

        <symbol id="ico-mute" viewBox="0 0 24 24">
          <polygon points="4,9 9,9 14,5 14,19 9,15 4,15" fill="currentColor" fillOpacity="0.2" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
          <line x1="17" y1="9" x2="21" y2="15" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          <line x1="21" y1="9" x2="17" y2="15" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        </symbol>

        <symbol id="ico-pause" viewBox="0 0 24 24">
          <rect x="6" y="5" width="4" height="14" rx="1" fill="currentColor" fillOpacity="0.24" stroke="currentColor" strokeWidth="2" />
          <rect x="14" y="5" width="4" height="14" rx="1" fill="currentColor" fillOpacity="0.24" stroke="currentColor" strokeWidth="2" />
        </symbol>

        <symbol id="ico-settings" viewBox="0 0 24 24">
          <circle cx="12" cy="12" r="3.2" fill="currentColor" fillOpacity="0.22" stroke="currentColor" strokeWidth="2" />
          <path d="M12 3v2.5M12 18.5V21M3 12h2.5M18.5 12H21M5.6 5.6l1.8 1.8M16.6 16.6l1.8 1.8M18.4 5.6l-1.8 1.8M7.4 16.6l-1.8 1.8" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        </symbol>

        <symbol id="ico-fullscreen" viewBox="0 0 24 24">
          <polyline points="4,9 4,4 9,4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          <polyline points="15,4 20,4 20,9" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          <polyline points="20,15 20,20 15,20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          <polyline points="9,20 4,20 4,15" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </symbol>

        <symbol id="ico-lock" viewBox="0 0 24 24">
          <rect x="5" y="11" width="14" height="9" rx="2" fill="currentColor" fillOpacity="0.22" stroke="currentColor" strokeWidth="2" />
          <path d="M8 11V8a4 4 0 0 1 8 0v3" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        </symbol>

        <symbol id="ico-close" viewBox="0 0 24 24">
          <line x1="6" y1="6" x2="18" y2="18" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
          <line x1="18" y1="6" x2="6" y2="18" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
        </symbol>

        <symbol id="ico-check" viewBox="0 0 24 24">
          <polyline points="5,13 10,18 19,6" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
        </symbol>

        {/* Part 2: DEA Shield Warning, Tio Brass Bell, Burner Flip Phone */}
        <symbol id="ico-shield-warning" viewBox="0 0 24 24">
          <path d="M12 3l8 3.2v5.6c0 4.7-3.3 8.1-8 9.7-4.7-1.6-8-5-8-9.7V6.2L12 3z" fill="currentColor" fillOpacity="0.22" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
          <line x1="12" y1="8.5" x2="12" y2="13.2" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          <circle cx="12" cy="16.4" r="1.1" fill="currentColor" />
        </symbol>

        <symbol id="ico-bell-ringing" viewBox="0 0 24 24">
          <path d="M6 15.5V11a6 6 0 0 1 12 0v4.5l1.6 2H4.4l1.6-2z" fill="currentColor" fillOpacity="0.22" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
          <path d="M9.5 18a2.5 2.5 0 0 0 5 0" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          <path d="M4.2 6.8A8.5 8.5 0 0 1 7.2 4M19.8 6.8A8.5 8.5 0 0 0 16.8 4" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" />
        </symbol>

        <symbol id="ico-phone-incoming" viewBox="0 0 24 24">
          <path d="M5.5 4.8h4l1.4 4.2-2.2 1.6a11.5 11.5 0 0 0 4.7 4.7l1.6-2.2 4.2 1.4v4a2 2 0 0 1-2.1 2C9.6 20 4 14.4 4 7a2 2 0 0 1 1.5-2.2z" fill="currentColor" fillOpacity="0.22" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
          <path d="M14.5 5.5A4.5 4.5 0 0 1 18.5 9.5M14.5 2.8A7.2 7.2 0 0 1 21.2 9.5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
        </symbol>
      </defs>
    </svg>
  );
}

export function SvgIcon({
  id,
  className = 'w-5 h-5',
  style,
}: {
  id: string;
  className?: string;
  style?: React.CSSProperties;
}) {
  return (
    <svg className={className} style={style} aria-hidden="true">
      <use href={`#${id}`} />
    </svg>
  );
}
