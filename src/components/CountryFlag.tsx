import React from 'react';
import { Globe } from 'lucide-react';

interface CountryFlagProps {
  code?: string;
  label?: string;
  className?: string;
}

export const CountryFlag: React.FC<CountryFlagProps> = ({ code, label, className = 'w-4 h-3' }) => {
  const upper = (code || '').toUpperCase();
  const baseClass = `${className} rounded-[2px] overflow-hidden shrink-0 inline-block border border-white/20 shadow-xs`;

  switch (upper) {
    case 'IN': // India
      return (
        <svg viewBox="0 0 24 16" className={baseClass} aria-label={label || 'India flag'}>
          <rect width="24" height="5.33" y="0" fill="#FF9933" />
          <rect width="24" height="5.34" y="5.33" fill="#FFFFFF" />
          <rect width="24" height="5.33" y="10.67" fill="#138808" />
          <circle cx="12" cy="8" r="1.9" fill="none" stroke="#000080" strokeWidth="0.7" />
          <circle cx="12" cy="8" r="0.5" fill="#000080" />
        </svg>
      );

    case 'US': // United States
      return (
        <svg viewBox="0 0 24 16" className={baseClass} aria-label={label || 'United States flag'}>
          <rect width="24" height="16" fill="#FFFFFF" />
          <rect width="24" height="2.3" y="0" fill="#B22234" />
          <rect width="24" height="2.3" y="4.6" fill="#B22234" />
          <rect width="24" height="2.3" y="9.2" fill="#B22234" />
          <rect width="24" height="2.3" y="13.7" fill="#B22234" />
          <rect width="10.5" height="8.6" x="0" y="0" fill="#3C3B6E" />
          <circle cx="2.5" cy="2.2" r="0.6" fill="#FFFFFF" />
          <circle cx="5.2" cy="2.2" r="0.6" fill="#FFFFFF" />
          <circle cx="8" cy="2.2" r="0.6" fill="#FFFFFF" />
          <circle cx="3.8" cy="4.3" r="0.6" fill="#FFFFFF" />
          <circle cx="6.6" cy="4.3" r="0.6" fill="#FFFFFF" />
          <circle cx="2.5" cy="6.4" r="0.6" fill="#FFFFFF" />
          <circle cx="5.2" cy="6.4" r="0.6" fill="#FFFFFF" />
          <circle cx="8" cy="6.4" r="0.6" fill="#FFFFFF" />
        </svg>
      );

    case 'GB': // United Kingdom
      return (
        <svg viewBox="0 0 24 16" className={baseClass} aria-label={label || 'United Kingdom flag'}>
          <rect width="24" height="16" fill="#012169" />
          <path d="M0,0 L24,16 M24,0 L0,16" stroke="#FFFFFF" strokeWidth="3.2" />
          <path d="M0,0 L24,16 M24,0 L0,16" stroke="#C8102E" strokeWidth="1.4" />
          <path d="M12,0 V16 M0,8 H24" stroke="#FFFFFF" strokeWidth="4.4" />
          <path d="M12,0 V16 M0,8 H24" stroke="#C8102E" strokeWidth="2.4" />
        </svg>
      );

    case 'DE': // Germany
      return (
        <svg viewBox="0 0 24 16" className={baseClass} aria-label={label || 'Germany flag'}>
          <rect width="24" height="5.33" y="0" fill="#111111" />
          <rect width="24" height="5.34" y="5.33" fill="#DD0000" />
          <rect width="24" height="5.33" y="10.67" fill="#FFCE00" />
        </svg>
      );

    case 'FR': // France
      return (
        <svg viewBox="0 0 24 16" className={baseClass} aria-label={label || 'France flag'}>
          <rect width="8" height="16" x="0" fill="#0055A4" />
          <rect width="8" height="16" x="8" fill="#FFFFFF" />
          <rect width="8" height="16" x="16" fill="#EF4135" />
        </svg>
      );

    case 'CH': // Switzerland
      return (
        <svg viewBox="0 0 24 16" className={baseClass} aria-label={label || 'Switzerland flag'}>
          <rect width="24" height="16" fill="#D52B1E" />
          <rect x="10.2" y="3" width="3.6" height="10" fill="#FFFFFF" />
          <rect x="7" y="6.2" width="10" height="3.6" fill="#FFFFFF" />
        </svg>
      );

    case 'JP': // Japan
      return (
        <svg viewBox="0 0 24 16" className={baseClass} aria-label={label || 'Japan flag'}>
          <rect width="24" height="16" fill="#FFFFFF" />
          <circle cx="12" cy="8" r="4.5" fill="#BC002D" />
        </svg>
      );

    case 'KR': // South Korea
      return (
        <svg viewBox="0 0 24 16" className={baseClass} aria-label={label || 'South Korea flag'}>
          <rect width="24" height="16" fill="#FFFFFF" />
          <path d="M12,4 A4,4 0 0,1 12,12 A2,2 0 0,1 12,8 A2,2 0 0,0 12,4" fill="#CD2E3A" />
          <path d="M12,12 A4,4 0 0,1 12,4 A2,2 0 0,1 12,8 A2,2 0 0,0 12,12" fill="#0047A0" />
          <line x1="4" y1="3.5" x2="6.5" y2="2" stroke="#111111" strokeWidth="1" />
          <line x1="17.5" y1="2" x2="20" y2="3.5" stroke="#111111" strokeWidth="1" />
          <line x1="4" y1="12.5" x2="6.5" y2="14" stroke="#111111" strokeWidth="1" />
          <line x1="17.5" y1="14" x2="20" y2="12.5" stroke="#111111" strokeWidth="1" />
        </svg>
      );

    case 'SG': // Singapore
      return (
        <svg viewBox="0 0 24 16" className={baseClass} aria-label={label || 'Singapore flag'}>
          <rect width="24" height="8" y="0" fill="#EF3340" />
          <rect width="24" height="8" y="8" fill="#FFFFFF" />
          <circle cx="5.5" cy="4" r="2.3" fill="#FFFFFF" />
          <circle cx="6.4" cy="4" r="2" fill="#EF3340" />
        </svg>
      );

    case 'CN': // China
      return (
        <svg viewBox="0 0 24 16" className={baseClass} aria-label={label || 'China flag'}>
          <rect width="24" height="16" fill="#DE2910" />
          <circle cx="5.2" cy="5" r="2" fill="#FFDE00" />
          <circle cx="8.8" cy="2.8" r="0.6" fill="#FFDE00" />
          <circle cx="9.8" cy="4.4" r="0.6" fill="#FFDE00" />
          <circle cx="9.5" cy="6.4" r="0.6" fill="#FFDE00" />
          <circle cx="8" cy="7.6" r="0.6" fill="#FFDE00" />
        </svg>
      );

    case 'AE': // UAE
      return (
        <svg viewBox="0 0 24 16" className={baseClass} aria-label={label || 'UAE flag'}>
          <rect width="24" height="5.33" y="0" fill="#00732F" />
          <rect width="24" height="5.34" y="5.33" fill="#FFFFFF" />
          <rect width="24" height="5.33" y="10.67" fill="#111111" />
          <rect width="6.2" height="16" x="0" y="0" fill="#FF0000" />
        </svg>
      );

    case 'SA': // Saudi Arabia
      return (
        <svg viewBox="0 0 24 16" className={baseClass} aria-label={label || 'Saudi Arabia flag'}>
          <rect width="24" height="16" fill="#006C35" />
          <rect x="5.5" y="5.5" width="13" height="2" rx="0.8" fill="#FFFFFF" />
          <rect x="6" y="9.8" width="12" height="1.2" rx="0.5" fill="#FFFFFF" />
        </svg>
      );

    case 'AU': // Australia
      return (
        <svg viewBox="0 0 24 16" className={baseClass} aria-label={label || 'Australia flag'}>
          <rect width="24" height="16" fill="#012169" />
          <rect width="10.5" height="7.5" x="0" y="0" fill="#012169" />
          <path d="M5.25,0 V7.5 M0,3.75 H10.5" stroke="#FFFFFF" strokeWidth="2.2" />
          <path d="M5.25,0 V7.5 M0,3.75 H10.5" stroke="#E4002B" strokeWidth="1.2" />
          <circle cx="5.2" cy="12" r="1.4" fill="#FFFFFF" />
          <circle cx="17.5" cy="4.2" r="0.9" fill="#FFFFFF" />
          <circle cx="19.5" cy="7.5" r="0.9" fill="#FFFFFF" />
          <circle cx="16" cy="8.8" r="0.9" fill="#FFFFFF" />
          <circle cx="17.5" cy="12.2" r="0.9" fill="#FFFFFF" />
        </svg>
      );

    case 'NZ': // New Zealand
      return (
        <svg viewBox="0 0 24 16" className={baseClass} aria-label={label || 'New Zealand flag'}>
          <rect width="24" height="16" fill="#012169" />
          <path d="M5.25,0 V7.5 M0,3.75 H10.5" stroke="#FFFFFF" strokeWidth="2.2" />
          <path d="M5.25,0 V7.5 M0,3.75 H10.5" stroke="#CC142B" strokeWidth="1.2" />
          <circle cx="17.5" cy="4" r="1" fill="#CC142B" stroke="#FFFFFF" strokeWidth="0.4" />
          <circle cx="19.8" cy="7.4" r="1" fill="#CC142B" stroke="#FFFFFF" strokeWidth="0.4" />
          <circle cx="15.8" cy="8.2" r="1" fill="#CC142B" stroke="#FFFFFF" strokeWidth="0.4" />
          <circle cx="17.5" cy="12.2" r="1" fill="#CC142B" stroke="#FFFFFF" strokeWidth="0.4" />
        </svg>
      );

    case 'CA': // Canada
      return (
        <svg viewBox="0 0 24 16" className={baseClass} aria-label={label || 'Canada flag'}>
          <rect width="6" height="16" x="0" fill="#FF0000" />
          <rect width="12" height="16" x="6" fill="#FFFFFF" />
          <rect width="6" height="16" x="18" fill="#FF0000" />
          <path d="M12,3.5 L13.4,6.4 L15.5,5.8 L14.5,8.2 L16,9.5 L13.3,10 L13.5,12.5 H10.5 L10.7,10 L8,9.5 L9.5,8.2 L8.5,5.8 L10.6,6.4 Z" fill="#FF0000" />
        </svg>
      );

    case 'BR': // Brazil
      return (
        <svg viewBox="0 0 24 16" className={baseClass} aria-label={label || 'Brazil flag'}>
          <rect width="24" height="16" fill="#009B3A" />
          <polygon points="12,2 21.5,8 12,14 2.5,8" fill="#FFDF00" />
          <circle cx="12" cy="8" r="3.2" fill="#002776" />
        </svg>
      );

    case 'ZA': // South Africa
      return (
        <svg viewBox="0 0 24 16" className={baseClass} aria-label={label || 'South Africa flag'}>
          <rect width="24" height="8" y="0" fill="#E03C31" />
          <rect width="24" height="8" y="8" fill="#001489" />
          <path d="M0,0 L10,8 L0,16 Z" fill="#111111" />
          <path d="M0,2.5 L10.5,8 H24 M0,13.5 L10.5,8" fill="none" stroke="#FFFFFF" strokeWidth="3.6" />
          <path d="M0,2.5 L10.5,8 H24 M0,13.5 L10.5,8" fill="none" stroke="#007749" strokeWidth="2.2" />
        </svg>
      );

    case 'BD': // Bangladesh
      return (
        <svg viewBox="0 0 24 16" className={baseClass} aria-label={label || 'Bangladesh flag'}>
          <rect width="24" height="16" fill="#006A4E" />
          <circle cx="10.8" cy="8" r="4.5" fill="#F42A41" />
        </svg>
      );

    case 'LK': // Sri Lanka
      return (
        <svg viewBox="0 0 24 16" className={baseClass} aria-label={label || 'Sri Lanka flag'}>
          <rect width="24" height="16" fill="#FFBE29" />
          <rect x="1.5" y="1.5" width="4" height="13" fill="#00534E" />
          <rect x="5.5" y="1.5" width="3.5" height="13" fill="#EB7400" />
          <rect x="10.5" y="1.5" width="12" height="13" fill="#8D153A" />
          <circle cx="16.5" cy="8" r="2.8" fill="#FFBE29" />
        </svg>
      );

    case 'NP': // Nepal
      return (
        <svg viewBox="0 0 24 16" className={baseClass} aria-label={label || 'Nepal flag'}>
          <rect width="24" height="16" fill="#0F172A" />
          <polygon points="4,1 18,8 9,8 19,15 4,15" fill="#DC143C" stroke="#003893" strokeWidth="1.2" />
          <circle cx="8" cy="11.5" r="1.3" fill="#FFFFFF" />
        </svg>
      );

    case 'ES': // Spain
      return (
        <svg viewBox="0 0 24 16" className={baseClass} aria-label={label || 'Spain flag'}>
          <rect width="24" height="4" y="0" fill="#AA151B" />
          <rect width="24" height="8" y="4" fill="#F1BF00" />
          <rect width="24" height="4" y="12" fill="#AA151B" />
        </svg>
      );

    case 'IT': // Italy
      return (
        <svg viewBox="0 0 24 16" className={baseClass} aria-label={label || 'Italy flag'}>
          <rect width="8" height="16" x="0" fill="#009246" />
          <rect width="8" height="16" x="8" fill="#FFFFFF" />
          <rect width="8" height="16" x="16" fill="#CE2B37" />
        </svg>
      );

    case 'NL': // Netherlands
      return (
        <svg viewBox="0 0 24 16" className={baseClass} aria-label={label || 'Netherlands flag'}>
          <rect width="24" height="5.33" y="0" fill="#AE1C28" />
          <rect width="24" height="5.34" y="5.33" fill="#FFFFFF" />
          <rect width="24" height="5.33" y="10.67" fill="#21468B" />
        </svg>
      );

    case 'SE': // Sweden
      return (
        <svg viewBox="0 0 24 16" className={baseClass} aria-label={label || 'Sweden flag'}>
          <rect width="24" height="16" fill="#006AA7" />
          <rect x="7" y="0" width="3" height="16" fill="#FECC02" />
          <rect x="0" y="6.5" width="24" height="3" fill="#FECC02" />
        </svg>
      );

    case 'RU': // Russia
      return (
        <svg viewBox="0 0 24 16" className={baseClass} aria-label={label || 'Russia flag'}>
          <rect width="24" height="5.33" y="0" fill="#FFFFFF" />
          <rect width="24" height="5.34" y="5.33" fill="#0039A6" />
          <rect width="24" height="5.33" y="10.67" fill="#D52B1E" />
        </svg>
      );

    default:
      return <Globe className="w-3.5 h-3.5 text-[#2fd9f4] shrink-0" aria-label={label || 'Global timezone'} />;
  }
};
