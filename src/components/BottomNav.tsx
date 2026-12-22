import React from 'react';
import { Home, User, FileText, BookOpen, Image, Activity, Settings } from 'lucide-react';
import { ActiveTab } from '../types';
import { useAuth } from '../lib/AuthContext';

interface BottomNavProps {
  activeTab: ActiveTab;
  setActiveTab: (tab: ActiveTab) => void;
  isMobileFrame?: boolean;
}

export const BottomNav: React.FC<BottomNavProps> = ({
  activeTab,
  setActiveTab,
  isMobileFrame = false
}) => {
  const { isAdmin } = useAuth();

  const tabs = [
    { id: 'home', label: 'Home', icon: Home },
    { id: 'about', label: 'About', icon: User },
    { id: 'papers', label: 'Papers', icon: FileText },
    { id: 'blog', label: 'Blog', icon: BookOpen },
    { id: 'gallery', label: 'Gallery', icon: Image },
    { id: 'analytics', label: 'Analytics', icon: Activity },
    ...(isAdmin ? [{ id: 'settings', label: 'Settings', icon: Settings }] : [])
  ];

  return (
    <nav
      className={
        isMobileFrame
          ? 'shrink-0 relative z-30 w-full bg-[#051424]/95 backdrop-blur-md border-t border-[#1c2b3c] py-1.5 px-1.5'
          : 'fixed bottom-0 left-0 right-0 z-40 bg-[#051424]/95 backdrop-blur-md border-t border-[#1c2b3c] py-1.5 px-1.5 sm:px-2'
      }
    >
      <div
        className={
          isMobileFrame
            ? 'w-full flex items-center justify-between gap-0.5'
            : 'max-w-md md:max-w-2xl mx-auto flex items-center justify-between sm:justify-around gap-0.5'
        }
      >
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;

          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as ActiveTab)}
              className={`relative flex-1 min-w-0 flex flex-col items-center justify-center rounded-lg transition-all ${
                isMobileFrame ? 'py-1 px-0.5' : 'py-1 px-0.5 sm:px-2.5'
              } ${
                isActive
                  ? 'bg-[#1c2b3c] text-[#ffc640] border border-[#ffc640]/40 font-semibold shadow-inner'
                  : 'text-[#c6c6cd] hover:text-[#d4e4fa] hover:bg-[#122131] border border-transparent'
              }`}
              title={tab.label}
            >
              <Icon
                className={`${isMobileFrame ? 'w-3.5 h-3.5' : 'w-4 h-4'} mb-0.5 shrink-0 ${
                  isActive ? 'text-[#ffc640]' : 'text-[#c6c6cd]'
                }`}
              />
              <span
                className={`${
                  isMobileFrame ? 'text-[9px]' : 'text-[9px] sm:text-[10px]'
                } font-mono tracking-tight leading-none truncate max-w-full`}
              >
                {tab.label}
              </span>
            </button>
          );
        })}
      </div>
      {isMobileFrame && (
        <div className="flex justify-center pt-1.5">
          <div className="w-24 h-1 rounded-full bg-[#273647]" />
        </div>
      )}
    </nav>
  );
};
