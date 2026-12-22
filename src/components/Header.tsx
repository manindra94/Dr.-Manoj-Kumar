import React, { useState, useEffect, useRef } from 'react';
import {
  Settings,
  Bell,
  Monitor,
  CheckCheck,
  ShieldCheck,
  LogOut,
  Mail,
  ChevronDown,
  X,
  Sun,
  Moon,
  Clock,
  Calendar,
  Globe,
  Check
} from 'lucide-react';
import { localDB, StorageState } from '../lib/db';
import { notificationsEngine, InAppNotification } from '../lib/notifications';
import { useAuth } from '../lib/AuthContext';
import { ActiveTab, Publication, BlogPost, GalleryItem } from '../types';
import { GlobalSearchBar } from './GlobalSearchBar';
import { CountryFlag } from './CountryFlag';

interface HeaderProps {
  activeTab: ActiveTab;
  setActiveTab: (tab: ActiveTab) => void;
  isMobileFrame: boolean;
  setIsMobileFrame: (val: boolean) => void;
  onOpenTaskModal: () => void;
  onOpenAuthModal?: () => void;
  onOpenSubmissionModal?: (type?: 'publication' | 'blog' | 'gallery' | 'collaboration') => void;
  onSelectPublication?: (pub: Publication) => void;
  onSelectBlogPost?: (post: BlogPost) => void;
  onSelectGalleryItem?: (item: GalleryItem) => void;
  onViewAllInTab?: (tab: 'papers' | 'blog' | 'gallery', query: string) => void;
}

const TIMEZONE_COUNTRY_INFO: Record<string, { name: string; code: string }> = {
  'Asia/Kolkata': { name: 'India', code: 'IN' },
  'Asia/Calcutta': { name: 'India', code: 'IN' },
  'America/New_York': { name: 'United States', code: 'US' },
  'America/Chicago': { name: 'United States', code: 'US' },
  'America/Denver': { name: 'United States', code: 'US' },
  'America/Los_Angeles': { name: 'United States', code: 'US' },
  'America/Phoenix': { name: 'United States', code: 'US' },
  'America/Anchorage': { name: 'United States', code: 'US' },
  'Pacific/Honolulu': { name: 'United States', code: 'US' },
  'America/Toronto': { name: 'Canada', code: 'CA' },
  'America/Vancouver': { name: 'Canada', code: 'CA' },
  'America/Edmonton': { name: 'Canada', code: 'CA' },
  'America/Winnipeg': { name: 'Canada', code: 'CA' },
  'America/Halifax': { name: 'Canada', code: 'CA' },
  'Europe/London': { name: 'United Kingdom', code: 'GB' },
  'Europe/Paris': { name: 'France', code: 'FR' },
  'Europe/Berlin': { name: 'Germany', code: 'DE' },
  'Europe/Madrid': { name: 'Spain', code: 'ES' },
  'Europe/Rome': { name: 'Italy', code: 'IT' },
  'Europe/Amsterdam': { name: 'Netherlands', code: 'NL' },
  'Europe/Zurich': { name: 'Switzerland', code: 'CH' },
  'Europe/Stockholm': { name: 'Sweden', code: 'SE' },
  'Europe/Moscow': { name: 'Russia', code: 'RU' },
  'Asia/Tokyo': { name: 'Japan', code: 'JP' },
  'Asia/Seoul': { name: 'South Korea', code: 'KR' },
  'Asia/Shanghai': { name: 'China', code: 'CN' },
  'Asia/Hong_Kong': { name: 'Hong Kong', code: 'CN' },
  'Asia/Singapore': { name: 'Singapore', code: 'SG' },
  'Asia/Dubai': { name: 'UAE', code: 'AE' },
  'Asia/Riyadh': { name: 'Saudi Arabia', code: 'SA' },
  'Asia/Dhaka': { name: 'Bangladesh', code: 'BD' },
  'Asia/Colombo': { name: 'Sri Lanka', code: 'LK' },
  'Asia/Kathmandu': { name: 'Nepal', code: 'NP' },
  'Australia/Sydney': { name: 'Australia', code: 'AU' },
  'Australia/Melbourne': { name: 'Australia', code: 'AU' },
  'Australia/Brisbane': { name: 'Australia', code: 'AU' },
  'Australia/Perth': { name: 'Australia', code: 'AU' },
  'Pacific/Auckland': { name: 'New Zealand', code: 'NZ' },
  'America/Sao_Paulo': { name: 'Brazil', code: 'BR' },
  'Africa/Johannesburg': { name: 'South Africa', code: 'ZA' }
};

function resolveLocalCountryInfo(timeZone: string): { name: string; code?: string } {
  if (timeZone && TIMEZONE_COUNTRY_INFO[timeZone]) {
    return TIMEZONE_COUNTRY_INFO[timeZone];
  }

  try {
    const lang = typeof navigator !== 'undefined' ? navigator.language : '';
    const regionMatch = lang.match(/[-_]([A-Za-z]{2})$/);
    if (regionMatch) {
      const code = regionMatch[1].toUpperCase();
      if (typeof Intl !== 'undefined' && typeof Intl.DisplayNames === 'function') {
        const displayNames = new Intl.DisplayNames(['en'], { type: 'region' });
        const resolved = displayNames.of(code);
        if (resolved) return { name: resolved, code };
      }
      return { name: code, code };
    }
  } catch {
    // Fallback below
  }

  if (timeZone && timeZone.includes('/')) {
    return { name: timeZone.split('/').pop()!.replace(/_/g, ' ') };
  }
  return { name: 'Local' };
}

interface CountryTimezoneOption {
  id: string;
  country: string;
  countryCode?: string;
  label: string;
  timeZone: string;
}

const COUNTRY_TIMEZONES: CountryTimezoneOption[] = [
  { id: 'Asia/Kolkata', country: 'India', countryCode: 'IN', label: 'India (IST • New Delhi / Bhubaneswar)', timeZone: 'Asia/Kolkata' },
  { id: 'auto', country: 'Auto (Device)', label: 'Automatic Local Time', timeZone: '' },
  { id: 'America/New_York', country: 'United States', countryCode: 'US', label: 'United States — Eastern (New York)', timeZone: 'America/New_York' },
  { id: 'America/Chicago', country: 'United States', countryCode: 'US', label: 'United States — Central (Chicago)', timeZone: 'America/Chicago' },
  { id: 'America/Los_Angeles', country: 'United States', countryCode: 'US', label: 'United States — Pacific (Los Angeles)', timeZone: 'America/Los_Angeles' },
  { id: 'Europe/London', country: 'United Kingdom', countryCode: 'GB', label: 'United Kingdom (London)', timeZone: 'Europe/London' },
  { id: 'Europe/Berlin', country: 'Germany', countryCode: 'DE', label: 'Germany (Berlin)', timeZone: 'Europe/Berlin' },
  { id: 'Europe/Paris', country: 'France', countryCode: 'FR', label: 'France (Paris)', timeZone: 'Europe/Paris' },
  { id: 'Europe/Zurich', country: 'Switzerland', countryCode: 'CH', label: 'Switzerland (Zurich)', timeZone: 'Europe/Zurich' },
  { id: 'Asia/Tokyo', country: 'Japan', countryCode: 'JP', label: 'Japan (Tokyo)', timeZone: 'Asia/Tokyo' },
  { id: 'Asia/Seoul', country: 'South Korea', countryCode: 'KR', label: 'South Korea (Seoul)', timeZone: 'Asia/Seoul' },
  { id: 'Asia/Singapore', country: 'Singapore', countryCode: 'SG', label: 'Singapore', timeZone: 'Asia/Singapore' },
  { id: 'Asia/Shanghai', country: 'China', countryCode: 'CN', label: 'China (Beijing / Shanghai)', timeZone: 'Asia/Shanghai' },
  { id: 'Asia/Dubai', country: 'UAE', countryCode: 'AE', label: 'United Arab Emirates (Dubai)', timeZone: 'Asia/Dubai' },
  { id: 'Asia/Riyadh', country: 'Saudi Arabia', countryCode: 'SA', label: 'Saudi Arabia (Riyadh)', timeZone: 'Asia/Riyadh' },
  { id: 'Australia/Sydney', country: 'Australia', countryCode: 'AU', label: 'Australia (Sydney)', timeZone: 'Australia/Sydney' },
  { id: 'Pacific/Auckland', country: 'New Zealand', countryCode: 'NZ', label: 'New Zealand (Auckland)', timeZone: 'Pacific/Auckland' },
  { id: 'America/Toronto', country: 'Canada', countryCode: 'CA', label: 'Canada — Eastern (Toronto)', timeZone: 'America/Toronto' },
  { id: 'America/Sao_Paulo', country: 'Brazil', countryCode: 'BR', label: 'Brazil (São Paulo)', timeZone: 'America/Sao_Paulo' },
  { id: 'Africa/Johannesburg', country: 'South Africa', countryCode: 'ZA', label: 'South Africa (Johannesburg)', timeZone: 'Africa/Johannesburg' },
  { id: 'Asia/Dhaka', country: 'Bangladesh', countryCode: 'BD', label: 'Bangladesh (Dhaka)', timeZone: 'Asia/Dhaka' },
  { id: 'Asia/Colombo', country: 'Sri Lanka', countryCode: 'LK', label: 'Sri Lanka (Colombo)', timeZone: 'Asia/Colombo' },
  { id: 'Asia/Kathmandu', country: 'Nepal', countryCode: 'NP', label: 'Nepal (Kathmandu)', timeZone: 'Asia/Kathmandu' }
];

const TZ_STORAGE_KEY = 'immmt_selected_timezone';

function getPreviewTimeForZone(date: Date, timeZone?: string): string {
  try {
    return new Intl.DateTimeFormat(undefined, {
      hour: '2-digit',
      minute: '2-digit',
      ...(timeZone ? { timeZone } : {})
    }).format(date);
  } catch {
    return '';
  }
}

function getTzAbbreviation(date: Date, timeZone?: string): string {
  if (timeZone === 'Asia/Kolkata' || timeZone === 'Asia/Calcutta') {
    return 'IST';
  }
  try {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZoneName: 'short',
      ...(timeZone ? { timeZone } : {})
    }).formatToParts(date);
    return parts.find((p) => p.type === 'timeZoneName')?.value || '';
  } catch {
    return '';
  }
}

export const Header: React.FC<HeaderProps> = ({
  activeTab,
  setActiveTab,
  isMobileFrame,
  setIsMobileFrame,
  onOpenTaskModal: _onOpenTaskModal,
  onSelectPublication,
  onSelectBlogPost,
  onSelectGalleryItem,
  onViewAllInTab
}) => {
  const [dbState, setDbState] = useState<StorageState>(localDB.getState());
  const [notifications, setNotifications] = useState<InAppNotification[]>(notificationsEngine.getNotifications());
  const [showNotifDrawer, setShowNotifDrawer] = useState(false);
  const [showUserMenu, setShowUserMenu] = useState(false);
  const [now, setNow] = useState<Date>(() => new Date());
  const [selectedTzId, setSelectedTzId] = useState<string>(() => {
    try {
      return (typeof window !== 'undefined' && window.localStorage.getItem(TZ_STORAGE_KEY)) || 'Asia/Kolkata';
    } catch {
      return 'Asia/Kolkata';
    }
  });
  const [openTzMenu, setOpenTzMenu] = useState<'desktop' | 'mobile' | null>(null);
  const [tzFilter, setTzFilter] = useState('');

  const desktopTzRef = useRef<HTMLDivElement>(null);
  const mobileTzRef = useRef<HTMLDivElement>(null);

  const { user, isAdmin, logout } = useAuth();

  useEffect(() => {
    const unsubDB = localDB.subscribe(setDbState);
    const unsubNotif = notificationsEngine.subscribe(setNotifications);
    const timer = window.setInterval(() => setNow(new Date()), 1000);
    return () => {
      unsubDB();
      unsubNotif();
      window.clearInterval(timer);
    };
  }, []);

  useEffect(() => {
    if (!openTzMenu) return;
    const handleOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      const inDesktop = desktopTzRef.current?.contains(target);
      const inMobile = mobileTzRef.current?.contains(target);
      if (!inDesktop && !inMobile) {
        setOpenTzMenu(null);
      }
    };
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpenTzMenu(null);
    };
    document.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleEscape);
    };
  }, [openTzMenu]);

  const localTimeZone = React.useMemo(() => {
    try {
      return Intl.DateTimeFormat().resolvedOptions().timeZone || '';
    } catch {
      return '';
    }
  }, []);

  const selectedOption = React.useMemo(
    () => COUNTRY_TIMEZONES.find((opt) => opt.id === selectedTzId) || COUNTRY_TIMEZONES[0],
    [selectedTzId]
  );

  const activeTimeZone = selectedOption.id === 'auto' ? (localTimeZone || undefined) : selectedOption.timeZone;

  const localCountryInfo = React.useMemo(() => resolveLocalCountryInfo(localTimeZone), [localTimeZone]);

  const countryName = selectedOption.id !== 'auto' ? selectedOption.country : localCountryInfo.name;
  const countryCode = selectedOption.id !== 'auto' ? selectedOption.countryCode : localCountryInfo.code;

  const tzAbbreviation = React.useMemo(() => getTzAbbreviation(now, activeTimeZone), [now, activeTimeZone]);

  const formattedDate = React.useMemo(() => {
    try {
      return new Intl.DateTimeFormat(undefined, {
        weekday: 'short',
        month: 'short',
        day: 'numeric',
        year: 'numeric',
        ...(activeTimeZone ? { timeZone: activeTimeZone } : {})
      }).format(now);
    } catch {
      return now.toLocaleDateString();
    }
  }, [now, activeTimeZone]);

  const formattedTime = React.useMemo(() => {
    try {
      return new Intl.DateTimeFormat(undefined, {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        ...(activeTimeZone ? { timeZone: activeTimeZone } : {})
      }).format(now);
    } catch {
      return now.toLocaleTimeString();
    }
  }, [now, activeTimeZone]);

  const filteredCountries = React.useMemo(() => {
    const q = tzFilter.trim().toLowerCase();
    if (!q) return COUNTRY_TIMEZONES;
    return COUNTRY_TIMEZONES.filter(
      (opt) =>
        opt.country.toLowerCase().includes(q) ||
        opt.label.toLowerCase().includes(q) ||
        opt.timeZone.toLowerCase().includes(q)
    );
  }, [tzFilter]);

  const handleSelectTimezone = (id: string) => {
    setSelectedTzId(id);
    setOpenTzMenu(null);
    setTzFilter('');
    try {
      if (typeof window !== 'undefined') {
        window.localStorage.setItem(TZ_STORAGE_KEY, id);
      }
    } catch {
      // Ignore storage errors
    }
  };

  const unreadNotifCount = (notifications || []).filter((n) => !n.read).length;
  const unreadMessagesCount = isAdmin
    ? (dbState.messages || []).filter((m) => m.status === 'UNREAD').length
    : 0;

  return (
    <header
      className={`${
        isMobileFrame
          ? 'relative shrink-0 px-3 py-2'
          : 'sticky top-0 px-3 sm:px-6 py-2.5'
      } z-40 bg-[#051424]/95 backdrop-blur-md border-b border-[#1c2b3c] transition-colors duration-200`}
    >
      <div
        className={`max-w-7xl mx-auto flex items-center justify-between ${
          isMobileFrame ? 'gap-1.5' : 'gap-2 sm:gap-3'
        }`}
      >
        {/* Left: Scientist Identity */}
        <div
          onClick={() => setActiveTab('about')}
          className={`flex items-center cursor-pointer group ${
            isMobileFrame ? 'gap-2 min-w-0 flex-1' : 'gap-2 sm:gap-3 min-w-0 shrink'
          }`}
        >
          <div className="relative shrink-0">
            <img
              src={dbState.profile?.avatarUrl}
              alt={dbState.profile.name}
              referrerPolicy="no-referrer"
              className={`${
                isMobileFrame ? 'w-8 h-8' : 'w-9 h-9 sm:w-10 sm:h-10'
              } rounded-xl object-cover border-2 border-[#ffc640] group-hover:scale-105 transition-transform shadow-md`}
            />
            <span
              className={`absolute -bottom-0.5 -right-0.5 ${
                isMobileFrame ? 'w-2.5 h-2.5' : 'w-3 h-3'
              } rounded-full border-2 border-[#051424] ${
                dbState.isOnline ? 'bg-emerald-400' : 'bg-amber-500'
              }`}
              title={dbState.isOnline ? 'Status: Online' : 'Status: Local'}
            />
          </div>

          <div className="min-w-0">
            <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
              <h1
                className={`${
                  isMobileFrame ? 'text-[13px]' : 'text-sm sm:text-base'
                } font-bold text-[#d4e4fa] tracking-tight group-hover:text-[#ffc640] transition-colors font-serif truncate`}
              >
                {dbState.profile.name}
              </h1>
            </div>
            <p
              className={`${
                isMobileFrame ? 'text-[9px]' : 'text-[10px] sm:text-[11px]'
              } font-mono text-[#c6c6cd] uppercase tracking-wider truncate`}
            >
              {dbState.profile.title}
            </p>
          </div>
        </div>

        {/* Center: Global Search Bar (on mobile frame sits cleanly with right actions) */}
        {!isMobileFrame && (
          <GlobalSearchBar
            isMobileFrame={false}
            onSelectPublication={(pub) => {
              if (onSelectPublication) onSelectPublication(pub);
              else setActiveTab('papers');
            }}
            onSelectBlogPost={(post) => {
              if (onSelectBlogPost) onSelectBlogPost(post);
              else setActiveTab('blog');
            }}
            onSelectGalleryItem={(item) => {
              if (onSelectGalleryItem) onSelectGalleryItem(item);
              else setActiveTab('gallery');
            }}
            onViewAllInTab={(tab, query) => {
              if (onViewAllInTab) onViewAllInTab(tab, query);
              else setActiveTab(tab);
            }}
          />
        )}

        {/* Right: Date/Time, Controls, User Auth, Notifications & Settings */}
        <div className={`flex items-center shrink-0 ${isMobileFrame ? 'gap-1' : 'gap-1.5 sm:gap-2'}`}>
          {isMobileFrame && (
            <GlobalSearchBar
              isMobileFrame={true}
              onSelectPublication={(pub) => {
                if (onSelectPublication) onSelectPublication(pub);
                else setActiveTab('papers');
              }}
              onSelectBlogPost={(post) => {
                if (onSelectBlogPost) onSelectBlogPost(post);
                else setActiveTab('blog');
              }}
              onSelectGalleryItem={(item) => {
                if (onSelectGalleryItem) onSelectGalleryItem(item);
                else setActiveTab('gallery');
              }}
              onViewAllInTab={(tab, query) => {
                if (onViewAllInTab) onViewAllInTab(tab, query);
                else setActiveTab(tab);
              }}
            />
          )}

          {/* Live Country, Date & Time Selector Dropdown (Desktop Only) */}
          {!isMobileFrame && (
            <div ref={desktopTzRef} className="hidden md:block relative shrink-0">
              <button
                type="button"
                onClick={() => {
                  setShowNotifDrawer(false);
                  setShowUserMenu(false);
                  setOpenTzMenu(openTzMenu === 'desktop' ? null : 'desktop');
                }}
                className="flex items-center gap-2 px-2.5 py-1 rounded-lg bg-[#122131] hover:bg-[#1c2b3c] border border-[#273647] hover:border-[#2fd9f4]/50 font-mono transition-all cursor-pointer"
                title={`Click to change country/time zone (${countryName}${tzAbbreviation ? ` • ${tzAbbreviation}` : ''})`}
                aria-expanded={openTzMenu === 'desktop'}
                aria-label="Select country and time zone"
              >
              <CountryFlag code={countryCode} label={`${countryName} flag`} className="w-4 h-3" />
              <div className="leading-tight text-right">
                <div className="flex items-center justify-end gap-1.5 text-[11px] whitespace-nowrap">
                  <span className="font-bold text-[#2fd9f4]">
                    {countryName}
                  </span>
                  <span className="text-slate-500">•</span>
                  <span className="font-bold text-[#ffc640] tabular-nums">
                    {formattedTime}
                  </span>
                  {tzAbbreviation && (
                    <span className="text-[10px] text-[#c6c6cd]">{tzAbbreviation}</span>
                  )}
                </div>
                <div className="text-[10px] text-[#c6c6cd] whitespace-nowrap">
                  {formattedDate}
                </div>
              </div>
              <ChevronDown className={`w-3 h-3 text-[#c6c6cd] transition-transform ${openTzMenu === 'desktop' ? 'rotate-180 text-[#ffc640]' : ''}`} />
            </button>

            {openTzMenu === 'desktop' && (
              <div className="absolute right-0 top-full mt-2 w-80 rounded-xl bg-[#122131] border border-[#273647] shadow-2xl p-3 z-50 font-mono text-xs space-y-2">
                <div className="flex items-center justify-between pb-2 border-b border-[#273647]">
                  <span className="font-bold text-[#d4e4fa] flex items-center gap-1.5">
                    <Globe className="w-3.5 h-3.5 text-[#2fd9f4]" />
                    <span>Select Country / Time Zone</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => setOpenTzMenu(null)}
                    className="text-slate-400 hover:text-white"
                    aria-label="Close timezone selector"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>

                <input
                  type="text"
                  value={tzFilter}
                  onChange={(e) => setTzFilter(e.target.value)}
                  placeholder="Filter country or city..."
                  className="w-full px-2.5 py-1.5 rounded-lg bg-[#051424] border border-[#273647] focus:border-[#2fd9f4] text-[#d4e4fa] placeholder:text-slate-400 outline-none text-[11px]"
                />

                <div className="max-h-64 overflow-y-auto space-y-1 pr-1">
                  {filteredCountries.length === 0 ? (
                    <div className="text-center py-4 text-slate-400 text-[11px]">No matching country</div>
                  ) : (
                    filteredCountries.map((opt) => {
                      const isActive = opt.id === selectedOption.id;
                      const zone = opt.id === 'auto' ? (localTimeZone || undefined) : opt.timeZone;
                      const optCode = opt.id === 'auto' ? localCountryInfo.code : opt.countryCode;
                      const previewTime = getPreviewTimeForZone(now, zone);
                      const previewAbbr = getTzAbbreviation(now, zone);
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => handleSelectTimezone(opt.id)}
                          className={`w-full text-left px-2.5 py-2 rounded-lg border flex items-center justify-between gap-2 transition-all ${
                            isActive
                              ? 'bg-[#1c2b3c] border-[#ffc640] text-[#ffc640]'
                              : 'bg-[#051424]/70 border-transparent hover:border-[#273647] hover:bg-[#1c2b3c]/60 text-[#d4e4fa]'
                          }`}
                        >
                          <div className="min-w-0">
                            <div className="font-bold text-[11px] truncate flex items-center gap-1.5">
                              <CountryFlag code={optCode} label={`${opt.country} flag`} className="w-4 h-3" />
                              {isActive && <Check className="w-3 h-3 text-[#ffc640] shrink-0" />}
                              <span className="truncate">{opt.label}</span>
                            </div>
                            <div className="text-[10px] text-[#c6c6cd] truncate pl-5">
                              {opt.id === 'auto' ? (localTimeZone || 'Browser Default') : opt.timeZone}
                            </div>
                          </div>
                          <div className="text-right shrink-0">
                            <div className="text-[11px] font-bold text-[#ffc640] tabular-nums">{previewTime}</div>
                            {previewAbbr && <div className="text-[9px] text-[#2fd9f4]">{previewAbbr}</div>}
                          </div>
                        </button>
                      );
                    })
                  )}
                </div>
              </div>
            )}
            </div>
          )}

          {/* Admin Auth Status Dropdown (only visible when authenticated) */}
          {user && !user.isAnonymous && (
            <div className={`${isMobileFrame ? 'static' : 'relative'} flex items-center gap-1.5`}>
              <button
                onClick={() => {
                  setOpenTzMenu(null);
                  setShowNotifDrawer(false);
                  setShowUserMenu(!showUserMenu);
                }}
                className={`flex items-center gap-1 text-xs font-mono ${
                  isMobileFrame ? 'p-1.5' : 'px-2.5 py-1.5'
                } rounded-lg border transition-all ${
                  isAdmin
                    ? 'bg-[#ffc640]/10 border-[#ffc640]/40 text-[#ffc640] hover:bg-[#ffc640]/20'
                    : 'bg-[#2fd9f4]/10 border-[#2fd9f4]/40 text-[#2fd9f4] hover:bg-[#2fd9f4]/20'
                }`}
                aria-label="Account menu"
                title={isAdmin ? 'Admin CMS Menu' : 'Account Menu'}
              >
                {user?.photoURL ? (
                  <img
                    src={user.photoURL}
                    alt={user.displayName || 'User'}
                    className="w-4 h-4 rounded-full object-cover"
                  />
                ) : (
                  <ShieldCheck className="w-3.5 h-3.5 text-[#ffc640]" />
                )}
                {!isMobileFrame && (
                  <>
                    <span className="font-bold hidden sm:inline">
                      {isAdmin ? 'ADMIN CMS' : 'AUTHENTICATED'}
                    </span>
                    <ChevronDown className="w-3 h-3 opacity-70" />
                  </>
                )}
              </button>

              {/* Auth Dropdown Menu */}
              {showUserMenu && (
                <div
                  className={
                    isMobileFrame
                      ? 'absolute left-2 right-2 top-full mt-1.5 rounded-xl bg-[#122131] border border-[#273647] shadow-2xl p-3 z-50 animate-in fade-in slide-in-from-top-2 font-mono text-xs space-y-2.5'
                      : 'absolute right-0 top-full mt-2 w-64 rounded-xl bg-[#122131] border border-[#273647] shadow-2xl p-3 z-50 animate-in fade-in slide-in-from-top-2 font-mono text-xs space-y-2.5'
                  }
                >
                  <div className="pb-2 border-b border-[#273647]">
                    <div className="font-bold text-[#d4e4fa] font-serif text-sm truncate">
                      {user?.displayName || 'Admin Account'}
                    </div>
                    <div className="text-[11px] text-[#c6c6cd] truncate">{user?.email || 'Active session'}</div>
                    <div className="mt-1.5 inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold uppercase bg-[#1c2b3c] text-[#ffc640]">
                      Status: {isAdmin ? 'CMS ADMINISTRATOR' : 'LOGGED IN'}
                    </div>
                  </div>

                  {/* Main Options */}
                  <div className="space-y-1.5">
                    {isAdmin && (
                      <button
                        onClick={() => {
                          setShowUserMenu(false);
                          setActiveTab('settings');
                        }}
                        className="w-full text-left px-2.5 py-2 rounded-lg bg-[#ffc640]/15 hover:bg-[#ffc640]/25 text-[#ffc640] border border-[#ffc640]/40 flex items-center justify-between transition-colors font-bold"
                      >
                        <span className="flex items-center gap-1.5">
                          <ShieldCheck className="w-3.5 h-3.5" />
                          Portal Management &amp; Settings
                        </span>
                        <ChevronDown className="w-3 h-3 -rotate-90" />
                      </button>
                    )}

                    <button
                      onClick={() => {
                        setShowUserMenu(false);
                        setActiveTab('home');
                      }}
                      className="w-full text-left px-2.5 py-1.5 rounded-lg bg-[#1c2b3c] hover:bg-[#273647] text-white flex items-center justify-between transition-colors text-[11px]"
                    >
                      <span>View Public Website</span>
                    </button>
                  </div>

                  <div className="pt-2 border-t border-[#273647] flex justify-end items-center text-[11px]">
                    <button
                      onClick={() => {
                        logout();
                        setShowUserMenu(false);
                      }}
                      className="text-red-400 hover:underline flex items-center gap-1"
                    >
                      <LogOut className="w-3 h-3" />
                      <span>Sign Out</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Viewport Frame Switcher */}
          <button
            type="button"
            data-frame-toggle="true"
            onClick={() => {
              setOpenTzMenu(null);
              setShowNotifDrawer(false);
              setShowUserMenu(false);
              setIsMobileFrame(!isMobileFrame);
            }}
            className={`${
              isMobileFrame
                ? 'flex items-center justify-center p-1.5 bg-[#ffc640] text-[#051424] border-[#ffc640] font-semibold'
                : 'hidden lg:flex items-center gap-1.5 text-xs font-mono px-2 py-1.5 bg-[#122131] text-[#d4e4fa] hover:bg-[#1c2b3c] border-[#273647]'
            } rounded-lg border transition-all`}
            title={isMobileFrame ? 'Switch back to Desktop Web View' : 'Toggle Mobile Screen Frame Simulation'}
            aria-label={isMobileFrame ? 'Switch to Desktop Web View' : 'Switch to Mobile Screen Simulation'}
          >
            {isMobileFrame ? (
              <Monitor className="w-4 h-4" />
            ) : (
              <>
                <Monitor className="w-3.5 h-3.5 text-[#2fd9f4]" />
                <span>Web</span>
              </>
            )}
          </button>

          {/* Quick Theme Mode Switcher */}
          <button
            type="button"
            onClick={() => {
              const order = ['dark', 'light', 'system'] as const;
              const current = dbState.settings.displayMode || 'dark';
              const next = order[(order.indexOf(current as any) + 1) % order.length];
              localDB.updateSettings({ displayMode: next });
            }}
            className={`${
              isMobileFrame ? 'p-1.5' : 'p-2'
            } rounded-lg bg-[#122131] hover:bg-[#1c2b3c] text-[#d4e4fa] border border-[#273647] transition-all flex items-center gap-1.5`}
            aria-label="Cycle Display Theme"
            title={`Theme Mode: ${dbState.settings.displayMode.toUpperCase()} (Click to cycle Dark / Light / System)`}
          >
            {dbState.settings.displayMode === 'light' ? (
              <Sun className="w-4 h-4 text-[#ffc640]" />
            ) : dbState.settings.displayMode === 'system' ? (
              <Monitor className="w-4 h-4 text-[#2fd9f4]" />
            ) : (
              <Moon className="w-4 h-4 text-[#ffc640]" />
            )}
          </button>

          {/* Notification Bell */}
          <div className={isMobileFrame ? 'static' : 'relative'}>
            <button
              type="button"
              onClick={() => {
                setOpenTzMenu(null);
                setShowUserMenu(false);
                setShowNotifDrawer(!showNotifDrawer);
              }}
              className={`${
                isMobileFrame ? 'p-1.5' : 'p-2'
              } rounded-lg bg-[#122131] hover:bg-[#1c2b3c] text-[#d4e4fa] border border-[#273647] transition-all relative`}
              aria-label="Notifications"
            >
              <Bell className="w-4 h-4 text-[#ffc640]" />
              {(unreadNotifCount > 0 || unreadMessagesCount > 0) && (
                <span className="absolute -top-1 -right-1 bg-red-500 text-white text-[10px] font-bold w-4 h-4 rounded-full flex items-center justify-center animate-bounce">
                  {unreadNotifCount + unreadMessagesCount}
                </span>
              )}
            </button>

            {/* Notification & Messages Drawer */}
            {showNotifDrawer && (
              <div
                className={
                  isMobileFrame
                    ? 'absolute left-2 right-2 top-full mt-1.5 bg-[#122131] border border-[#273647] rounded-xl shadow-2xl p-3.5 z-50 animate-in fade-in slide-in-from-top-2'
                    : 'absolute right-0 mt-2 w-[calc(100vw-1.5rem)] max-w-sm sm:w-96 bg-[#122131] border border-[#273647] rounded-xl shadow-2xl p-4 z-50 animate-in fade-in slide-in-from-top-2'
                }
              >
                <div className="flex items-center justify-between pb-3 border-b border-[#273647] mb-3">
                  <div className="flex items-center gap-2">
                    <Bell className="w-4 h-4 text-[#ffc640]" />
                    <h3 className="font-serif text-sm font-bold text-[#d4e4fa]">
                      System Activity &amp; Alerts
                    </h3>
                  </div>
                  <button
                    onClick={() => setShowNotifDrawer(false)}
                    className="text-slate-400 hover:text-white"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="space-y-2.5 max-h-80 overflow-y-auto pr-1">
                  {isAdmin && unreadMessagesCount > 0 && (
                    <div className="p-2.5 rounded-lg bg-[#ffc640]/10 border border-[#ffc640]/40 text-xs">
                      <div className="flex items-center justify-between font-mono text-[10px] text-[#ffc640] mb-1">
                        <span className="uppercase font-bold flex items-center gap-1">
                          <Mail className="w-3 h-3" /> {unreadMessagesCount} NEW CONTACT INQUIRY
                        </span>
                      </div>
                      <p className="text-[11px] text-[#d4e4fa]">
                        New research collaboration inquiry saved in database.
                      </p>
                      <button
                        onClick={() => {
                          setActiveTab('settings');
                          setShowNotifDrawer(false);
                        }}
                        className="mt-1 text-[10px] font-mono text-[#ffc640] underline font-bold"
                      >
                        View in Settings CMS →
                      </button>
                    </div>
                  )}

                  {(notifications || []).length === 0 ? (
                    <p className="text-xs text-slate-400 text-center py-4">No active system alerts</p>
                  ) : (
                    (notifications || []).map((n) => (
                      <div
                        key={n.id}
                        className={`p-2.5 rounded-lg border text-xs transition-all ${
                          n.read
                            ? 'bg-[#051424]/60 border-[#1c2b3c] text-slate-300'
                            : 'bg-[#1c2b3c] border-[#2fd9f4]/40 text-[#d4e4fa] shadow-sm'
                        }`}
                      >
                        <div className="flex items-center justify-between font-mono text-[10px] text-[#2fd9f4] mb-1">
                          <span className="uppercase tracking-wider">[{n.type}]</span>
                          <span>{n.timestamp}</span>
                        </div>
                        <h4 className="font-semibold text-xs text-[#ffc640] mb-0.5">{n.title}</h4>
                        <p className="text-[11px] text-slate-300 leading-relaxed">{n.body}</p>
                      </div>
                    ))
                  )}
                </div>

                <div className="mt-3 pt-2 border-t border-[#273647] flex justify-between items-center text-xs font-mono">
                  <button
                    onClick={() => notificationsEngine.markAllAsRead()}
                    className="text-[#2fd9f4] hover:underline flex items-center gap-1"
                  >
                    <CheckCheck className="w-3.5 h-3.5" /> Mark read
                  </button>
                  <button
                    onClick={async () => {
                      await localDB.triggerSync();
                      notificationsEngine.triggerPushAlert(
                        'Database Sync Complete',
                        'All records synchronized with SQLite REST API and cloud storage.'
                      );
                    }}
                    className="text-[#ffc640] hover:underline"
                  >
                    Sync Database Now
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Settings Hub Button - Visible ONLY when Admin is logged in */}
          {isAdmin && (
            <button
              type="button"
              onClick={() => {
                setOpenTzMenu(null);
                setShowNotifDrawer(false);
                setShowUserMenu(false);
                setActiveTab('settings');
              }}
              className={`${isMobileFrame ? 'p-1.5' : 'p-2'} rounded-lg border transition-all ${
                activeTab === 'settings'
                  ? 'bg-[#ffc640] text-[#051424] border-[#ffc640]'
                  : 'bg-[#122131] hover:bg-[#1c2b3c] text-[#d4e4fa] border-[#273647]'
              }`}
              aria-label="Portal Management & Settings"
              title="Portal Management & Settings (Admin)"
            >
              <Settings className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Live Country, Date & Time Selector Strip (Mobile / Compact Frame) */}
      <div
        ref={mobileTzRef}
        className={`${
          isMobileFrame ? 'block' : 'md:hidden'
        } relative max-w-7xl mx-auto mt-2 pt-1.5 border-t border-[#1c2b3c]/80`}
      >
        <button
          type="button"
          onClick={() => {
            setShowNotifDrawer(false);
            setShowUserMenu(false);
            setOpenTzMenu(openTzMenu === 'mobile' ? null : 'mobile');
          }}
          className="w-full flex items-center justify-between gap-2 text-[10px] sm:text-[11px] font-mono py-0.5 cursor-pointer"
          aria-expanded={openTzMenu === 'mobile'}
          aria-label="Select country and time zone"
        >
          <span className="flex items-center gap-1 text-[#c6c6cd] min-w-0 truncate">
            <CountryFlag code={countryCode} label={`${countryName} flag`} className="w-3.5 h-2.5 shrink-0" />
            <span className="text-[#2fd9f4] font-bold shrink-0">{countryName}</span>
            <ChevronDown className={`w-3 h-3 text-[#2fd9f4] shrink-0 transition-transform ${openTzMenu === 'mobile' ? 'rotate-180' : ''}`} />
            <span className="text-slate-500 shrink-0">•</span>
            <Calendar className="w-3 h-3 text-[#2fd9f4] shrink-0" />
            <span className="truncate">{formattedDate}</span>
          </span>
          <span className="flex items-center gap-1 text-[#ffc640] font-bold tabular-nums shrink-0">
            <Clock className="w-3 h-3 text-[#ffc640]" />
            <span>{formattedTime}</span>
            {tzAbbreviation && (
              <span className="text-[10px] text-[#c6c6cd] font-normal">{tzAbbreviation}</span>
            )}
          </span>
        </button>

        {openTzMenu === 'mobile' && (
          <div className="absolute left-0 right-0 top-full mt-2 rounded-xl bg-[#122131] border border-[#273647] shadow-2xl p-3 z-50 font-mono text-xs space-y-2">
            <div className="flex items-center justify-between pb-1.5 border-b border-[#273647]">
              <span className="font-bold text-[#d4e4fa] flex items-center gap-1.5">
                <Globe className="w-3.5 h-3.5 text-[#2fd9f4]" />
                <span>Select Country / Time Zone</span>
              </span>
              <button
                type="button"
                onClick={() => setOpenTzMenu(null)}
                className="text-slate-400 hover:text-white"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            <input
              type="text"
              value={tzFilter}
              onChange={(e) => setTzFilter(e.target.value)}
              placeholder="Filter country or city..."
              className="w-full px-2.5 py-1.5 rounded-lg bg-[#051424] border border-[#273647] focus:border-[#2fd9f4] text-[#d4e4fa] placeholder:text-slate-400 outline-none text-[11px]"
            />
            <div className="max-h-56 overflow-y-auto space-y-1">
              {filteredCountries.length === 0 ? (
                <div className="text-center py-4 text-slate-400 text-[11px]">No matching country</div>
              ) : (
                filteredCountries.map((opt) => {
                  const isActive = opt.id === selectedOption.id;
                  const zone = opt.id === 'auto' ? (localTimeZone || undefined) : opt.timeZone;
                  const optCode = opt.id === 'auto' ? localCountryInfo.code : opt.countryCode;
                  const previewTime = getPreviewTimeForZone(now, zone);
                  const previewAbbr = getTzAbbreviation(now, zone);
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => handleSelectTimezone(opt.id)}
                      className={`w-full text-left px-2.5 py-2 rounded-lg border flex items-center justify-between gap-2 ${
                        isActive
                          ? 'bg-[#1c2b3c] border-[#ffc640] text-[#ffc640]'
                          : 'bg-[#051424]/70 border-transparent hover:border-[#273647] text-[#d4e4fa]'
                      }`}
                    >
                      <span className="font-bold text-[11px] truncate flex items-center gap-1.5">
                        <CountryFlag code={optCode} label={`${opt.country} flag`} className="w-4 h-3" />
                        {isActive && <Check className="w-3 h-3 text-[#ffc640] shrink-0" />}
                        <span className="truncate">{opt.label}</span>
                      </span>
                      <span className="text-[11px] font-bold text-[#ffc640] tabular-nums shrink-0">
                        {previewTime} {previewAbbr}
                      </span>
                    </button>
                  );
                })
              )}
            </div>
          </div>
        )}
      </div>
    </header>
  );
};
