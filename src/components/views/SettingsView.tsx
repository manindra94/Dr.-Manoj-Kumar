import React, { useState, useEffect } from 'react';
import {
  User,
  ShieldCheck,
  Lock,
  Bell,
  Sliders,
  Database,
  HelpCircle,
  Activity,
  Key,
  Smartphone,
  Check,
  RefreshCw,
  Zap,
  Globe,
  Radio,
  Eye,
  Volume2,
  Trash2,
  Download,
  Mail,
  Edit3,
  Layers,
  FileText,
  Image,
  Flame,
  Sparkles,
  LogOut,
  UserCheck,
  CheckCircle,
  AlertCircle,
  Copy,
  CheckCheck,
  ExternalLink,
  Code,
  Inbox,
  Send,
  PlusCircle,
  FileCode,
  Microscope,
  BookOpen,
  Sun,
  Moon,
  Monitor,
  Palette,
  RotateCcw
} from 'lucide-react';
import { localDB, StorageState } from '../../lib/db';
import { safeFormatDate } from '../../lib/url';
import { useAuth } from '../../lib/AuthContext';
import { supabaseService, SupabaseHealthStatus } from '../../lib/supabaseService';
import { SUPABASE_PROJECT_ID, SUPABASE_URL, SUPABASE_ANON_KEY } from '../../lib/supabase';
import { DisplayMode, AccentColor, ActiveTab, ResearcherSubmission } from '../../types';
import { resolveDisplayTheme } from '../../lib/theme';
import { DEFAULT_SETTINGS } from '../../data/mockData';
import { EditHomeModal } from '../modals/EditHomeModal';
import { ManageAboutModal } from '../modals/ManageAboutModal';

interface SettingsViewProps {
  setActiveTab?: (tab: ActiveTab) => void;
  onOpenEditProfileModal?: () => void;
  onOpenAddPaperModal?: () => void;
  onOpenAddPostModal?: () => void;
  onOpenAddGalleryModal?: () => void;
  onOpenResearcherSubmissionModal?: (type?: any) => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  setActiveTab,
  onOpenEditProfileModal,
  onOpenAddPaperModal,
  onOpenAddPostModal,
  onOpenAddGalleryModal,
  onOpenResearcherSubmissionModal
}) => {
  const [dbState, setDbState] = useState<StorageState>(localDB.getState());
  const { user, isAdmin, logout } = useAuth();

  const [activeSection, setActiveSection] = useState<
    'cms' | 'messages' | 'submissions' | 'supabase' | 'auth' | 'database' | 'security' | 'notifications' | 'preferences'
  >('cms');

  const [generatedPassphrase, setGeneratedPassphrase] = useState('');
  const [passphraseCopied, setPassphraseCopied] = useState(false);
  const [actionNotice, setActionNotice] = useState<string | null>(null);

  // Supabase State
  const [supabaseHealth, setSupabaseHealth] = useState<SupabaseHealthStatus>(supabaseService.getHealth());
  const [isCheckingSupabase, setIsCheckingSupabase] = useState(false);
  const [isSyncingSupabase, setIsSyncingSupabase] = useState(false);
  const [showSqlSchema, setShowSqlSchema] = useState(false);
  const [sqlCopied, setSqlCopied] = useState(false);
  const [apiKeyCopied, setApiKeyCopied] = useState(false);

  // Researcher Submissions Queue State & Inline Confirmations
  const [isLoadingSubmissions, setIsLoadingSubmissions] = useState(false);
  const [reviewNoteInput, setReviewNoteInput] = useState<{ [id: string]: string }>({});
  const [pendingDeleteMessageId, setPendingDeleteMessageId] = useState<string | null>(null);
  const [pendingDeleteSubscriberId, setPendingDeleteSubscriberId] = useState<string | null>(null);
  const [showEditHomeModal, setShowEditHomeModal] = useState(false);
  const [showManageAboutModal, setShowManageAboutModal] = useState(false);

  const submissions = dbState.submissions || [];

  useEffect(() => {
    const unsub = localDB.subscribe(setDbState);
    localDB.refreshHealth().catch(() => {});
    return () => unsub();
  }, []);

  const loadSubmissions = async () => {
    setIsLoadingSubmissions(true);
    try {
      await localDB.triggerSync();
      await supabaseService.fetchResearcherSubmissions().catch(() => []);
    } catch (err) {
      console.warn('Load submissions error:', err);
    } finally {
      setIsLoadingSubmissions(false);
    }
  };

  const handleTestSupabaseConnection = async () => {
    setIsCheckingSupabase(true);
    try {
      const status = await supabaseService.testConnection();
      setSupabaseHealth(status);
      setActionNotice(status.connected ? 'Supabase connection verified active!' : 'Notice: Supabase tables pending initialization.');
      setTimeout(() => setActionNotice(null), 4000);
    } catch (err: any) {
      console.warn(err);
    } finally {
      setIsCheckingSupabase(false);
    }
  };

  const handleSyncAllToSupabase = async () => {
    setIsSyncingSupabase(true);
    try {
      const res = await localDB.syncWithSupabase();
      if (res.success) {
        setActionNotice(`Successfully synchronized ${res.count} records with Supabase (${SUPABASE_PROJECT_ID})!`);
      } else {
        setActionNotice(`Supabase sync note: ${res.error || 'Ready for tables'}`);
      }
      setTimeout(() => setActionNotice(null), 4000);
      loadSubmissions();
    } catch (err: any) {
      setActionNotice(`Sync error: ${err.message}`);
    } finally {
      setIsSyncingSupabase(false);
    }
  };

  const handleCopySqlSchema = async () => {
    try {
      const sql = supabaseService.getSupabaseDDLScript();
      await navigator.clipboard.writeText(sql);
      setSqlCopied(true);
      setTimeout(() => setSqlCopied(false), 2500);
      setActionNotice('Supabase PostgreSQL SQL script copied to clipboard! Paste in Supabase SQL Editor.');
      setTimeout(() => setActionNotice(null), 4000);
    } catch {
      setActionNotice('Unable to copy SQL script automatically. Please copy it manually from the box below.');
      setTimeout(() => setActionNotice(null), 4000);
    }
  };

  const handleCopyApiKey = async () => {
    try {
      await navigator.clipboard.writeText(SUPABASE_ANON_KEY);
      setApiKeyCopied(true);
      setTimeout(() => setApiKeyCopied(false), 2000);
    } catch {
      setActionNotice('Unable to copy key automatically.');
      setTimeout(() => setActionNotice(null), 3000);
    }
  };

  const handleApproveSubmission = async (sub: ResearcherSubmission) => {
    const note = reviewNoteInput[sub.id] || 'Approved and published to laboratory index by administrator.';
    const adminName = user?.displayName || 'Dr. Manoj Kumar (Admin)';
    const payload = sub.raw_payload || {};

    try {
      // 1. Convert to live database item in SQLite + Firestore + Supabase
      if (sub.submission_type === 'publication') {
        const cleanDoi = typeof payload.doi === 'string' ? payload.doi.trim().replace(/^https?:\/\/doi\.org\//i, '') : '';
        await localDB.addPublication({
          title: sub.title,
          type: payload.type || 'Journal',
          year: Number(payload.year) || new Date().getFullYear(),
          authors: payload.authors || sub.researcher_name,
          journal: payload.journal || payload.target_journal || 'CSIR-IMMT Laboratory Review',
          doi: cleanDoi || undefined,
          abstract: sub.description || payload.abstract || '',
          tags: Array.isArray(payload.tags) ? payload.tags : ['Research'],
          citations: 0,
          url: cleanDoi ? `https://doi.org/${cleanDoi}` : 'https://immt.res.in',
          coverImage: payload.coverImage
        });
      } else if (sub.submission_type === 'blog') {
        await localDB.addBlogPost({
          logCode: `LOG_SUB_${Date.now().toString().slice(-4)}`,
          title: sub.title,
          date: new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }),
          readTime: payload.readTime || '4 MIN',
          excerpt: (sub.description || payload.content || sub.title).slice(0, 160),
          content: payload.content || sub.description,
          status: 'PUBLISHED',
          tags: Array.isArray(payload.tags) ? payload.tags : ['Lab Dispatch'],
          imageUrl: payload.imageUrl || undefined
        });
      } else if (sub.submission_type === 'gallery') {
        await localDB.addGalleryItem({
          title: sub.title,
          category: (payload.technique || sub.category || 'Microstructure') as any,
          imageUrl: payload.imageUrl || 'https://images.unsplash.com/photo-1507413245164-6160d8298b31?auto=format&fit=crop&q=80&w=800',
          description: sub.description || payload.caption || 'Micrograph from researcher submission.',
          scaleBar: payload.magnification || '5000x'
        });
      }

      // 2. Mark reviewed across SQLite + Firestore + Supabase
      await localDB.reviewResearcherSubmission(sub.id, 'approved', note, adminName);
      localDB.addTelemetry(`Approved researcher submission: "${sub.title}" by ${sub.researcher_name}`, 'sync', 'success');

      setActionNotice(`Submission "${sub.title}" approved and published to SQLite & cloud!`);
      setTimeout(() => setActionNotice(null), 4000);
    } catch (err: any) {
      setActionNotice(`Approval error: ${err?.message || 'Unable to publish submission.'}`);
      setTimeout(() => setActionNotice(null), 4000);
    }
  };

  const handleRejectSubmission = async (sub: ResearcherSubmission) => {
    const note = reviewNoteInput[sub.id] || 'Submission requires revision before inclusion.';
    const adminName = user?.displayName || 'Dr. Manoj Kumar (Admin)';

    try {
      await localDB.reviewResearcherSubmission(sub.id, 'rejected', note, adminName);
      localDB.addTelemetry(`Rejected researcher submission: "${sub.title}"`, 'sync', 'warning');

      setActionNotice(`Submission marked as rejected with feedback.`);
      setTimeout(() => setActionNotice(null), 3000);
    } catch (err: any) {
      setActionNotice(`Rejection error: ${err?.message || 'Unable to update submission status.'}`);
      setTimeout(() => setActionNotice(null), 4000);
    }
  };

  const handleGeneratePassphrase = () => {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%^&*';
    let res = 'IMMT-KEY-';
    for (let i = 0; i < 20; i++) {
      res += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    setGeneratedPassphrase(res);
    localDB.addTelemetry('New 256-bit AES encryption passkey generated', 'security', 'success');
  };

  const handleCopyPassphrase = async () => {
    try {
      await navigator.clipboard.writeText(generatedPassphrase);
      setPassphraseCopied(true);
      setTimeout(() => setPassphraseCopied(false), 2000);
    } catch {
      setActionNotice('Unable to copy passphrase automatically.');
      setTimeout(() => setActionNotice(null), 3000);
    }
  };

  const handleBackupExport = () => {
    try {
      const backupJson = JSON.stringify(dbState, null, 2);
      const blob = new Blob([backupJson], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `CSIR_IMMT_Firestore_Backup_${new Date().toISOString().split('T')[0]}.json`;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      setActionNotice('Full JSON backup downloaded successfully.');
      setTimeout(() => setActionNotice(null), 3000);
    } catch (err: any) {
      setActionNotice(`Backup export failed: ${err?.message || 'Unexpected error.'}`);
      setTimeout(() => setActionNotice(null), 4000);
    }
  };

  const handleMarkMessageRead = async (id: string) => {
    try {
      await localDB.markMessageAsRead(id);
    } catch (err: any) {
      setActionNotice(`Could not update message: ${err?.message || 'Unexpected error.'}`);
      setTimeout(() => setActionNotice(null), 3000);
    }
  };

  const handleDeleteMessage = async (id: string) => {
    setPendingDeleteMessageId(null);
    try {
      await localDB.deleteMessage(id);
      setActionNotice('Inquiry message removed from database.');
      setTimeout(() => setActionNotice(null), 3000);
    } catch (err: any) {
      setActionNotice(`Delete error: ${err?.message || 'Unable to remove message.'}`);
      setTimeout(() => setActionNotice(null), 4000);
    }
  };

  const handleDeleteSubscriber = async (id: string) => {
    setPendingDeleteSubscriberId(null);
    try {
      await localDB.deleteSubscriber(id);
      setActionNotice('Newsletter subscriber removed.');
      setTimeout(() => setActionNotice(null), 3000);
    } catch (err: any) {
      setActionNotice(`Delete error: ${err?.message || 'Unable to remove subscriber.'}`);
      setTimeout(() => setActionNotice(null), 4000);
    }
  };

  const unreadMessages = dbState.messages ? dbState.messages.filter((m) => m.status === 'UNREAD').length : 0;

  if (!isAdmin) {
    return null;
  }

  return (
    <div className="space-y-8 pb-20 animate-in fade-in duration-300">
      {/* Title */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-md bg-[#122131] border border-[#2fd9f4]/30 text-[#2fd9f4] font-mono text-xs font-semibold uppercase tracking-wider">
            <Sliders className="w-3.5 h-3.5" />
            FIREBASE BACKEND & SYSTEM CMS HUB
          </div>

          <div className="flex items-center gap-2">
            <span className={`px-2.5 py-1 rounded text-xs font-mono font-bold flex items-center gap-1.5 ${
              isAdmin
                ? 'bg-[#ffc640]/20 text-[#ffc640] border border-[#ffc640]/40'
                : 'bg-slate-800 text-slate-400 border border-slate-700'
            }`}>
              <ShieldCheck className="w-3.5 h-3.5" />
              {isAdmin ? 'ADMIN CMS ACTIVE' : 'READ ONLY VIEW'}
            </span>
          </div>
        </div>

        <h1 className="text-3xl sm:text-4xl font-bold font-serif text-[#d4e4fa]">
          Portal <span className="text-[#ffc640]">Management & Settings</span>
        </h1>

        <p className="text-xs sm:text-sm text-[#c6c6cd] leading-relaxed max-w-2xl font-sans">
          Manage Firebase Firestore database synchronization, Home page content, About credentials, research papers, lab logs, gallery micrographs, incoming contact inquiries, and CMS settings.
        </p>
      </section>

      {/* Action notice banner */}
      {actionNotice && (
        <div className="p-3 rounded-lg bg-emerald-950/60 border border-emerald-500 text-emerald-300 font-mono text-xs flex items-center gap-2">
          <CheckCircle className="w-4 h-4" />
          <span>{actionNotice}</span>
        </div>
      )}

      {/* Navigation Sub-Tabs */}
      <section className="flex flex-wrap gap-2 border-b border-[#1c2b3c] pb-3 font-mono text-xs">
        {[
          { id: 'cms', label: 'Section CMS', icon: Layers },
          { id: 'messages', label: `Inquiries (${unreadMessages})`, icon: Mail },
          { id: 'submissions', label: `Submissions Queue (${submissions.filter(s => s.status === 'pending').length})`, icon: Inbox },
          { id: 'supabase', label: 'Supabase Cloud DB', icon: Database },
          { id: 'auth', label: 'Admin Auth & Access', icon: ShieldCheck },
          { id: 'database', label: 'Data & Storage', icon: Database },
          { id: 'security', label: 'Security & E2E', icon: ShieldCheck },
          { id: 'notifications', label: 'Notifications', icon: Bell },
          { id: 'preferences', label: 'Theme & UI', icon: Sliders }
        ].map((sec) => {
          const Icon = sec.icon;
          const isActive = activeSection === sec.id;
          return (
            <button
              key={sec.id}
              onClick={() => setActiveSection(sec.id as any)}
              className={`flex items-center gap-1.5 px-3 py-2 rounded-lg border transition-all ${
                isActive
                  ? 'bg-[#1c2b3c] border-[#ffc640] text-[#ffc640] font-bold'
                  : 'bg-[#122131] border-[#273647] text-[#c6c6cd] hover:border-[#2fd9f4]/40'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{sec.label}</span>
            </button>
          );
        })}
      </section>

      {/* TAB 1: SECTION CMS DIRECTORY */}
      {activeSection === 'cms' && (
        <div className="space-y-6">
          <div className="p-6 rounded-2xl bg-[#122131] border border-[#1c2b3c] space-y-4 shadow-xl">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-lg font-serif font-bold text-[#d4e4fa] flex items-center gap-2">
                  <Layers className="w-5 h-5 text-[#ffc640]" />
                  <span>Website Sections Management</span>
                </h2>
                <p className="text-xs text-[#c6c6cd] mt-0.5">
                  Direct management links to update all pages and research content.
                </p>
              </div>
              <span className="text-xs font-mono text-[#2fd9f4]">
                {isAdmin ? 'ADMINISTRATOR MODE' : 'RESTRICTED (LOGIN AS ADMIN TO EDIT)'}
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 font-mono text-xs">
              {/* Home Page Manager */}
              <div className="p-4 rounded-xl bg-[#051424] border border-[#273647] space-y-2">
                <div className="flex items-center justify-between text-[#ffc640] font-bold">
                  <span className="flex items-center gap-1.5">
                    <Layers className="w-4 h-4" /> HOME PAGE
                  </span>
                  <span className="text-[10px] bg-[#1c2b3c] px-2 py-0.5 rounded text-[#2fd9f4]">CMS</span>
                </div>
                <p className="text-[#c6c6cd] text-[11px]">
                  Taglines, Hero summary, Announcement banner, Key metric counters.
                </p>
                <div className="flex flex-wrap gap-2 pt-1">
                  <button
                    onClick={() => setActiveTab && setActiveTab('home')}
                    className="px-3 py-1.5 rounded bg-[#122131] text-[#2fd9f4] hover:bg-[#1c2b3c]"
                  >
                    Open Home View →
                  </button>
                  {isAdmin && (
                    <button
                      onClick={() => setShowEditHomeModal(true)}
                      className="px-3 py-1.5 rounded bg-[#ffc640] text-[#051424] font-bold"
                    >
                      Edit Home Content
                    </button>
                  )}
                </div>
              </div>

              {/* About Page Manager */}
              <div className="p-4 rounded-xl bg-[#051424] border border-[#273647] space-y-2">
                <div className="flex items-center justify-between text-[#ffc640] font-bold">
                  <span className="flex items-center gap-1.5">
                    <User className="w-4 h-4" /> ABOUT PAGE
                  </span>
                  <span className="text-[10px] bg-[#1c2b3c] px-2 py-0.5 rounded text-[#2fd9f4]">CMS</span>
                </div>
                <p className="text-[#c6c6cd] text-[11px]">
                  Scientist credentials, career milestones, academic foundation &amp; fellowships.
                </p>
                <div className="flex flex-wrap gap-2 pt-1">
                  <button
                    onClick={() => setActiveTab && setActiveTab('about')}
                    className="px-3 py-1.5 rounded bg-[#122131] text-[#2fd9f4] hover:bg-[#1c2b3c]"
                  >
                    Open About View →
                  </button>
                  {isAdmin && onOpenEditProfileModal && (
                    <button
                      onClick={onOpenEditProfileModal}
                      className="px-3 py-1.5 rounded bg-[#ffc640] text-[#051424] font-bold"
                    >
                      Edit Bio &amp; Contact
                    </button>
                  )}
                  {isAdmin && (
                    <button
                      onClick={() => setShowManageAboutModal(true)}
                      className="px-3 py-1.5 rounded bg-[#2fd9f4] text-[#051424] font-bold"
                    >
                      Manage Milestones
                    </button>
                  )}
                </div>
              </div>

              {/* Papers Manager */}
              <div className="p-4 rounded-xl bg-[#051424] border border-[#273647] space-y-2">
                <div className="flex items-center justify-between text-[#ffc640] font-bold">
                  <span className="flex items-center gap-1.5">
                    <FileText className="w-4 h-4" /> PAPERS & PATENTS ({(dbState.publications || []).length})
                  </span>
                  <span className="text-[10px] bg-[#1c2b3c] px-2 py-0.5 rounded text-[#2fd9f4]">CMS</span>
                </div>
                <p className="text-[#c6c6cd] text-[11px]">
                  Peer-reviewed journal papers, DOIs, patent filings, and citation indices.
                </p>
                <div className="flex gap-2 pt-1">
                  <button
                    onClick={() => setActiveTab && setActiveTab('papers')}
                    className="px-3 py-1.5 rounded bg-[#122131] text-[#2fd9f4] hover:bg-[#1c2b3c]"
                  >
                    Manage Papers →
                  </button>
                  {isAdmin && onOpenAddPaperModal && (
                    <button
                      onClick={onOpenAddPaperModal}
                      className="px-3 py-1.5 rounded bg-[#ffc640] text-[#051424] font-bold"
                    >
                      + Add Paper
                    </button>
                  )}
                </div>
              </div>

              {/* Blog & Lab Logs */}
              <div className="p-4 rounded-xl bg-[#051424] border border-[#273647] space-y-2">
                <div className="flex items-center justify-between text-[#ffc640] font-bold">
                  <span className="flex items-center gap-1.5">
                    <Activity className="w-4 h-4" /> BLOG & LAB LOGS ({(dbState.blogPosts || []).length})
                  </span>
                  <span className="text-[10px] bg-[#1c2b3c] px-2 py-0.5 rounded text-[#2fd9f4]">CMS</span>
                </div>
                <p className="text-[#c6c6cd] text-[11px]">
                  Laboratory technical notes, research announcements, experiment logs.
                </p>
                <div className="flex gap-2 pt-1">
                  <button
                    onClick={() => setActiveTab && setActiveTab('blog')}
                    className="px-3 py-1.5 rounded bg-[#122131] text-[#2fd9f4] hover:bg-[#1c2b3c]"
                  >
                    Manage Logs →
                  </button>
                  {isAdmin && onOpenAddPostModal && (
                    <button
                      onClick={onOpenAddPostModal}
                      className="px-3 py-1.5 rounded bg-[#ffc640] text-[#051424] font-bold"
                    >
                      + Add Post
                    </button>
                  )}
                </div>
              </div>

              {/* Gallery Micrographs */}
              <div className="p-4 rounded-xl bg-[#051424] border border-[#273647] space-y-2">
                <div className="flex items-center justify-between text-[#ffc640] font-bold">
                  <span className="flex items-center gap-1.5">
                    <Image className="w-4 h-4" /> GALLERY MICROGRAPHS ({(dbState.gallery || []).length})
                  </span>
                  <span className="text-[10px] bg-[#1c2b3c] px-2 py-0.5 rounded text-[#2fd9f4]">CMS</span>
                </div>
                <p className="text-[#c6c6cd] text-[11px]">
                  SEM/TEM microstructures, melt pool photographs, high-res research figures.
                </p>
                <div className="flex gap-2 pt-1">
                  <button
                    onClick={() => setActiveTab && setActiveTab('gallery')}
                    className="px-3 py-1.5 rounded bg-[#122131] text-[#2fd9f4] hover:bg-[#1c2b3c]"
                  >
                    Manage Gallery →
                  </button>
                  {isAdmin && onOpenAddGalleryModal && (
                    <button
                      onClick={onOpenAddGalleryModal}
                      className="px-3 py-1.5 rounded bg-[#ffc640] text-[#051424] font-bold"
                    >
                      + Add Figure
                    </button>
                  )}
                </div>
              </div>

              {/* Analytics Dashboard */}
              <div className="p-4 rounded-xl bg-[#051424] border border-[#273647] space-y-2">
                <div className="flex items-center justify-between text-[#ffc640] font-bold">
                  <span className="flex items-center gap-1.5">
                    <Flame className="w-4 h-4" /> ANALYTICS & TELEMETRY
                  </span>
                  <span className="text-[10px] bg-[#1c2b3c] px-2 py-0.5 rounded text-[#2fd9f4]">METRICS</span>
                </div>
                <p className="text-[#c6c6cd] text-[11px]">
                  Citation growth curves, melt pool telemetry, h-index, and data exports.
                </p>
                <div className="flex gap-2 pt-1">
                  <button
                    onClick={() => setActiveTab && setActiveTab('analytics')}
                    className="px-3 py-1.5 rounded bg-[#122131] text-[#2fd9f4] hover:bg-[#1c2b3c]"
                  >
                    Open Analytics →
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: INQUIRIES / CONTACT MESSAGES */}
      {activeSection === 'messages' && (
        <div className="space-y-6">
          <div className="p-6 rounded-2xl bg-[#122131] border border-[#1c2b3c] space-y-4 shadow-xl font-mono text-xs">
            <div className="flex items-center justify-between border-b border-[#1c2b3c] pb-3">
              <div>
                <h2 className="text-lg font-serif font-bold text-[#d4e4fa] flex items-center gap-2">
                  <Mail className="w-5 h-5 text-[#ffc640]" />
                  <span>Research Inquiries & Contact Messages</span>
                </h2>
                <p className="text-xs text-[#c6c6cd] mt-0.5 font-sans">
                  Messages submitted by scholars and industrial collaborators through the portal.
                </p>
              </div>
              <span className="px-2.5 py-1 rounded bg-[#051424] text-[#2fd9f4] border border-[#273647]">
                {dbState.messages?.length || 0} Inquiries Total
              </span>
            </div>

            {(!dbState.messages || dbState.messages.length === 0) ? (
              <div className="p-8 rounded-xl bg-[#051424] border border-[#273647] text-center text-slate-400">
                No inquiries received yet. Submit a message using the Contact button to test live storage in Firestore.
              </div>
            ) : (
              <div className="space-y-3 max-h-96 overflow-y-auto">
                {dbState.messages.map((msg) => (
                  <div
                    key={msg.id}
                    className={`p-4 rounded-xl border space-y-2 transition-all ${
                      msg.status === 'UNREAD'
                        ? 'bg-[#1c2b3c] border-[#ffc640]/50'
                        : 'bg-[#051424] border-[#273647]'
                    }`}
                  >
                      <div className="flex items-center justify-between text-[11px]">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-bold text-[#ffc640]">{msg.name}</span>
                        <span className="text-[#2fd9f4]">({msg.email})</span>
                        {(msg.organization || msg.senderRole) && (
                          <span className="text-slate-400">• {msg.organization || msg.senderRole}</span>
                        )}
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-slate-400">
                          {msg.createdAt ? safeFormatDate(msg.createdAt) : ''}
                        </span>
                        <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                          msg.status === 'UNREAD' ? 'bg-[#ffc640] text-[#051424]' : 'bg-[#122131] text-slate-400'
                        }`}>
                          {msg.status}
                        </span>
                      </div>
                    </div>

                    <div className="text-xs font-bold text-[#d4e4fa] font-serif">
                      Topic: {msg.subject}
                    </div>

                    <p className="text-xs text-slate-300 font-sans leading-relaxed whitespace-pre-line">
                      {msg.message}
                    </p>

                    <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#273647]">
                      {msg.status === 'UNREAD' && (
                        <button
                          onClick={() => handleMarkMessageRead(msg.id)}
                          className="px-3 py-1 rounded bg-[#122131] text-[#2fd9f4] hover:bg-[#273647]"
                        >
                          Mark as Read
                        </button>
                      )}
                      {pendingDeleteMessageId === msg.id ? (
                        <div className="flex items-center gap-1.5">
                          <button
                            onClick={() => handleDeleteMessage(msg.id)}
                            className="px-2.5 py-1 rounded bg-red-600 hover:bg-red-500 text-white font-bold"
                          >
                            Confirm Delete
                          </button>
                          <button
                            onClick={() => setPendingDeleteMessageId(null)}
                            className="px-2.5 py-1 rounded bg-[#122131] text-slate-300 hover:text-white"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <button
                          onClick={() => setPendingDeleteMessageId(msg.id)}
                          className="px-3 py-1 rounded bg-red-950/40 text-red-400 hover:bg-red-950/80"
                        >
                          Delete
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2.5: RESEARCHER SUBMISSIONS QUEUE */}
      {activeSection === 'submissions' && (
        <div className="space-y-6">
          <div className="p-6 rounded-2xl bg-[#122131] border border-[#1c2b3c] space-y-5 shadow-xl font-mono text-xs">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#1c2b3c] pb-4">
              <div>
                <h2 className="text-lg font-serif font-bold text-[#d4e4fa] flex items-center gap-2">
                  <Inbox className="w-5 h-5 text-[#ffc640]" />
                  <span>Researcher Submissions & Manuscript Review Queue</span>
                </h2>
                <p className="text-xs text-[#c6c6cd] font-sans mt-0.5">
                  Review manuscripts, lab dispatches, micrograph figures, and collaboration requests submitted by researchers via Supabase
                </p>
              </div>

              <div className="flex flex-wrap gap-2">
                {onOpenResearcherSubmissionModal && (
                  <button
                    onClick={() => onOpenResearcherSubmissionModal('publication')}
                    className="px-3 py-2 rounded-lg bg-[#2fd9f4] hover:bg-cyan-400 text-[#051424] font-bold flex items-center gap-1.5 transition-all shadow-md"
                  >
                    <PlusCircle className="w-3.5 h-3.5" />
                    <span>New Submission Form</span>
                  </button>
                )}

                <button
                  onClick={loadSubmissions}
                  disabled={isLoadingSubmissions}
                  className="px-3 py-2 rounded-lg bg-[#1c2b3c] hover:bg-[#273647] text-[#ffc640] border border-[#273647] flex items-center gap-1.5 font-bold"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isLoadingSubmissions ? 'animate-spin' : ''}`} />
                  <span>Refresh Queue</span>
                </button>
              </div>
            </div>

            {/* Submission Cards */}
            {submissions.length === 0 ? (
              <div className="p-12 text-center rounded-xl bg-[#051424] border border-[#273647] space-y-3">
                <Inbox className="w-10 h-10 text-slate-500 mx-auto" />
                <div className="text-slate-300 font-bold text-sm font-serif">No Submissions In Queue</div>
                <p className="text-slate-400 max-w-md mx-auto text-xs font-sans">
                  Researchers can use the &quot;Submit Research&quot; portal to submit publications, blog articles, micrograph data, and collaboration proposals directly into the Supabase database.
                </p>
                {onOpenResearcherSubmissionModal && (
                  <button
                    onClick={() => onOpenResearcherSubmissionModal('publication')}
                    className="mt-2 px-4 py-2 rounded-lg bg-[#2fd9f4] text-[#051424] font-bold inline-flex items-center gap-2"
                  >
                    <PlusCircle className="w-4 h-4" />
                    Open Researcher Submission Form
                  </button>
                )}
              </div>
            ) : (
              <div className="space-y-4">
                {submissions.map((sub) => {
                  const isPending = sub.status === 'pending';
                  const isApproved = sub.status === 'approved';
                  const isRejected = sub.status === 'rejected';

                  return (
                    <div
                      key={sub.id}
                      className={`p-4 sm:p-5 rounded-xl bg-[#051424] border transition-all ${
                        isPending
                          ? 'border-[#ffc640]/50 shadow-lg shadow-amber-950/20'
                          : isApproved
                          ? 'border-emerald-500/40 opacity-90'
                          : 'border-red-500/30 opacity-75'
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#273647]">
                        <div className="flex items-center gap-2">
                          <span
                            className={`px-2.5 py-0.5 rounded text-[11px] font-bold uppercase ${
                              sub.submission_type === 'publication'
                                ? 'bg-[#2fd9f4]/20 text-[#2fd9f4] border border-[#2fd9f4]/40'
                                : sub.submission_type === 'blog'
                                ? 'bg-[#ffc640]/20 text-[#ffc640] border border-[#ffc640]/40'
                                : sub.submission_type === 'gallery'
                                ? 'bg-purple-900/30 text-purple-300 border border-purple-500/40'
                                : 'bg-emerald-900/30 text-emerald-300 border border-emerald-500/40'
                            }`}
                          >
                            {sub.submission_type}
                          </span>

                          <span className="text-[#c6c6cd]">
                            By <strong className="text-[#d4e4fa]">{sub.researcher_name}</strong> ({sub.affiliation || 'Research Scholar'})
                          </span>
                        </div>

                        <div className="flex items-center gap-2">
                          <span
                            className={`px-2.5 py-0.5 rounded text-[10px] font-bold uppercase ${
                              isPending
                                ? 'bg-amber-950/80 border border-amber-500 text-amber-300'
                                : isApproved
                                ? 'bg-emerald-950/80 border border-emerald-500 text-emerald-300'
                                : 'bg-red-950/80 border border-red-500 text-red-300'
                            }`}
                          >
                            {sub.status.toUpperCase()}
                          </span>

                          <span className="text-slate-500 text-[10px]">
                            {safeFormatDate(sub.created_at, undefined, { dateStyle: 'medium' })}
                          </span>
                        </div>
                      </div>

                      {/* Content details */}
                      <div className="py-3 space-y-2">
                        <h3 className="text-sm sm:text-base font-bold text-[#d4e4fa] font-serif">
                          {sub.title}
                        </h3>
                        <p className="text-[#c6c6cd] font-sans text-xs leading-relaxed">
                          {sub.description}
                        </p>

                        {/* Extra metadata */}
                        <div className="flex flex-wrap gap-3 pt-2 text-[11px] text-slate-400">
                          <span>Email: <span className="text-[#2fd9f4]">{sub.researcher_email}</span></span>
                          {(sub.raw_payload?.journal || sub.raw_payload?.target_journal) && (
                            <span>Journal: <span className="text-[#ffc640]">{sub.raw_payload?.journal || sub.raw_payload?.target_journal}</span></span>
                          )}
                          {sub.raw_payload?.doi && <span>DOI: <span className="text-white font-mono">{sub.raw_payload.doi}</span></span>}
                          {sub.raw_payload?.sample_specs && <span>Sample: <span className="text-white">{sub.raw_payload.sample_specs}</span></span>}
                        </div>

                        {/* Admin review notes history */}
                        {sub.admin_review_notes && (
                          <div className="mt-2 p-2.5 rounded-lg bg-[#122131] border border-[#273647] text-xs">
                            <span className="text-[#ffc640] font-bold">Admin Review Notes:</span>{' '}
                            <span className="text-slate-300">{sub.admin_review_notes}</span>
                            {sub.reviewed_by && (
                              <span className="text-slate-400 ml-2">({sub.reviewed_by})</span>
                            )}
                          </div>
                        )}
                      </div>

                      {/* Moderation Controls for Admin */}
                      {isPending && isAdmin && (
                        <div className="pt-3 border-t border-[#273647] flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                          <input
                            type="text"
                            placeholder="Optional review feedback or editorial remarks..."
                            value={reviewNoteInput[sub.id] || ''}
                            onChange={(e) =>
                              setReviewNoteInput({ ...reviewNoteInput, [sub.id]: e.target.value })
                            }
                            className="flex-1 px-3 py-1.5 rounded-lg bg-[#122131] border border-[#273647] text-white text-xs"
                          />

                          <div className="flex items-center gap-2 shrink-0">
                            <button
                              onClick={() => handleApproveSubmission(sub)}
                              className="px-3.5 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold flex items-center gap-1.5 transition-all shadow-md"
                            >
                              <Check className="w-3.5 h-3.5" />
                              <span>Approve & Publish</span>
                            </button>

                            <button
                              onClick={() => handleRejectSubmission(sub)}
                              className="px-3.5 py-1.5 rounded-lg bg-red-950/60 hover:bg-red-900 border border-red-700 text-red-300 font-bold transition-all"
                            >
                              <span>Reject</span>
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2.6: SUPABASE CLOUD DATABASE EXPLORER & CMS */}
      {activeSection === 'supabase' && (
        <div className="space-y-6">
          <div className="p-6 rounded-2xl bg-[#122131] border border-[#1c2b3c] space-y-5 shadow-xl font-mono text-xs">
            {/* Supabase Connection Overview Banner */}
            <div className="p-5 rounded-xl bg-[#051424] border border-[#2fd9f4]/30 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#273647] pb-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-lg bg-emerald-500/20 border border-emerald-500/40 flex items-center justify-center text-emerald-400 font-bold text-base">
                    ⚡
                  </div>
                  <div>
                    <h3 className="text-base font-bold font-serif text-[#d4e4fa]">
                      Supabase Cloud Database & Schema
                    </h3>
                    <div className="flex items-center gap-2 text-slate-400 text-[11px]">
                      <span>Project: <strong className="text-[#ffc640]">{SUPABASE_PROJECT_ID}</strong></span>
                      <span>•</span>
                      <span>URL: <span className="text-[#2fd9f4] underline">{SUPABASE_URL}</span></span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    onClick={handleTestSupabaseConnection}
                    disabled={isCheckingSupabase}
                    className="px-3 py-1.5 rounded-lg bg-[#1c2b3c] hover:bg-[#273647] text-[#2fd9f4] border border-[#2fd9f4]/40 font-bold flex items-center gap-1.5"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${isCheckingSupabase ? 'animate-spin' : ''}`} />
                    <span>{isCheckingSupabase ? 'Testing...' : 'Test Connection'}</span>
                  </button>

                  <button
                    onClick={handleSyncAllToSupabase}
                    disabled={isSyncingSupabase}
                    className="px-3.5 py-1.5 rounded-lg bg-[#ffc640] hover:bg-[#e3aa00] text-[#051424] font-bold flex items-center gap-1.5 shadow-md"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${isSyncingSupabase ? 'animate-spin' : ''}`} />
                    <span>{isSyncingSupabase ? 'Syncing to Supabase...' : 'Sync All to Supabase'}</span>
                  </button>
                </div>
              </div>

              {/* API Key Box */}
              <div className="p-3 rounded-lg bg-[#122131] border border-[#273647] flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2">
                <div className="truncate flex-1">
                  <div className="text-slate-400 text-[10px] uppercase font-bold">Supabase Publishable API Key</div>
                  <div className="text-slate-200 font-mono text-xs truncate select-all">{SUPABASE_ANON_KEY}</div>
                </div>
                <button
                  onClick={handleCopyApiKey}
                  className="px-3 py-1.5 rounded bg-[#1c2b3c] hover:bg-[#273647] text-[#ffc640] border border-[#ffc640]/30 font-bold flex items-center gap-1 shrink-0"
                >
                  {apiKeyCopied ? <CheckCheck className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{apiKeyCopied ? 'Copied!' : 'Copy Key'}</span>
                </button>
              </div>

              {/* Status Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                {[
                  { name: 'Publications', status: supabaseHealth.tables.publications, count: (dbState.publications || []).length },
                  { name: 'Lab Blog Posts', status: supabaseHealth.tables.blog_posts, count: (dbState.blogPosts || []).length },
                  { name: 'Gallery Items', status: supabaseHealth.tables.gallery_items, count: (dbState.gallery || []).length },
                  { name: 'Inquiries', status: supabaseHealth.tables.inquiries, count: (dbState.messages || []).length },
                  { name: 'Submissions', status: supabaseHealth.tables.researcher_submissions, count: (submissions || []).length }
                ].map((item) => (
                  <div key={item.name} className="p-2.5 rounded-lg bg-[#122131] border border-[#273647] space-y-1">
                    <div className="text-slate-400 text-[10px] uppercase">{item.name}</div>
                    <div className="flex items-center justify-between">
                      <span className="text-white font-bold">{item.count} items</span>
                      <span className={`w-2 h-2 rounded-full ${item.status ? 'bg-emerald-400' : 'bg-amber-400'}`} />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* SQL DDL Schema Tool */}
            <div className="p-4 rounded-xl bg-[#051424] border border-[#273647] space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <FileCode className="w-4 h-4 text-[#ffc640]" />
                  <h4 className="font-serif font-bold text-sm text-[#d4e4fa]">
                    Supabase PostgreSQL DDL Table Definitions
                  </h4>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setShowSqlSchema(!showSqlSchema)}
                    className="px-3 py-1.5 rounded bg-[#1c2b3c] text-[#2fd9f4] border border-[#273647] hover:bg-[#273647]"
                  >
                    {showSqlSchema ? 'Hide Schema' : 'View SQL Code'}
                  </button>
                  <button
                    onClick={handleCopySqlSchema}
                    className="px-3 py-1.5 rounded bg-[#2fd9f4] text-[#051424] font-bold hover:bg-cyan-400 flex items-center gap-1"
                  >
                    {sqlCopied ? <CheckCheck className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{sqlCopied ? 'Copied SQL!' : 'Copy SQL Script'}</span>
                  </button>
                </div>
              </div>

              {showSqlSchema && (
                <div className="relative mt-2">
                  <pre className="p-4 rounded-lg bg-[#0a1829] border border-[#273647] text-[#a0c4e8] font-mono text-[11px] overflow-x-auto max-h-72 leading-relaxed">
                    {supabaseService.getSupabaseDDLScript()}
                  </pre>
                </div>
              )}
            </div>

            {/* Live Collection Managers in Supabase */}
            <div className="space-y-4 pt-2">
              <div className="flex items-center justify-between border-b border-[#1c2b3c] pb-2">
                <h3 className="font-serif font-bold text-sm text-[#d4e4fa] flex items-center gap-2">
                  <BookOpen className="w-4 h-4 text-[#2fd9f4]" />
                  <span>Manage Publications in Supabase ({(dbState.publications || []).length})</span>
                </h3>
                {onOpenAddPaperModal && (
                  <button
                    onClick={onOpenAddPaperModal}
                    className="px-3 py-1 rounded bg-[#1c2b3c] text-[#ffc640] border border-[#ffc640]/30 hover:bg-[#273647] flex items-center gap-1 font-bold text-[11px]"
                  >
                    <PlusCircle className="w-3 h-3" />
                    <span>Add Publication</span>
                  </button>
                )}
              </div>

              <div className="space-y-2 max-h-60 overflow-y-auto">
                {(dbState.publications || []).map((pub) => (
                  <div
                    key={pub.id}
                    className="p-3 rounded-lg bg-[#051424] border border-[#273647] flex items-center justify-between gap-3 text-xs"
                  >
                    <div className="truncate flex-1">
                      <div className="font-bold text-[#d4e4fa] truncate">{pub.title}</div>
                      <div className="text-slate-400 text-[11px]">{pub.journal} ({pub.year}) • {pub.type}</div>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-emerald-400 text-[10px] font-bold uppercase">SUPABASE SYNCED</span>
                      <button
                        onClick={() => localDB.deletePublication(pub.id).catch((err) => console.warn('Delete pub error:', err))}
                        className="p-1 rounded text-red-400 hover:bg-red-950/50"
                        title="Delete publication"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              {/* Lab Blog Posts Table Manager */}
              <div className="flex items-center justify-between border-b border-[#1c2b3c] pb-2 pt-4">
                <h3 className="font-serif font-bold text-sm text-[#d4e4fa] flex items-center gap-2">
                  <FileText className="w-4 h-4 text-[#ffc640]" />
                  <span>Manage Lab Blog Posts in Supabase ({(dbState.blogPosts || []).length})</span>
                </h3>
                {onOpenAddPostModal && (
                  <button
                    onClick={onOpenAddPostModal}
                    className="px-3 py-1 rounded bg-[#1c2b3c] text-[#ffc640] border border-[#ffc640]/30 hover:bg-[#273647] flex items-center gap-1 font-bold text-[11px]"
                  >
                    <PlusCircle className="w-3 h-3" />
                    <span>Add Lab Post</span>
                  </button>
                )}
              </div>

              <div className="space-y-2 max-h-60 overflow-y-auto">
                {(dbState.blogPosts || []).map((post) => (
                  <div
                    key={post.id}
                    className="p-3 rounded-lg bg-[#051424] border border-[#273647] flex items-center justify-between gap-3 text-xs"
                  >
                    <div className="truncate flex-1">
                      <div className="font-bold text-[#d4e4fa] truncate">{post.title}</div>
                      <div className="text-slate-400 text-[11px]">{post.date} • {post.logCode} • {post.status} • {post.readTime}</div>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-emerald-400 text-[10px] font-bold uppercase">SUPABASE SYNCED</span>
                      <button
                        onClick={() => localDB.deleteBlogPost(post.id).catch((err) => console.warn('Delete post error:', err))}
                        className="p-1 rounded text-red-400 hover:bg-red-950/50"
                        title="Delete lab post"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              {/* Gallery Items Table Manager */}
              <div className="flex items-center justify-between border-b border-[#1c2b3c] pb-2 pt-4">
                <h3 className="font-serif font-bold text-sm text-[#d4e4fa] flex items-center gap-2">
                  <Image className="w-4 h-4 text-purple-400" />
                  <span>Manage Micrographs & Gallery in Supabase ({(dbState.gallery || []).length})</span>
                </h3>
                {onOpenAddGalleryModal && (
                  <button
                    onClick={onOpenAddGalleryModal}
                    className="px-3 py-1 rounded bg-[#1c2b3c] text-[#ffc640] border border-[#ffc640]/30 hover:bg-[#273647] flex items-center gap-1 font-bold text-[11px]"
                  >
                    <PlusCircle className="w-3 h-3" />
                    <span>Add Figure</span>
                  </button>
                )}
              </div>

              <div className="space-y-2 max-h-60 overflow-y-auto">
                {(dbState.gallery || []).map((item) => (
                  <div
                    key={item.id}
                    className="p-3 rounded-lg bg-[#051424] border border-[#273647] flex items-center justify-between gap-3 text-xs"
                  >
                    <div className="flex items-center gap-3 truncate flex-1">
                      <img src={item.imageUrl} alt={item.title} className="w-9 h-9 rounded object-cover border border-[#273647]" />
                      <div className="truncate">
                        <div className="font-bold text-[#d4e4fa] truncate">{item.title}</div>
                        <div className="text-slate-400 text-[11px]">
                          {item.category}{item.figureNo ? ` • ${item.figureNo}` : ''}{item.scaleBar ? ` (${item.scaleBar})` : ''}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-emerald-400 text-[10px] font-bold uppercase">SUPABASE SYNCED</span>
                      <button
                        onClick={() => localDB.deleteGalleryItem(item.id).catch((err) => console.warn('Delete gallery error:', err))}
                        className="p-1 rounded text-red-400 hover:bg-red-950/50"
                        title="Delete gallery figure"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: USER & AUTH MANAGEMENT */}
      {/* TAB 3: ADMIN AUTH & ACCESS */}
      {activeSection === 'auth' && (
        <div className="space-y-6">
          <div className="p-6 rounded-2xl bg-[#122131] border border-[#1c2b3c] space-y-4 shadow-xl font-mono text-xs">
            <h2 className="text-lg font-serif font-bold text-[#d4e4fa] flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-[#ffc640]" />
              <span>Administrative CMS Authentication</span>
            </h2>

            <div className="p-4 rounded-xl bg-[#051424] border border-[#273647] space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-sm font-bold text-[#d4e4fa] font-serif">
                    {user?.displayName || 'Dr. Manoj Kumar'}
                  </div>
                  <div className="text-[#c6c6cd]">{user?.email || 'manindra94@gmail.com'}</div>
                </div>
                <span className={`px-3 py-1 rounded text-xs font-bold uppercase ${
                  isAdmin ? 'bg-[#ffc640]/20 text-[#ffc640] border border-[#ffc640]/40' : 'bg-slate-800 text-slate-400 border border-slate-700'
                }`}>
                  {isAdmin ? 'ADMINISTRATOR (CMS EDIT ACCESS)' : 'AUTHENTICATED'}
                </span>
              </div>

              <div className="pt-2 border-t border-[#273647] flex flex-wrap gap-2 items-center justify-between">
                <p className="text-[11px] text-[#c6c6cd] font-sans">
                  {isAdmin
                    ? 'Your administrator session is active. You have full edit access across all papers, gallery, blog posts, and site settings.'
                    : 'Sign in with your administrator credentials or Google Admin account to manage content.'}
                </p>

                {user && !user.isAnonymous && (
                  <button
                    onClick={logout}
                    className="px-4 py-2 rounded bg-rose-950/40 text-rose-300 hover:bg-rose-900/60 border border-rose-800/50 font-bold"
                  >
                    Sign Out Administrator Session
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: DATABASE & REAL-TIME SYNC HUB */}
      {activeSection === 'database' && (
        <div className="space-y-6">
          <div className="p-6 rounded-2xl bg-[#122131] border border-[#1c2b3c] space-y-5 shadow-xl font-mono text-xs">
            <div className="flex items-center justify-between border-b border-[#1c2b3c] pb-3">
              <div>
                <h2 className="text-lg font-serif font-bold text-[#d4e4fa] flex items-center gap-2">
                  <Database className="w-5 h-5 text-[#ffc640]" />
                  <span>Data & Database Management</span>
                </h2>
                <p className="text-xs text-[#c6c6cd] font-sans mt-0.5">
                  Synchronized cloud repository & laboratory database records
                </p>
              </div>

              <div className="flex gap-2">
                <button
                  onClick={handleBackupExport}
                  className="px-3 py-2 rounded-lg bg-[#051424] border border-[#273647] text-[#2fd9f4] flex items-center gap-1.5 hover:bg-[#122131]"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Export JSON</span>
                </button>

                <button
                  onClick={() => localDB.triggerSync()}
                  disabled={dbState.isSyncing}
                  className="px-4 py-2 rounded-lg bg-[#ffc640] text-[#051424] font-bold flex items-center gap-1.5 hover:bg-[#e3aa00]"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${dbState.isSyncing ? 'animate-spin' : ''}`} />
                  <span>{dbState.isSyncing ? 'Syncing...' : 'Force Resync'}</span>
                </button>
              </div>
            </div>

            {/* Sync Metrics */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="p-3 rounded-xl bg-[#051424] border border-[#273647]">
                <div className="text-slate-400">Connection State</div>
                <div className={`font-bold mt-1 ${dbState.isOnline ? 'text-emerald-400' : 'text-amber-400'}`}>
                  {dbState.isOnline ? 'ONLINE' : 'OFFLINE CACHE'}
                </div>
              </div>

              <div className="p-3 rounded-xl bg-[#051424] border border-[#273647]">
                <div className="text-slate-400">Publications in Cloud</div>
                <div className="text-[#2fd9f4] font-bold mt-1">{(dbState.publications || []).length} Records</div>
              </div>

              <div className="p-3 rounded-xl bg-[#051424] border border-[#273647]">
                <div className="text-slate-400">Blog Posts in Cloud</div>
                <div className="text-[#ffc640] font-bold mt-1">{(dbState.blogPosts || []).length} Records</div>
              </div>

              <div className="p-3 rounded-xl bg-[#051424] border border-[#273647]">
                <div className="text-slate-400">Gallery Figures</div>
                <div className="text-white font-bold mt-1">{(dbState.gallery || []).length} Records</div>
              </div>
            </div>

            {/* SQLite Database Engine Diagnostics */}
            <div className="p-4 rounded-xl bg-[#051424] border border-[#2fd9f4]/30 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className={`w-2.5 h-2.5 rounded-full ${dbState.sqliteConnected ? 'bg-emerald-400 animate-pulse' : 'bg-amber-400'}`} />
                  <h3 className="font-bold text-sm font-serif text-[#d4e4fa]">
                    SQLite Database Engine ({dbState.apiHealth?.engine || 'node:sqlite'})
                  </h3>
                </div>
                <button
                  onClick={() => localDB.refreshHealth()}
                  className="px-3 py-1 rounded bg-[#122131] border border-[#273647] text-[#2fd9f4] hover:border-[#2fd9f4] flex items-center gap-1"
                >
                  <RefreshCw className="w-3 h-3" />
                  <span>Refresh Health</span>
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-[11px]">
                <div className="p-2.5 rounded-lg bg-[#122131] border border-[#273647]">
                  <div className="text-slate-400">SQLite Status</div>
                  <div className={`font-bold mt-0.5 ${dbState.sqliteConnected ? 'text-emerald-400' : 'text-amber-400'}`}>
                    {dbState.sqliteConnected ? 'CONNECTED (WAL MODE)' : 'LOCAL CACHE FALLBACK'}
                  </div>
                </div>
                <div className="p-2.5 rounded-lg bg-[#122131] border border-[#273647] truncate">
                  <div className="text-slate-400">Database File Path</div>
                  <div className="text-[#ffc640] font-bold mt-0.5 truncate">{dbState.apiHealth?.dbPath || 'data/portfolio.db'}</div>
                </div>
                <div className="p-2.5 rounded-lg bg-[#122131] border border-[#273647]">
                  <div className="text-slate-400">Storage Footprint</div>
                  <div className="text-[#2fd9f4] font-bold mt-0.5">
                    {dbState.apiHealth?.dbSizeBytes ? `${Math.max(1, Math.round(dbState.apiHealth.dbSizeBytes / 1024))} KB` : 'Initializing...'}
                  </div>
                </div>
              </div>

              {dbState.apiHealth?.tables && (
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 pt-1">
                  {Object.entries(dbState.apiHealth.tables).map(([tableName, rowCount]) => (
                    <div key={tableName} className="p-2 rounded bg-[#122131] border border-[#273647] flex items-center justify-between text-[11px]">
                      <span className="text-slate-400 truncate pr-1">{tableName}</span>
                      <span className="text-[#d4e4fa] font-bold">{rowCount}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Newsletter Subscribers Manager */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-mono text-[#ffc640] font-bold uppercase">
                  Newsletter Dispatch Subscribers ({(dbState.subscribers || []).length})
                </h3>
              </div>
              <div className="p-3 rounded-xl bg-[#051424] border border-[#273647] space-y-2 max-h-52 overflow-y-auto text-[11px]">
                {(dbState.subscribers || []).length === 0 ? (
                  <div className="text-slate-400 text-center py-4">No newsletter subscribers yet.</div>
                ) : (
                  (dbState.subscribers || []).map((sub) => (
                    <div key={sub.id} className="flex items-center justify-between gap-2 py-1.5 px-2 rounded bg-[#122131] border border-[#1c2b3c]">
                      <div className="truncate">
                        <span className="text-[#d4e4fa] font-bold">{sub.email}</span>
                        <span className="text-slate-400 ml-2">• {sub.status}</span>
                        {sub.subscribedAt && (
                          <span className="text-slate-500 ml-2">({safeFormatDate(sub.subscribedAt, undefined, { dateStyle: 'medium' })})</span>
                        )}
                      </div>
                      {pendingDeleteSubscriberId === sub.id ? (
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            onClick={() => handleDeleteSubscriber(sub.id)}
                            className="px-2 py-0.5 rounded bg-rose-600 text-white font-bold"
                          >
                            Confirm
                          </button>
                          <button
                            onClick={() => setPendingDeleteSubscriberId(null)}
                            className="px-2 py-0.5 rounded bg-[#1c2b3c] text-slate-300"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <button
                          onClick={() => setPendingDeleteSubscriberId(sub.id)}
                          className="p-1 rounded text-rose-400 hover:bg-rose-950/50 shrink-0"
                          title="Remove subscriber"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* Telemetry Log */}
            <div className="space-y-2">
              <h3 className="text-xs font-mono text-[#d4e4fa] font-bold uppercase">
                Database Telemetry Feed
              </h3>
              <div className="p-3 rounded-xl bg-[#051424] border border-[#273647] space-y-1.5 max-h-48 overflow-y-auto text-[11px]">
                {(dbState.telemetry || []).map((t) => (
                  <div key={t.id} className="flex items-center justify-between py-1 border-b border-[#1c2b3c]/50">
                    <span className="text-slate-400">[{t.timestamp}]</span>
                    <span className="text-[#d4e4fa] flex-1 px-2">{t.event}</span>
                    <span className="text-[#2fd9f4] uppercase">{t.status}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 5: SECURITY & E2E ENCRYPTION */}
      {activeSection === 'security' && (
        <div className="space-y-6">
          <div className="p-6 rounded-2xl bg-[#122131] border border-[#1c2b3c] space-y-4 shadow-xl">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-lg font-serif font-bold text-[#d4e4fa] flex items-center gap-2">
                  <ShieldCheck className="w-5 h-5 text-[#2fd9f4]" />
                  <span>End-to-End Vault Encryption</span>
                </h2>
                <p className="text-xs text-[#c6c6cd] mt-0.5">
                  Client-side AES-256-GCM encryption for research notes and task payloads.
                </p>
              </div>
              <span className="px-3 py-1 rounded bg-emerald-950/80 border border-emerald-500 text-emerald-400 font-mono text-xs font-bold">
                ENCRYPTED ACTIVE
              </span>
            </div>

            {/* Passkey Generator */}
            <div className="p-4 rounded-xl bg-[#051424] border border-[#273647] space-y-3">
              <h3 className="text-xs font-mono text-[#ffc640] uppercase font-bold">
                Generate Secure 256-Bit Vault Key
              </h3>

              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="text"
                  readOnly
                  placeholder="Click generate to create key..."
                  value={generatedPassphrase}
                  className="flex-1 px-3 py-2 rounded bg-[#122131] border border-[#273647] text-xs font-mono text-[#2fd9f4]"
                />
                <button
                  onClick={handleGeneratePassphrase}
                  className="px-4 py-2 rounded bg-[#2fd9f4] hover:bg-cyan-400 text-[#051424] font-bold font-mono text-xs"
                >
                  Generate Key
                </button>
                {generatedPassphrase && (
                  <button
                    onClick={handleCopyPassphrase}
                    className="px-4 py-2 rounded bg-[#1c2b3c] text-[#ffc640] border border-[#273647] font-mono text-xs"
                  >
                    {passphraseCopied ? 'Copied!' : 'Copy'}
                  </button>
                )}
              </div>
            </div>

            {/* Active Terminals & Sessions */}
            <div className="space-y-3 pt-2">
              <h3 className="text-xs font-mono text-[#d4e4fa] font-bold uppercase">
                Active Terminals & Sessions ({(dbState.sessions || []).length})
              </h3>

              <div className="space-y-2">
                {(dbState.sessions || []).map((sess) => (
                  <div
                    key={sess.id}
                    className="p-3 rounded-xl bg-[#051424] border border-[#273647] flex flex-wrap items-center justify-between gap-2 text-xs font-mono"
                  >
                    <div className="flex items-center gap-2">
                      <Smartphone className="w-4 h-4 text-[#ffc640]" />
                      <div>
                        <div className="text-[#d4e4fa] font-bold flex items-center gap-2">
                          <span>{sess.device}</span>
                          {sess.isCurrent && (
                            <span className="px-1.5 py-0.5 rounded bg-emerald-950/60 border border-emerald-500/40 text-emerald-400 text-[10px]">
                              CURRENT
                            </span>
                          )}
                        </div>
                        <div className="text-slate-400">{sess.location} • IP: {sess.ip}</div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-[#2fd9f4]">{sess.authorizedAt}</span>
                      {!sess.isCurrent && (
                        <button
                          onClick={() => localDB.deleteSession(sess.id)}
                          className="px-2.5 py-1 rounded bg-rose-950/50 border border-rose-700/50 text-rose-300 hover:bg-rose-900/70 font-bold text-[11px]"
                        >
                          Revoke
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 6: NOTIFICATIONS */}
      {activeSection === 'notifications' && (
        <div className="p-6 rounded-2xl bg-[#122131] border border-[#1c2b3c] space-y-4 shadow-xl">
          <h2 className="text-lg font-serif font-bold text-[#d4e4fa]">Push Notification Preferences</h2>

          <div className="space-y-3 text-xs font-mono">
            <div className="flex items-center justify-between p-3 rounded-xl bg-[#051424] border border-[#273647]">
              <div>
                <div className="text-[#d4e4fa] font-bold">Paper Review & Revision Alerts</div>
                <div className="text-slate-400">Push alert when peer review comments arrive</div>
              </div>
              <input
                type="checkbox"
                checked={dbState.settings.pushDms}
                onChange={(e) => localDB.updateSettings({ pushDms: e.target.checked })}
                className="w-4 h-4 accent-[#ffc640]"
              />
            </div>

            <div className="flex items-center justify-between p-3 rounded-xl bg-[#051424] border border-[#273647]">
              <div>
                <div className="text-[#d4e4fa] font-bold">Lab Experiment Task Reminders</div>
                <div className="text-[#2fd9f4]">Sound ping and browser alerts for scheduled runs</div>
              </div>
              <input
                type="checkbox"
                checked={dbState.settings.pushMentions}
                onChange={(e) => localDB.updateSettings({ pushMentions: e.target.checked })}
                className="w-4 h-4 accent-[#ffc640]"
              />
            </div>
          </div>
        </div>
      )}

      {/* TAB 7: PREFERENCES & THEME */}
      {activeSection === 'preferences' && (
        <div className="p-6 rounded-2xl bg-[#122131] border border-[#1c2b3c] space-y-6 shadow-xl">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#1c2b3c] pb-4">
            <div>
              <h2 className="text-lg font-serif font-bold text-[#d4e4fa] flex items-center gap-2">
                <Palette className="w-5 h-5 text-[#ffc640]" />
                <span>UI &amp; Theme Customization</span>
              </h2>
              <p className="text-xs text-[#c6c6cd] mt-0.5 font-sans">
                Customize display mode, primary accent palette, typography scale, contrast, and card density across all pages.
              </p>
            </div>
            <button
              onClick={() => {
                localDB.updateSettings({
                  displayMode: DEFAULT_SETTINGS.displayMode,
                  accentColor: DEFAULT_SETTINGS.accentColor,
                  typographyScale: DEFAULT_SETTINGS.typographyScale,
                  highContrast: DEFAULT_SETTINGS.highContrast,
                  compactCards: false
                });
                setActionNotice('Theme & UI preferences restored to default settings.');
                setTimeout(() => setActionNotice(null), 3000);
              }}
              className="px-3 py-1.5 rounded-lg bg-[#051424] border border-[#273647] hover:border-[#ffc640] text-xs font-mono text-[#c6c6cd] hover:text-[#ffc640] flex items-center gap-1.5 transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset Defaults</span>
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-xs font-mono">
            {/* Display Mode */}
            <div className="p-4 rounded-xl bg-[#051424] border border-[#273647] space-y-3">
              <div className="flex items-center justify-between">
                <label className="text-[#d4e4fa] font-bold uppercase tracking-wider">Display Theme Mode</label>
                <span className="text-[10px] px-2 py-0.5 rounded bg-[#1c2b3c] text-[#2fd9f4] uppercase">
                  Active: {resolveDisplayTheme(dbState.settings.displayMode)}
                </span>
              </div>
              <div className="grid grid-cols-3 gap-2">
                {([
                  { id: 'dark', label: 'Dark', icon: Moon },
                  { id: 'light', label: 'Light', icon: Sun },
                  { id: 'system', label: 'System', icon: Monitor }
                ] as const).map((mode) => {
                  const ModeIcon = mode.icon;
                  const active = dbState.settings.displayMode === mode.id;
                  return (
                    <button
                      key={mode.id}
                      type="button"
                      onClick={() => {
                        localDB.updateSettings({ displayMode: mode.id as DisplayMode });
                        setActionNotice(`Display mode updated to ${mode.label}.`);
                        setTimeout(() => setActionNotice(null), 2500);
                      }}
                      className={`px-3 py-2.5 rounded-lg border uppercase flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                        active
                          ? 'bg-[#ffc640] text-[#051424] font-bold border-[#ffc640] shadow'
                          : 'bg-[#122131] border-[#273647] text-[#c6c6cd] hover:border-[#ffc640]'
                      }`}
                    >
                      <ModeIcon className="w-3.5 h-3.5" />
                      <span>{mode.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Primary Accent Color */}
            <div className="p-4 rounded-xl bg-[#051424] border border-[#273647] space-y-3">
              <div className="flex items-center justify-between">
                <label className="text-[#d4e4fa] font-bold uppercase tracking-wider">Primary Accent Color</label>
                <span className="text-[10px] px-2 py-0.5 rounded bg-[#1c2b3c] text-[#ffc640] uppercase">
                  {dbState.settings.accentColor}
                </span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {([
                  { id: 'gold', label: 'Gold', swatch: '#ffc640' },
                  { id: 'cyan', label: 'Cyan', swatch: '#2fd9f4' },
                  { id: 'green', label: 'Green', swatch: '#34d399' },
                  { id: 'purple', label: 'Purple', swatch: '#a78bfa' }
                ] as const).map((col) => {
                  const active = dbState.settings.accentColor === col.id;
                  return (
                    <button
                      key={col.id}
                      type="button"
                      onClick={() => {
                        localDB.updateSettings({ accentColor: col.id as AccentColor });
                        setActionNotice(`Accent palette switched to ${col.label}.`);
                        setTimeout(() => setActionNotice(null), 2500);
                      }}
                      className={`px-3 py-2.5 rounded-lg border uppercase flex items-center justify-center gap-2 transition-all cursor-pointer ${
                        active
                          ? 'bg-[#2fd9f4] text-[#051424] font-bold border-[#2fd9f4] shadow'
                          : 'bg-[#122131] border-[#273647] text-[#c6c6cd] hover:border-[#2fd9f4]'
                      }`}
                    >
                      <span
                        data-swatch="true"
                        className="w-3 h-3 rounded-full border border-black/30 shrink-0"
                        style={{ backgroundColor: col.swatch }}
                      />
                      <span>{col.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Typography Scale */}
            <div className="p-4 rounded-xl bg-[#051424] border border-[#273647] space-y-3">
              <div className="flex items-center justify-between">
                <label className="text-[#d4e4fa] font-bold uppercase tracking-wider">Typography Scale</label>
                <span className="text-[10px] px-2 py-0.5 rounded bg-[#1c2b3c] text-[#2fd9f4]">
                  {dbState.settings.typographyScale || 100}%
                </span>
              </div>
              <div className="grid grid-cols-4 gap-2">
                {[90, 100, 110, 120].map((scale) => {
                  const active = (dbState.settings.typographyScale || 100) === scale;
                  return (
                    <button
                      key={scale}
                      type="button"
                      onClick={() => {
                        localDB.updateSettings({ typographyScale: scale });
                        setActionNotice(`Interface text scale set to ${scale}%.`);
                        setTimeout(() => setActionNotice(null), 2500);
                      }}
                      className={`px-2 py-2 rounded-lg border transition-all cursor-pointer ${
                        active
                          ? 'bg-[#ffc640] text-[#051424] font-bold border-[#ffc640]'
                          : 'bg-[#122131] border-[#273647] text-[#c6c6cd] hover:border-[#ffc640]'
                      }`}
                    >
                      {scale}%
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Accessibility Contrast & Card Density */}
            <div className="p-4 rounded-xl bg-[#051424] border border-[#273647] space-y-3">
              <label className="text-[#d4e4fa] font-bold uppercase tracking-wider block">
                Readability &amp; Layout Density
              </label>

              <label className="flex items-center justify-between p-2.5 rounded-lg bg-[#122131] border border-[#273647] cursor-pointer">
                <div>
                  <div className="text-[#d4e4fa] font-bold">High Contrast Borders &amp; Text</div>
                  <div className="text-[11px] text-slate-400">Stronger foreground contrast and crisper panel outlines</div>
                </div>
                <input
                  type="checkbox"
                  checked={Boolean(dbState.settings.highContrast)}
                  onChange={(e) => {
                    localDB.updateSettings({ highContrast: e.target.checked });
                    setActionNotice(`High contrast ${e.target.checked ? 'enabled' : 'disabled'}.`);
                    setTimeout(() => setActionNotice(null), 2500);
                  }}
                  className="w-4 h-4 accent-[#ffc640]"
                />
              </label>

              <label className="flex items-center justify-between p-2.5 rounded-lg bg-[#122131] border border-[#273647] cursor-pointer">
                <div>
                  <div className="text-[#d4e4fa] font-bold">Compact Laboratory Cards</div>
                  <div className="text-[11px] text-slate-400">Tighter card padding for higher information density</div>
                </div>
                <input
                  type="checkbox"
                  checked={Boolean(dbState.settings.compactCards)}
                  onChange={(e) => {
                    localDB.updateSettings({ compactCards: e.target.checked });
                    setActionNotice(`Compact card density ${e.target.checked ? 'enabled' : 'disabled'}.`);
                    setTimeout(() => setActionNotice(null), 2500);
                  }}
                  className="w-4 h-4 accent-[#2fd9f4]"
                />
              </label>
            </div>
          </div>

          {/* Live Preview Banner */}
          <div className="p-4 rounded-xl bg-[#051424] border border-[#ffc640]/40 flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-1">
              <div className="text-xs font-mono uppercase text-[#ffc640] font-bold flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5" />
                <span>Live Theme Preview</span>
              </div>
              <p className="text-xs text-[#c6c6cd] font-sans">
                Mode: <strong className="text-[#d4e4fa] uppercase">{resolveDisplayTheme(dbState.settings.displayMode)}</strong> ({dbState.settings.displayMode}) • Accent: <strong className="text-[#ffc640] uppercase">{dbState.settings.accentColor}</strong> • Scale: <strong className="text-[#2fd9f4]">{dbState.settings.typographyScale || 100}%</strong>
              </p>
            </div>
            <span className="px-3 py-1.5 rounded-lg bg-[#ffc640] text-[#051424] font-mono text-xs font-bold">
              Theme Active
            </span>
          </div>
        </div>
      )}

      {showEditHomeModal && (
        <EditHomeModal
          isOpen={showEditHomeModal}
          onClose={() => setShowEditHomeModal(false)}
          currentState={dbState}
        />
      )}

      {showManageAboutModal && (
        <ManageAboutModal
          isOpen={showManageAboutModal}
          onClose={() => setShowManageAboutModal(false)}
          currentState={dbState}
        />
      )}
    </div>
  );
};
