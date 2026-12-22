import React, { useState, useEffect, useRef } from 'react';
import { Header } from './components/Header';
import { Footer } from './components/Footer';
import { BottomNav } from './components/BottomNav';
import { HomeView } from './components/views/HomeView';
import { AboutView } from './components/views/AboutView';
import { PapersView } from './components/views/PapersView';
import { BlogView } from './components/views/BlogView';
import { GalleryView } from './components/views/GalleryView';
import { SettingsView } from './components/views/SettingsView';
import { AnalyticsDashboard } from './components/views/AnalyticsDashboard';

import { ContactModal } from './components/modals/ContactModal';
import { PaperModal } from './components/modals/PaperModal';
import { TaskReminderModal } from './components/modals/TaskReminderModal';
import { AuthModal } from './components/modals/AuthModal';

import { EditProfileModal } from './components/modals/EditProfileModal';
import { PublicationModal } from './components/modals/PublicationModal';
import { BlogPostModal } from './components/modals/BlogPostModal';
import { GalleryItemModal } from './components/modals/GalleryItemModal';
import { ResearcherSubmissionModal } from './components/modals/ResearcherSubmissionModal';

import { ActiveTab, Publication, BlogPost, GalleryItem } from './types';
import { localDB } from './lib/db';
import { applyThemeSettings } from './lib/theme';
import { useAuth } from './lib/AuthContext';

export default function App() {
  const { isAdmin } = useAuth();
  const [activeTab, setActiveTab] = useState<ActiveTab>('home');
  const [isMobileFrame, setIsMobileFrame] = useState(false);
  const frameScrollRef = useRef<HTMLDivElement>(null);

  // Redirect away from Portal Management & Settings unless Admin is logged in
  useEffect(() => {
    if (activeTab === 'settings' && !isAdmin) {
      setActiveTab('home');
    }
  }, [activeTab, isAdmin]);

  useEffect(() => {
    if (isMobileFrame && frameScrollRef.current) {
      frameScrollRef.current.scrollTo({ top: 0, behavior: 'smooth' });
    } else if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, [activeTab, isMobileFrame]);

  // Sync UI & Theme Customization globally + listen to OS theme when displayMode === 'system'
  useEffect(() => {
    const applyCurrent = () => {
      const currentSettings = localDB.getState().settings;
      applyThemeSettings(currentSettings);
    };

    applyCurrent();
    const unsub = localDB.subscribe((state) => {
      applyThemeSettings(state.settings);
    });

    const mediaQuery =
      typeof window !== 'undefined' && typeof window.matchMedia === 'function'
        ? window.matchMedia('(prefers-color-scheme: dark)')
        : null;

    const handleSystemThemeChange = () => {
      if (localDB.getState().settings.displayMode === 'system') {
        applyCurrent();
      }
    };

    mediaQuery?.addEventListener('change', handleSystemThemeChange);
    return () => {
      unsub();
      mediaQuery?.removeEventListener('change', handleSystemThemeChange);
    };
  }, []);

  // Modals
  const [isContactModalOpen, setIsContactModalOpen] = useState(false);
  const [isTaskModalOpen, setIsTaskModalOpen] = useState(false);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [selectedPublication, setSelectedPublication] = useState<Publication | null>(null);

  // Researcher Submissions Modal
  const [submissionModalState, setSubmissionModalState] = useState<{
    isOpen: boolean;
    initialType?: 'publication' | 'blog' | 'gallery' | 'collaboration';
  }>({ isOpen: false, initialType: 'publication' });

  // Dynamic Content Modals
  const [isEditProfileOpen, setIsEditProfileOpen] = useState(false);

  // Search filtering state across tabs
  const [searchQueryForPapers, setSearchQueryForPapers] = useState<string>('');
  const [searchQueryForBlog, setSearchQueryForBlog] = useState<string>('');
  const [selectedBlogPostId, setSelectedBlogPostId] = useState<string | null>(null);
  const [searchQueryForGallery, setSearchQueryForGallery] = useState<string>('');
  const [selectedGalleryItem, setSelectedGalleryItem] = useState<GalleryItem | null>(null);

  const [pubModalState, setPubModalState] = useState<{
    isOpen: boolean;
    pubToEdit: Publication | null;
  }>({ isOpen: false, pubToEdit: null });

  const [blogModalState, setBlogModalState] = useState<{
    isOpen: boolean;
    postToEdit: BlogPost | null;
  }>({ isOpen: false, postToEdit: null });

  const [galleryModalState, setGalleryModalState] = useState<{
    isOpen: boolean;
    itemToEdit: GalleryItem | null;
  }>({ isOpen: false, itemToEdit: null });

  const renderCurrentView = () => {
    switch (activeTab) {
      case 'home':
        return (
          <HomeView
            setActiveTab={setActiveTab}
            onOpenContactModal={() => setIsContactModalOpen(true)}
            onOpenEditProfileModal={() => setIsEditProfileOpen(true)}
            onOpenAddPaperModal={() => setPubModalState({ isOpen: true, pubToEdit: null })}
            onOpenEditPaperModal={(pub) => setPubModalState({ isOpen: true, pubToEdit: pub })}
          />
        );
      case 'about':
        return (
          <AboutView
            onOpenContactModal={() => setIsContactModalOpen(true)}
            onOpenEditProfileModal={() => setIsEditProfileOpen(true)}
          />
        );
      case 'papers':
        return (
          <PapersView
            onSelectPaper={(pub) => setSelectedPublication(pub)}
            onOpenAddPaperModal={() => setPubModalState({ isOpen: true, pubToEdit: null })}
            onOpenEditPaperModal={(pub) => setPubModalState({ isOpen: true, pubToEdit: pub })}
            initialSearchQuery={searchQueryForPapers}
          />
        );
      case 'blog':
        return (
          <BlogView
            onOpenAddPostModal={() => setBlogModalState({ isOpen: true, postToEdit: null })}
            onOpenEditPostModal={(post) => setBlogModalState({ isOpen: true, postToEdit: post })}
            initialSearchQuery={searchQueryForBlog}
            selectedPostId={selectedBlogPostId}
          />
        );
      case 'gallery':
        return (
          <GalleryView
            onOpenAddGalleryModal={() => setGalleryModalState({ isOpen: true, itemToEdit: null })}
            onOpenEditGalleryModal={(item) => setGalleryModalState({ isOpen: true, itemToEdit: item })}
            initialSearchQuery={searchQueryForGallery}
            initialSelectedImage={selectedGalleryItem}
          />
        );
      case 'settings':
        if (!isAdmin) {
          return (
            <HomeView
              setActiveTab={setActiveTab}
              onOpenContactModal={() => setIsContactModalOpen(true)}
              onOpenEditProfileModal={() => setIsEditProfileOpen(true)}
              onOpenAddPaperModal={() => setPubModalState({ isOpen: true, pubToEdit: null })}
              onOpenEditPaperModal={(pub) => setPubModalState({ isOpen: true, pubToEdit: pub })}
            />
          );
        }
        return (
          <SettingsView
            setActiveTab={setActiveTab}
            onOpenEditProfileModal={() => setIsEditProfileOpen(true)}
            onOpenAddPaperModal={() => setPubModalState({ isOpen: true, pubToEdit: null })}
            onOpenAddPostModal={() => setBlogModalState({ isOpen: true, postToEdit: null })}
            onOpenAddGalleryModal={() => setGalleryModalState({ isOpen: true, itemToEdit: null })}
            onOpenResearcherSubmissionModal={(type) =>
              setSubmissionModalState({ isOpen: true, initialType: type || 'publication' })
            }
          />
        );
      case 'analytics':
        return <AnalyticsDashboard />;
      default:
        return (
          <HomeView
            setActiveTab={setActiveTab}
            onOpenContactModal={() => setIsContactModalOpen(true)}
            onOpenEditProfileModal={() => setIsEditProfileOpen(true)}
            onOpenAddPaperModal={() => setPubModalState({ isOpen: true, pubToEdit: null })}
            onOpenEditPaperModal={(pub) => setPubModalState({ isOpen: true, pubToEdit: pub })}
          />
        );
    }
  };

  return (
    <div
      className={`min-h-screen bg-[#051424] text-[#d4e4fa] font-sans flex flex-col items-center ${
        isMobileFrame ? 'justify-center px-2 py-3 sm:py-5 overflow-hidden h-screen' : ''
      }`}
    >
      {/* Container wrapper adjusting for Mobile Frame toggle or Full Responsive View */}
      <div
        data-mobile-frame={isMobileFrame ? 'true' : undefined}
        className={`w-full transition-all duration-300 ${
          isMobileFrame
            ? 'mobile-frame-sim max-w-[420px] h-full max-h-[860px] rounded-[34px] border-[8px] border-[#1c2b3c] shadow-2xl overflow-hidden bg-[#051424] flex flex-col relative'
            : 'max-w-6xl px-3 sm:px-6'
        }`}
      >
        {/* Subtle Phone Bezel Speaker Bar (Simulation Only) */}
        {isMobileFrame && (
          <div className="shrink-0 h-5 bg-[#051424] border-b border-[#1c2b3c]/70 flex items-center justify-center relative">
            <div className="w-16 h-1.5 rounded-full bg-[#1c2b3c]" />
          </div>
        )}

        {/* Header */}
        <Header
          activeTab={activeTab}
          setActiveTab={setActiveTab}
          isMobileFrame={isMobileFrame}
          setIsMobileFrame={setIsMobileFrame}
          onOpenTaskModal={() => setIsTaskModalOpen(true)}
          onOpenAuthModal={() => setIsAuthModalOpen(true)}
          onOpenSubmissionModal={(type) =>
            setSubmissionModalState({ isOpen: true, initialType: type || 'publication' })
          }
          onSelectPublication={(pub) => {
            setSelectedPublication(pub);
            setActiveTab('papers');
          }}
          onSelectBlogPost={(post) => {
            setSelectedBlogPostId(post.id);
            setActiveTab('blog');
          }}
          onSelectGalleryItem={(item) => {
            setSelectedGalleryItem(item);
            setActiveTab('gallery');
          }}
          onViewAllInTab={(tab, query) => {
            if (tab === 'papers') {
              setSearchQueryForPapers(query);
              setActiveTab('papers');
            } else if (tab === 'blog') {
              setSearchQueryForBlog(query);
              setActiveTab('blog');
            } else if (tab === 'gallery') {
              setSearchQueryForGallery(query);
              setActiveTab('gallery');
            }
          }}
        />

        {/* Scrollable Content Region (bounds scrolling cleanly inside phone frame) */}
        <div
          ref={frameScrollRef}
          className={isMobileFrame ? 'flex-1 min-h-0 overflow-y-auto overflow-x-hidden flex flex-col' : ''}
        >
          {/* Main Content Area */}
          <main
            className={
              isMobileFrame
                ? 'p-3.5 flex-1 min-w-0'
                : 'p-4 sm:p-6 min-h-[calc(100vh-140px)]'
            }
          >
            {renderCurrentView()}
          </main>

          {/* Global Footer with Admin Login & Portal */}
          <Footer
            isMobileFrame={isMobileFrame}
            setActiveTab={setActiveTab}
            onOpenAuthModal={() => setIsAuthModalOpen(true)}
            onOpenSubmissionModal={(type) =>
              setSubmissionModalState({ isOpen: true, initialType: type || 'publication' })
            }
          />
        </div>

        {/* Navigation Bar (docked inside frame when simulating mobile) */}
        <BottomNav
          activeTab={activeTab}
          setActiveTab={setActiveTab}
          isMobileFrame={isMobileFrame}
        />
      </div>

      {/* Global Interactive Modals */}
      <ResearcherSubmissionModal
        isOpen={submissionModalState.isOpen}
        initialType={submissionModalState.initialType}
        onClose={() => setSubmissionModalState({ isOpen: false })}
        onSubmissionSuccess={() => {}}
      />

      <AuthModal
        isOpen={isAuthModalOpen}
        onClose={() => setIsAuthModalOpen(false)}
      />

      <ContactModal
        isOpen={isContactModalOpen}
        onClose={() => setIsContactModalOpen(false)}
      />

      <PaperModal
        publication={selectedPublication}
        onClose={() => setSelectedPublication(null)}
      />

      <TaskReminderModal
        isOpen={isTaskModalOpen}
        onClose={() => setIsTaskModalOpen(false)}
      />

      {/* Dynamic Data CRUD Modals */}
      <EditProfileModal
        isOpen={isEditProfileOpen}
        onClose={() => setIsEditProfileOpen(false)}
      />

      <PublicationModal
        isOpen={pubModalState.isOpen}
        publicationToEdit={pubModalState.pubToEdit}
        onClose={() => setPubModalState({ isOpen: false, pubToEdit: null })}
      />

      <BlogPostModal
        isOpen={blogModalState.isOpen}
        postToEdit={blogModalState.postToEdit}
        onClose={() => setBlogModalState({ isOpen: false, postToEdit: null })}
      />

      <GalleryItemModal
        isOpen={galleryModalState.isOpen}
        itemToEdit={galleryModalState.itemToEdit}
        onClose={() => setGalleryModalState({ isOpen: false, itemToEdit: null })}
      />
    </div>
  );
}
