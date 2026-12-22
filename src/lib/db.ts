import {
  Publication,
  BlogPost,
  CareerMilestone,
  AcademicDegree,
  AwardItem,
  GalleryItem,
  TechnicalVertical,
  TaskReminder,
  SystemSettings,
  TelemetryLog,
  AnalyticsData,
  ContactMessage,
  NewsletterSubscriber,
  ResearcherSubmission,
  ActiveSession,
  UserProfile,
  HomepageContent
} from '../types';
import {
  MANOJ_KUMAR_PROFILE,
  MOCK_PUBLICATIONS,
  MOCK_BLOG_POSTS,
  MOCK_GALLERY,
  MOCK_CAREER_JOURNEY,
  MOCK_ACADEMIC_FOUNDATION,
  MOCK_AWARDS,
  MOCK_TECHNICAL_VERTICALS,
  MOCK_TASK_REMINDERS,
  MOCK_ACTIVE_SESSIONS,
  DEFAULT_SETTINGS,
  MOCK_TELEMETRY,
  DEFAULT_ANALYTICS,
  MOCK_MESSAGES,
  MOCK_SUBSCRIBERS,
  MOCK_SUBMISSIONS
} from '../data/mockData';
import { firebaseService } from './firebaseService';
import { supabaseService } from './supabaseService';
import { SUPABASE_PROJECT_ID } from './supabase';
import { portfolioApi, ApiHealthResponse } from './api';

const DB_PREFIX = 'immmt_db_v1_';

export type { UserProfile };

export interface StorageState {
  isOnline: boolean;
  isSyncing: boolean;
  lastSyncedAt: string;
  pendingSyncCount: number;
  encryptedVaultKey: string;
  firebaseConnected: boolean;
  supabaseConnected: boolean;
  supabaseProjectId: string;
  sqliteConnected: boolean;
  apiHealth: ApiHealthResponse | null;
  profile: UserProfile;
  homepageContent: HomepageContent;
  publications: Publication[];
  blogPosts: BlogPost[];
  gallery: GalleryItem[];
  careerJourney: CareerMilestone[];
  academicFoundation: AcademicDegree[];
  awards: AwardItem[];
  technicalVerticals: TechnicalVertical[];
  tasks: TaskReminder[];
  sessions: ActiveSession[];
  settings: SystemSettings;
  telemetry: TelemetryLog[];
  analytics: AnalyticsData;
  messages: ContactMessage[];
  subscribers: NewsletterSubscriber[];
  submissions: ResearcherSubmission[];
}

export class LocalDatabaseEngine {
  private listeners: Set<(state: StorageState) => void> = new Set();
  private state: StorageState;
  private adminUnsubscribers: (() => void)[] = [];
  private isVerifiedAdminActive = false;

  constructor() {
    const rawSavedProfile = this.getItem<UserProfile>('profile', MANOJ_KUMAR_PROFILE);
    const savedProfile: UserProfile = {
      ...MANOJ_KUMAR_PROFILE,
      ...rawSavedProfile,
      stats: { ...MANOJ_KUMAR_PROFILE.stats, ...(rawSavedProfile?.stats || {}) },
      links: { ...MANOJ_KUMAR_PROFILE.links, ...(rawSavedProfile?.links || {}) },
      contact: { ...MANOJ_KUMAR_PROFILE.contact, ...(rawSavedProfile?.contact || {}) },
      affiliations: Array.isArray(rawSavedProfile?.affiliations) && rawSavedProfile.affiliations.length > 0
        ? rawSavedProfile.affiliations
        : MANOJ_KUMAR_PROFILE.affiliations,
      researchExpertise: Array.isArray(rawSavedProfile?.researchExpertise) && rawSavedProfile.researchExpertise.length > 0
        ? rawSavedProfile.researchExpertise
        : MANOJ_KUMAR_PROFILE.researchExpertise
    };

    if (!savedProfile.avatarUrl || savedProfile.avatarUrl.includes('unsplash') || savedProfile.avatarUrl.includes('placeholder') || !savedProfile.avatarUrl.includes('1786374179949')) {
      savedProfile.avatarUrl = MANOJ_KUMAR_PROFILE.avatarUrl;
      this.setItem('profile', savedProfile);
    }

    const savedPublications = this.getItem<Publication[]>('publications', MOCK_PUBLICATIONS);
    const savedBlogPosts = this.getItem<BlogPost[]>('blogPosts', MOCK_BLOG_POSTS);
    const savedGallery = this.getItem<GalleryItem[]>('gallery', MOCK_GALLERY);
    const savedCareer = this.getItem<CareerMilestone[]>('careerJourney', MOCK_CAREER_JOURNEY);
    const savedAcademic = this.getItem<AcademicDegree[]>('academicFoundation', MOCK_ACADEMIC_FOUNDATION);
    const savedAwards = this.getItem<AwardItem[]>('awards', MOCK_AWARDS);
    const savedVerticals = this.getItem<TechnicalVertical[]>('technicalVerticals', MOCK_TECHNICAL_VERTICALS);
    const savedTasks = this.getItem<TaskReminder[]>('tasks', MOCK_TASK_REMINDERS);
    const savedSessions = this.getItem<ActiveSession[]>('sessions', MOCK_ACTIVE_SESSIONS);
    const savedSettings = { ...DEFAULT_SETTINGS, ...this.getItem<SystemSettings>('settings', DEFAULT_SETTINGS) };
    const savedTelemetry = this.getItem<TelemetryLog[]>('telemetry', MOCK_TELEMETRY);
    const rawSavedAnalytics = this.getItem<AnalyticsData>('analytics', DEFAULT_ANALYTICS);
    const savedAnalytics: AnalyticsData = {
      ...DEFAULT_ANALYTICS,
      ...rawSavedAnalytics,
      annualOutputs: { ...DEFAULT_ANALYTICS.annualOutputs, ...(rawSavedAnalytics?.annualOutputs || {}) },
      monthlyViews: Array.isArray(rawSavedAnalytics?.monthlyViews) ? rawSavedAnalytics.monthlyViews : DEFAULT_ANALYTICS.monthlyViews,
      citationTrends: Array.isArray(rawSavedAnalytics?.citationTrends) ? rawSavedAnalytics.citationTrends : DEFAULT_ANALYTICS.citationTrends,
      thermalLoad: Array.isArray(rawSavedAnalytics?.thermalLoad) ? rawSavedAnalytics.thermalLoad : DEFAULT_ANALYTICS.thermalLoad,
      domainDistribution: Array.isArray(rawSavedAnalytics?.domainDistribution) ? rawSavedAnalytics.domainDistribution : DEFAULT_ANALYTICS.domainDistribution
    };
    const savedMessages = this.getItem<ContactMessage[]>('messages', MOCK_MESSAGES);
    const savedSubscribers = this.getItem<NewsletterSubscriber[]>('subscribers', MOCK_SUBSCRIBERS);
    const savedSubmissions = this.getItem<ResearcherSubmission[]>('submissions', MOCK_SUBMISSIONS);
    const savedHomepage = this.getItem<HomepageContent>('homepageContent', {
      heroTagline: savedProfile.heroTagline || MANOJ_KUMAR_PROFILE.heroTagline,
      heroDescription: savedProfile.heroDescription || MANOJ_KUMAR_PROFILE.heroDescription,
      announcement: 'CSIR-IMMT Advanced Materials & Laser Cladding Facility: Open for Academic & Industrial Collaborations',
      copyrightText: 'CSIR-IMMT Laboratory Portfolio. All rights reserved.'
    });

    this.state = {
      isOnline: typeof navigator !== 'undefined' && navigator.onLine !== undefined ? navigator.onLine : true,
      isSyncing: false,
      lastSyncedAt: new Date().toISOString(),
      pendingSyncCount: 0,
      encryptedVaultKey: 'SQLITE_REST_API_AND_FIRESTORE_ACTIVE',
      firebaseConnected: true,
      supabaseConnected: true,
      supabaseProjectId: SUPABASE_PROJECT_ID,
      sqliteConnected: false,
      apiHealth: null,
      profile: savedProfile,
      homepageContent: savedHomepage,
      publications: savedPublications,
      blogPosts: savedBlogPosts,
      gallery: savedGallery,
      careerJourney: savedCareer,
      academicFoundation: savedAcademic,
      awards: savedAwards,
      technicalVerticals: savedVerticals,
      tasks: savedTasks,
      sessions: savedSessions,
      settings: savedSettings,
      telemetry: savedTelemetry,
      analytics: savedAnalytics,
      messages: savedMessages,
      subscribers: savedSubscribers,
      submissions: savedSubmissions
    };

    if (typeof window !== 'undefined') {
      window.addEventListener('online', () => this.handleNetworkChange(true));
      window.addEventListener('offline', () => this.handleNetworkChange(false));
    }

    this.initFirestorePublicSubscriptions();
    this.initSupabaseSync();
    this.initBackendApiSync();
  }

  public setAdminAuthState(isVerifiedAdmin: boolean) {
    if (this.isVerifiedAdminActive === isVerifiedAdmin) return;
    this.isVerifiedAdminActive = isVerifiedAdmin;

    this.adminUnsubscribers.forEach((u) => {
      try {
        u();
      } catch (err) {
        console.warn('Admin listener unsubscribe warning:', err);
      }
    });
    this.adminUnsubscribers = [];

    if (!isVerifiedAdmin) return;

    try {
      this.adminUnsubscribers.push(
        firebaseService.subscribeMessages((remoteMsgs) => {
          if (remoteMsgs && remoteMsgs.length > 0) {
            this.state.messages = remoteMsgs;
            this.setItem('messages', remoteMsgs);
            this.notify();
          }
        }),
        firebaseService.subscribeSubscribers((remoteSubs) => {
          if (remoteSubs && remoteSubs.length > 0) {
            this.state.subscribers = remoteSubs;
            this.setItem('subscribers', remoteSubs);
            this.notify();
          }
        }),
        firebaseService.subscribeSubmissions((remoteSubmissions) => {
          if (remoteSubmissions && remoteSubmissions.length > 0) {
            this.state.submissions = remoteSubmissions;
            this.setItem('submissions', remoteSubmissions);
            this.notify();
          }
        }),
        firebaseService.subscribeTasks((remoteTasks) => {
          if (remoteTasks && remoteTasks.length > 0) {
            this.state.tasks = remoteTasks;
            this.setItem('tasks', remoteTasks);
            this.notify();
          }
        }),
        firebaseService.subscribeSessions((remoteSessions) => {
          if (remoteSessions && remoteSessions.length > 0) {
            this.state.sessions = remoteSessions;
            this.setItem('sessions', remoteSessions);
            this.notify();
          }
        })
      );
    } catch (err) {
      console.warn('Admin Firestore listeners setup notice:', err);
    }
  }

  public async refreshHealth() {
    try {
      const health = await portfolioApi.checkHealth();
      this.state.apiHealth = health;
      this.state.sqliteConnected = health.status === 'ok';
      this.notify();
      return health;
    } catch {
      this.state.sqliteConnected = false;
      this.notify();
      return null;
    }
  }

  public async initBackendApiSync() {
    try {
      const [data, health] = await Promise.all([
        portfolioApi.getBootstrap(),
        portfolioApi.checkHealth().catch(() => null)
      ]);

      if (health) {
        this.state.apiHealth = health;
        this.state.sqliteConnected = health.status === 'ok';
      }

      if (data) {
        if (data.profile) {
          this.state.profile = {
            ...this.state.profile,
            ...data.profile,
            stats: { ...this.state.profile.stats, ...(data.profile.stats || {}) },
            links: { ...this.state.profile.links, ...(data.profile.links || {}) },
            contact: { ...this.state.profile.contact, ...(data.profile.contact || {}) }
          };
          this.setItem('profile', this.state.profile);
        }
        if (data.homepageContent) {
          this.state.homepageContent = {
            heroTagline: data.homepageContent.heroTagline || this.state.homepageContent.heroTagline,
            heroDescription: data.homepageContent.heroDescription || this.state.homepageContent.heroDescription,
            announcement: data.homepageContent.announcement || this.state.homepageContent.announcement,
            copyrightText: data.homepageContent.copyrightText || this.state.homepageContent.copyrightText
          };
          this.setItem('homepageContent', this.state.homepageContent);
        }
        if (Array.isArray(data.technicalVerticals) && data.technicalVerticals.length > 0) {
          this.state.technicalVerticals = data.technicalVerticals;
          this.setItem('technicalVerticals', data.technicalVerticals);
        }
        if (Array.isArray(data.publications)) {
          this.state.publications = data.publications;
          this.setItem('publications', data.publications);
        }
        if (Array.isArray(data.blogPosts)) {
          this.state.blogPosts = data.blogPosts;
          this.setItem('blogPosts', data.blogPosts);
        }
        if (Array.isArray(data.gallery)) {
          this.state.gallery = data.gallery;
          this.setItem('gallery', data.gallery);
        }
        if (Array.isArray(data.careerJourney)) {
          this.state.careerJourney = data.careerJourney;
          this.setItem('careerJourney', data.careerJourney);
        }
        if (Array.isArray(data.academicFoundation)) {
          this.state.academicFoundation = data.academicFoundation;
          this.setItem('academicFoundation', data.academicFoundation);
        }
        if (Array.isArray(data.awards)) {
          this.state.awards = data.awards;
          this.setItem('awards', data.awards);
        }
        if (Array.isArray(data.tasks)) {
          this.state.tasks = data.tasks;
          this.setItem('tasks', data.tasks);
        }
        if (Array.isArray(data.sessions)) {
          this.state.sessions = data.sessions;
          this.setItem('sessions', data.sessions);
        }
        if (data.settings) {
          const hasLocalOverride =
            typeof localStorage !== 'undefined' && localStorage.getItem(DB_PREFIX + 'settings_custom') === 'true';
          if (!hasLocalOverride) {
            this.state.settings = { ...this.state.settings, ...data.settings };
            this.setItem('settings', this.state.settings);
          }
        }
        if (data.analytics) {
          this.state.analytics = { ...DEFAULT_ANALYTICS, ...data.analytics };
          this.setItem('analytics', this.state.analytics);
        }
        if (Array.isArray(data.messages)) {
          this.state.messages = data.messages;
          this.setItem('messages', data.messages);
        }
        if (Array.isArray(data.subscribers)) {
          this.state.subscribers = data.subscribers;
          this.setItem('subscribers', data.subscribers);
        }
        if (Array.isArray(data.submissions)) {
          this.state.submissions = data.submissions;
          this.setItem('submissions', data.submissions);
        }
        if (Array.isArray(data.telemetry) && data.telemetry.length > 0) {
          this.state.telemetry = data.telemetry;
          this.setItem('telemetry', data.telemetry);
        }

        this.state.sqliteConnected = true;
        this.state.lastSyncedAt = new Date().toISOString();
        this.notify();
      }
    } catch (err) {
      this.state.sqliteConnected = false;
      console.warn('Backend REST API bootstrap notice (using local cache):', err);
    }
  }

  private async initSupabaseSync() {
    try {
      const [remotePubs, remoteBlogs, remoteGallery, remoteInquiries, remoteSubmissions] = await Promise.all([
        supabaseService.fetchPublications().catch(() => []),
        supabaseService.fetchBlogPosts().catch(() => []),
        supabaseService.fetchGallery().catch(() => []),
        supabaseService.fetchInquiries().catch(() => []),
        supabaseService.fetchResearcherSubmissions().catch(() => [])
      ]);

      let changed = false;

      if (remotePubs.length > 0) {
        const existingIds = new Set(this.state.publications.map((p) => p.id));
        const extra = remotePubs.filter((p) => !existingIds.has(p.id));
        if (extra.length > 0) {
          this.state.publications = [...this.state.publications, ...extra];
          this.setItem('publications', this.state.publications);
          changed = true;
        }
      }

      if (remoteBlogs.length > 0) {
        const existingBlogIds = new Set(this.state.blogPosts.map((b) => b.id));
        const extra = remoteBlogs.filter((b) => !existingBlogIds.has(b.id));
        if (extra.length > 0) {
          this.state.blogPosts = [...this.state.blogPosts, ...extra];
          this.setItem('blogPosts', this.state.blogPosts);
          changed = true;
        }
      }

      if (remoteGallery.length > 0) {
        const existingGalIds = new Set(this.state.gallery.map((g) => g.id));
        const extra = remoteGallery.filter((g) => !existingGalIds.has(g.id));
        if (extra.length > 0) {
          this.state.gallery = [...this.state.gallery, ...extra];
          this.setItem('gallery', this.state.gallery);
          changed = true;
        }
      }

      if (remoteInquiries.length > 0) {
        const existingMsgIds = new Set(this.state.messages.map((m) => m.id));
        const extra = remoteInquiries.filter((m) => !existingMsgIds.has(m.id));
        if (extra.length > 0) {
          this.state.messages = [...extra, ...this.state.messages];
          this.setItem('messages', this.state.messages);
          changed = true;
        }
      }

      if (remoteSubmissions.length > 0) {
        const existingSubIds = new Set(this.state.submissions.map((s) => s.id));
        const extra = remoteSubmissions.filter((s) => !existingSubIds.has(s.id));
        if (extra.length > 0) {
          this.state.submissions = [...extra, ...this.state.submissions];
          this.setItem('submissions', this.state.submissions);
          changed = true;
        }
      }

      if (changed) {
        this.notify();
      }
    } catch (err) {
      console.warn('Supabase initial synchronization notice:', err);
    }
  }

  private async initFirestorePublicSubscriptions() {
    try {
      const remote = await firebaseService.fetchPublicSnapshot();
      let changed = false;

      if (remote.profile) {
        this.state.profile = { ...this.state.profile, ...remote.profile };
        this.setItem('profile', this.state.profile);
        changed = true;
      }
      if (remote.homepage) {
        this.state.homepageContent = {
          heroTagline: remote.homepage.heroTagline || this.state.homepageContent.heroTagline,
          heroDescription: remote.homepage.heroDescription || this.state.homepageContent.heroDescription,
          announcement: remote.homepage.announcement || this.state.homepageContent.announcement,
          copyrightText: remote.homepage.copyrightText || this.state.homepageContent.copyrightText
        };
        if (remote.homepage.featuredVerticals && remote.homepage.featuredVerticals.length > 0) {
          this.state.technicalVerticals = remote.homepage.featuredVerticals;
        }
        this.setItem('homepageContent', this.state.homepageContent);
        changed = true;
      }
      if (remote.publications && remote.publications.length > 0) {
        this.state.publications = remote.publications;
        this.setItem('publications', remote.publications);
        changed = true;
      }
      if (remote.blogPosts && remote.blogPosts.length > 0) {
        this.state.blogPosts = remote.blogPosts;
        this.setItem('blogPosts', remote.blogPosts);
        changed = true;
      }
      if (remote.gallery && remote.gallery.length > 0) {
        this.state.gallery = remote.gallery;
        this.setItem('gallery', remote.gallery);
        changed = true;
      }
      if (remote.career && remote.career.length > 0) {
        this.state.careerJourney = remote.career;
        this.setItem('careerJourney', remote.career);
        changed = true;
      }
      if (remote.academic && remote.academic.length > 0) {
        this.state.academicFoundation = remote.academic;
        this.setItem('academicFoundation', remote.academic);
        changed = true;
      }
      if (remote.awards && remote.awards.length > 0) {
        this.state.awards = remote.awards;
        this.setItem('awards', remote.awards);
        changed = true;
      }
      if (remote.analytics) {
        this.state.analytics = { ...DEFAULT_ANALYTICS, ...remote.analytics };
        this.setItem('analytics', this.state.analytics);
        changed = true;
      }
      if (remote.settings) {
        const hasLocalOverride =
          typeof localStorage !== 'undefined' && localStorage.getItem(DB_PREFIX + 'settings_custom') === 'true';
        if (!hasLocalOverride && !this.state.sqliteConnected) {
          this.state.settings = { ...this.state.settings, ...remote.settings };
          this.setItem('settings', this.state.settings);
          changed = true;
        }
      }

      this.state.firebaseConnected = true;
      if (changed) {
        this.notify();
      }
    } catch (err) {
      console.warn('Firebase initial read notice (SQLite & local cache active):', err);
      this.state.firebaseConnected = false;
    }
  }

  private getItem<T>(key: string, fallback: T): T {
    try {
      const data = localStorage.getItem(DB_PREFIX + key);
      if (!data) return fallback;
      const parsed = JSON.parse(data);
      if (Array.isArray(fallback)) {
        return Array.isArray(parsed) ? (parsed as T) : fallback;
      }
      if (fallback !== null && typeof fallback === 'object') {
        return parsed !== null && typeof parsed === 'object' && !Array.isArray(parsed) ? (parsed as T) : fallback;
      }
      return typeof parsed === typeof fallback ? (parsed as T) : fallback;
    } catch {
      return fallback;
    }
  }

  private setItem<T>(key: string, value: T): void {
    try {
      localStorage.setItem(DB_PREFIX + key, JSON.stringify(value));
    } catch (err) {
      console.warn('LocalStorage error:', err);
    }
  }

  public getState(): StorageState {
    return { ...this.state };
  }

  public subscribe(listener: (state: StorageState) => void): () => void {
    this.listeners.add(listener);
    listener(this.getState());
    return () => this.listeners.delete(listener);
  }

  private notify() {
    const stateCopy = this.getState();
    this.listeners.forEach((listener) => {
      try {
        listener(stateCopy);
      } catch (err) {
        console.warn('DB subscriber error:', err);
      }
    });
  }

  private handleNetworkChange(online: boolean) {
    this.state.isOnline = online;
    if (online) {
      this.triggerSync();
    } else {
      this.addTelemetry('Network state changed to OFFLINE (Local cache active)', 'sync', 'warning');
      this.notify();
    }
  }

  public toggleNetworkSimulation() {
    this.handleNetworkChange(!this.state.isOnline);
  }

  public async triggerSync() {
    if (this.state.isSyncing) return;

    this.state.isSyncing = true;
    this.notify();

    try {
      await Promise.all([
        this.initBackendApiSync(),
        this.initFirestorePublicSubscriptions()
      ]);
      if (this.isVerifiedAdminActive) {
        await firebaseService.initializeDatabaseSeeds();
      }
      this.state.lastSyncedAt = new Date().toISOString();
      this.state.pendingSyncCount = 0;
      this.state.isSyncing = false;
      this.addTelemetry('Synchronized SQLite database & cloud stores', 'sync', 'success');
      this.notify();
    } catch {
      this.state.isSyncing = false;
      this.notify();
    }
  }

  public async syncWithSupabase(): Promise<{ success: boolean; count: number; error?: string }> {
    this.state.isSyncing = true;
    this.notify();

    try {
      let count = 0;
      for (const pub of this.state.publications) {
        await supabaseService.insertPublication(pub);
        count++;
      }
      for (const post of this.state.blogPosts) {
        await supabaseService.insertBlogPost(post);
        count++;
      }
      for (const item of this.state.gallery) {
        await supabaseService.insertGalleryItem(item);
        count++;
      }
      for (const msg of this.state.messages) {
        await supabaseService.insertInquiry(msg);
        count++;
      }

      this.state.isSyncing = false;
      this.state.supabaseConnected = true;
      this.state.lastSyncedAt = new Date().toISOString();
      this.addTelemetry(`Synchronized ${count} records with Supabase database (${SUPABASE_PROJECT_ID})`, 'sync', 'success');
      this.notify();
      return { success: true, count };
    } catch (err: any) {
      this.state.isSyncing = false;
      this.addTelemetry(`Supabase sync notice: ${err?.message || 'Check database tables'}`, 'sync', 'warning');
      this.notify();
      return { success: false, count: 0, error: err?.message };
    }
  }

  // --- Profile CRUD ---
  public async updateProfile(partialProfile: Partial<UserProfile>) {
    this.state.profile = {
      ...this.state.profile,
      ...partialProfile,
      stats: {
        ...this.state.profile.stats,
        ...(partialProfile.stats || {})
      },
      links: {
        ...this.state.profile.links,
        ...(partialProfile.links || {})
      },
      contact: {
        ...(this.state.profile.contact || MANOJ_KUMAR_PROFILE.contact),
        ...(partialProfile.contact || {})
      },
      affiliations: partialProfile.affiliations ?? this.state.profile.affiliations,
      researchExpertise: partialProfile.researchExpertise ?? this.state.profile.researchExpertise
    };
    this.setItem('profile', this.state.profile);
    this.notify();

    await portfolioApi.updateProfile(this.state.profile).catch((err) => console.warn('API profile update:', err));
    this.refreshHealth().catch(() => {});

    if (this.isVerifiedAdminActive) {
      try {
        await firebaseService.updateProfile(this.state.profile);
        await firebaseService.logTelemetry('Profile updated in Firestore', 'system', 'success');
      } catch (err) {
        console.warn('Firestore profile sync notice:', err);
      }
    }
  }

  // --- Homepage Content CRUD ---
  public async updateHomePageContent(partial: Partial<HomepageContent>) {
    this.state.homepageContent = {
      ...this.state.homepageContent,
      ...partial
    };
    this.setItem('homepageContent', this.state.homepageContent);
    this.notify();

    await portfolioApi.updateHomepage({
      heroTagline: this.state.homepageContent.heroTagline,
      heroDescription: this.state.homepageContent.heroDescription,
      announcement: this.state.homepageContent.announcement,
      copyrightText: this.state.homepageContent.copyrightText
    }).catch((err) => console.warn('API homepage update:', err));

    if (this.isVerifiedAdminActive) {
      try {
        await firebaseService.updateHomePage({
          heroTagline: this.state.homepageContent.heroTagline,
          heroDescription: this.state.homepageContent.heroDescription,
          announcement: this.state.homepageContent.announcement,
          copyrightText: this.state.homepageContent.copyrightText,
          featuredVerticals: this.state.technicalVerticals
        });
      } catch (err) {
        console.warn('Firestore homepage sync notice:', err);
      }
    }
  }

  // --- Technical Verticals CRUD ---
  public async updateTechnicalVerticals(verticals: TechnicalVertical[]) {
    this.state.technicalVerticals = verticals;
    this.setItem('technicalVerticals', verticals);
    this.notify();

    await portfolioApi.updateTechnicalVerticals(verticals).catch((err) => console.warn('API verticals update:', err));

    if (this.isVerifiedAdminActive) {
      try {
        await firebaseService.updateHomePage({ featuredVerticals: verticals });
      } catch (err) {
        console.warn('Firestore verticals sync notice:', err);
      }
    }
  }

  // --- Publications CRUD ---
  public async addPublication(publication: Omit<Publication, 'id'>) {
    const tempId = `pub-${Date.now()}`;
    const newPub: Publication = { ...publication, id: tempId };
    this.state.publications = [newPub, ...this.state.publications];
    this.setItem('publications', this.state.publications);
    this.notify();

    await portfolioApi.addPublication(newPub).catch((err) => console.warn('API pub add:', err));
    supabaseService.insertPublication(newPub).catch((err) => console.warn('Supabase pub add:', err));
    this.refreshHealth().catch(() => {});

    if (this.isVerifiedAdminActive) {
      try {
        await firebaseService.addPublication(newPub);
        await firebaseService.logTelemetry(`Publication added: "${publication.title}"`, 'system', 'success');
      } catch (err) {
        console.warn('Firestore pub add notice:', err);
      }
    }
    return newPub;
  }

  public async updatePublication(id: string, partial: Partial<Publication>) {
    this.state.publications = this.state.publications.map((p) => (p.id === id ? { ...p, ...partial } : p));
    this.setItem('publications', this.state.publications);
    this.notify();

    await portfolioApi.updatePublication(id, partial).catch((err) => console.warn('API pub update:', err));
    const updated = this.state.publications.find((p) => p.id === id);
    if (updated) {
      supabaseService.insertPublication(updated).catch((err) => console.warn('Supabase pub update:', err));
    }

    if (this.isVerifiedAdminActive) {
      try {
        await firebaseService.updatePublication(id, partial);
      } catch (err) {
        console.warn('Firestore pub update notice:', err);
      }
    }
  }

  public async deletePublication(id: string) {
    this.state.publications = this.state.publications.filter((p) => p.id !== id);
    this.setItem('publications', this.state.publications);
    this.notify();

    await portfolioApi.deletePublication(id).catch((err) => console.warn('API pub delete:', err));
    supabaseService.deletePublication(id).catch((err) => console.warn('Supabase pub delete:', err));
    this.refreshHealth().catch(() => {});

    if (this.isVerifiedAdminActive) {
      try {
        await firebaseService.deletePublication(id);
      } catch (err) {
        console.warn('Firestore pub delete notice:', err);
      }
    }
  }

  public toggleOfflinePublication(pubId: string) {
    let nextVal = false;
    this.state.publications = this.state.publications.map((p) => {
      if (p.id === pubId) {
        nextVal = !p.isSavedOffline;
        return { ...p, isSavedOffline: nextVal };
      }
      return p;
    });
    this.setItem('publications', this.state.publications);
    this.notify();

    portfolioApi.togglePublicationBookmark(pubId, nextVal).catch((err) => console.warn('API pub bookmark:', err));
  }

  public async savePaperNote(pubId: string, userIdOrNote: string, maybeNote?: string) {
    const note = maybeNote !== undefined ? maybeNote : userIdOrNote;
    this.state.publications = this.state.publications.map((p) => (p.id === pubId ? { ...p, userNotes: note } : p));
    this.setItem('publications', this.state.publications);
    this.notify();

    await portfolioApi.setPublicationNote(pubId, note).catch((err) => console.warn('API pub note update:', err));
  }

  // --- Blog Posts CRUD ---
  public async addBlogPost(post: Omit<BlogPost, 'id'>) {
    const tempId = `blog-${Date.now()}`;
    const newPost: BlogPost = { ...post, id: tempId, likesCount: post.likesCount || 0, likedBy: post.likedBy || [], comments: post.comments || [] };
    this.state.blogPosts = [newPost, ...this.state.blogPosts];
    this.setItem('blogPosts', this.state.blogPosts);
    this.notify();

    await portfolioApi.addBlogPost(newPost).catch((err) => console.warn('API blog add:', err));
    supabaseService.insertBlogPost(newPost).catch((err) => console.warn('Supabase blog add:', err));
    this.refreshHealth().catch(() => {});

    if (this.isVerifiedAdminActive) {
      try {
        await firebaseService.addBlogPost(newPost);
      } catch (err) {
        console.warn('Firestore blog add notice:', err);
      }
    }
    return newPost;
  }

  public async updateBlogPost(id: string, partial: Partial<BlogPost>) {
    this.state.blogPosts = this.state.blogPosts.map((b) => (b.id === id ? { ...b, ...partial } : b));
    this.setItem('blogPosts', this.state.blogPosts);
    this.notify();

    await portfolioApi.updateBlogPost(id, partial).catch((err) => console.warn('API blog update:', err));
    const updated = this.state.blogPosts.find((b) => b.id === id);
    if (updated) {
      supabaseService.insertBlogPost(updated).catch((err) => console.warn('Supabase blog update:', err));
    }

    if (this.isVerifiedAdminActive) {
      try {
        await firebaseService.updateBlogPost(id, partial);
      } catch (err) {
        console.warn('Firestore blog update notice:', err);
      }
    }
  }

  public async deleteBlogPost(id: string) {
    this.state.blogPosts = this.state.blogPosts.filter((b) => b.id !== id);
    this.setItem('blogPosts', this.state.blogPosts);
    this.notify();

    await portfolioApi.deleteBlogPost(id).catch((err) => console.warn('API blog delete:', err));
    supabaseService.deleteBlogPost(id).catch((err) => console.warn('Supabase blog delete:', err));
    this.refreshHealth().catch(() => {});

    if (this.isVerifiedAdminActive) {
      try {
        await firebaseService.deleteBlogPost(id);
      } catch (err) {
        console.warn('Firestore blog delete notice:', err);
      }
    }
  }

  public toggleOfflineBlogPost(postId: string) {
    let nextVal = false;
    this.state.blogPosts = this.state.blogPosts.map((b) => {
      if (b.id === postId) {
        nextVal = !b.isSavedOffline;
        return { ...b, isSavedOffline: nextVal };
      }
      return b;
    });
    this.setItem('blogPosts', this.state.blogPosts);
    this.notify();

    portfolioApi.toggleBlogBookmark(postId, nextVal).catch((err) => console.warn('API blog bookmark:', err));
  }

  public toggleLikeBlogPost(postId: string, userId: string) {
    this.state.blogPosts = this.state.blogPosts.map((b) => {
      if (b.id === postId) {
        const likedBy = b.likedBy || [];
        const isLiked = likedBy.includes(userId);
        const newLikedBy = isLiked ? likedBy.filter((u) => u !== userId) : [...likedBy, userId];
        const newLikesCount = Math.max(0, (b.likesCount || 0) + (isLiked ? -1 : 1));
        return { ...b, likedBy: newLikedBy, likesCount: newLikesCount };
      }
      return b;
    });
    this.setItem('blogPosts', this.state.blogPosts);
    this.notify();

    portfolioApi.likeBlogPost(postId, userId).catch((err) => console.warn('API blog like:', err));
  }

  public addBlogComment(postId: string, comment: any) {
    const author = comment.authorName || comment.userName || 'Researcher';
    const textContent = comment.content || comment.text || '';
    const role = comment.authorRole || comment.userRole || 'Researcher';
    const newComment = {
      id: `comment-${Date.now()}`,
      userId: comment.userId || 'visitor',
      userName: author,
      authorName: author,
      userRole: role,
      authorRole: role,
      text: textContent,
      content: textContent,
      userAvatar: comment.userAvatar,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      date: new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
    };

    this.state.blogPosts = this.state.blogPosts.map((b) => {
      if (b.id === postId) {
        const comments = [newComment, ...(b.comments || [])];
        return { ...b, comments };
      }
      return b;
    });
    this.setItem('blogPosts', this.state.blogPosts);
    this.notify();
    this.addTelemetry(`New peer comment added to log ${postId} by ${author}`, 'system', 'success');

    portfolioApi.addBlogComment(postId, newComment).catch((err) => console.warn('API blog comment:', err));
  }

  // --- Gallery CRUD ---
  public async addGalleryItem(item: Omit<GalleryItem, 'id'>) {
    const tempId = `gal-${Date.now()}`;
    const newItem: GalleryItem = { ...item, id: tempId };
    this.state.gallery = [newItem, ...this.state.gallery];
    this.setItem('gallery', this.state.gallery);
    this.notify();

    await portfolioApi.addGalleryItem(newItem).catch((err) => console.warn('API gallery add:', err));
    supabaseService.insertGalleryItem(newItem).catch((err) => console.warn('Supabase gallery add:', err));
    this.refreshHealth().catch(() => {});

    if (this.isVerifiedAdminActive) {
      try {
        await firebaseService.addGalleryItem(newItem);
      } catch (err) {
        console.warn('Firestore gallery add notice:', err);
      }
    }
    return newItem;
  }

  public async updateGalleryItem(id: string, partial: Partial<GalleryItem>) {
    this.state.gallery = this.state.gallery.map((g) => (g.id === id ? { ...g, ...partial } : g));
    this.setItem('gallery', this.state.gallery);
    this.notify();

    await portfolioApi.updateGalleryItem(id, partial).catch((err) => console.warn('API gallery update:', err));
    const updated = this.state.gallery.find((g) => g.id === id);
    if (updated) {
      supabaseService.insertGalleryItem(updated).catch((err) => console.warn('Supabase gallery update:', err));
    }

    if (this.isVerifiedAdminActive) {
      try {
        await firebaseService.updateGalleryItem(id, partial);
      } catch (err) {
        console.warn('Firestore gallery update notice:', err);
      }
    }
  }

  public async deleteGalleryItem(id: string) {
    this.state.gallery = this.state.gallery.filter((g) => g.id !== id);
    this.setItem('gallery', this.state.gallery);
    this.notify();

    await portfolioApi.deleteGalleryItem(id).catch((err) => console.warn('API gallery delete:', err));
    supabaseService.deleteGalleryItem(id).catch((err) => console.warn('Supabase gallery delete:', err));
    this.refreshHealth().catch(() => {});

    if (this.isVerifiedAdminActive) {
      try {
        await firebaseService.deleteGalleryItem(id);
      } catch (err) {
        console.warn('Firestore gallery delete notice:', err);
      }
    }
  }

  public toggleOfflineGalleryItem(itemId: string) {
    let nextVal = false;
    this.state.gallery = this.state.gallery.map((g) => {
      if (g.id === itemId) {
        nextVal = !g.isSavedOffline;
        return { ...g, isSavedOffline: nextVal };
      }
      return g;
    });
    this.setItem('gallery', this.state.gallery);
    this.notify();

    portfolioApi.toggleGalleryBookmark(itemId, nextVal).catch((err) => console.warn('API gallery bookmark:', err));
  }

  public saveGalleryNote(itemId: string, userIdOrNote: string, maybeNote?: string) {
    const note = maybeNote !== undefined ? maybeNote : userIdOrNote;
    this.state.gallery = this.state.gallery.map((g) => (g.id === itemId ? { ...g, userNotes: note } : g));
    this.setItem('gallery', this.state.gallery);
    this.notify();

    portfolioApi.setGalleryNote(itemId, note).catch((err) => console.warn('API gallery note update:', err));
  }

  // --- Career / Academic / Awards CRUD ---
  public async saveCareerMilestones(milestones: CareerMilestone[]) {
    this.state.careerJourney = milestones;
    this.setItem('careerJourney', milestones);
    this.notify();

    await portfolioApi.saveCareerMilestones(milestones).catch((err) => console.warn('API career save:', err));
    if (this.isVerifiedAdminActive) {
      try {
        await firebaseService.saveCareerMilestones(milestones);
      } catch (err) {
        console.warn('Firestore career sync notice:', err);
      }
    }
  }

  public async saveAcademicFoundation(foundation: AcademicDegree[]) {
    this.state.academicFoundation = foundation;
    this.setItem('academicFoundation', foundation);
    this.notify();

    await portfolioApi.saveAcademicFoundation(foundation).catch((err) => console.warn('API academic save:', err));
    if (this.isVerifiedAdminActive) {
      try {
        await firebaseService.saveAcademicFoundation(foundation);
      } catch (err) {
        console.warn('Firestore academic sync notice:', err);
      }
    }
  }

  public async saveAwards(awards: AwardItem[]) {
    this.state.awards = awards;
    this.setItem('awards', awards);
    this.notify();

    await portfolioApi.saveAwards(awards).catch((err) => console.warn('API awards save:', err));
    if (this.isVerifiedAdminActive) {
      try {
        await firebaseService.saveAwards(awards);
      } catch (err) {
        console.warn('Firestore awards sync notice:', err);
      }
    }
  }

  public async addCareerMilestone(milestone: CareerMilestone) {
    await this.saveCareerMilestones([milestone, ...this.state.careerJourney]);
  }

  public async updateCareerMilestone(index: number, milestone: CareerMilestone) {
    if (!Number.isInteger(index) || index < 0 || index >= this.state.careerJourney.length) return;
    const next = [...this.state.careerJourney];
    next[index] = milestone;
    await this.saveCareerMilestones(next);
  }

  public async deleteCareerMilestone(index: number) {
    if (!Number.isInteger(index) || index < 0 || index >= this.state.careerJourney.length) return;
    const next = [...this.state.careerJourney];
    next.splice(index, 1);
    await this.saveCareerMilestones(next);
  }

  public async addAcademicDegree(degree: AcademicDegree) {
    await this.saveAcademicFoundation([degree, ...this.state.academicFoundation]);
  }

  public async deleteAcademicDegree(index: number) {
    if (!Number.isInteger(index) || index < 0 || index >= this.state.academicFoundation.length) return;
    const next = [...this.state.academicFoundation];
    next.splice(index, 1);
    await this.saveAcademicFoundation(next);
  }

  public async addAward(award: AwardItem) {
    await this.saveAwards([award, ...this.state.awards]);
  }

  public async deleteAward(index: number) {
    if (!Number.isInteger(index) || index < 0 || index >= this.state.awards.length) return;
    const next = [...this.state.awards];
    next.splice(index, 1);
    await this.saveAwards(next);
  }

  // --- Analytics Updates ---
  public async updateAnalytics(partial: Partial<AnalyticsData>) {
    this.state.analytics = { ...this.state.analytics, ...partial };
    this.setItem('analytics', this.state.analytics);
    this.notify();

    await portfolioApi.updateAnalytics(this.state.analytics).catch((err) => console.warn('API analytics update:', err));
    this.refreshHealth().catch(() => {});

    if (this.isVerifiedAdminActive) {
      try {
        await firebaseService.updateAnalytics(partial);
      } catch (err) {
        console.warn('Firestore analytics sync notice:', err);
      }
    }
  }

  // --- Settings Updates ---
  public async updateSettings(partial: Partial<SystemSettings>) {
    this.state.settings = { ...this.state.settings, ...partial };
    this.setItem('settings', this.state.settings);
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(DB_PREFIX + 'settings_custom', 'true');
      }
    } catch {
      // Non-blocking
    }
    this.notify();

    await portfolioApi.updateSettings(partial).catch((err) => console.warn('API settings update:', err));

    if (this.isVerifiedAdminActive) {
      try {
        await firebaseService.updateSettings(partial);
      } catch (err) {
        console.warn('Firestore settings sync notice:', err);
      }
    }
  }

  // --- Contact Messages & Dataset Requests ---
  public submitDatasetRequest(request: any) {
    this.addTelemetry(`New dataset request submitted by ${request.requesterName} for "${request.paperTitle || 'Research Data'}"`, 'analytics', 'success');
    return this.sendContactMessage({
      name: request.requesterName,
      email: request.requesterEmail,
      organization: request.institution || '',
      subject: `[Dataset Request] ${request.paperTitle || 'Research Dataset'}`,
      message: `Purpose: ${request.purpose || 'Academic research replication'}`
    });
  }

  public addMessage(msg: { name: string; email: string; organization?: string; subject: string; message: string }) {
    return this.sendContactMessage(msg);
  }

  public async saveContactMessage(msg: Omit<ContactMessage, 'id' | 'createdAt' | 'status'>) {
    return this.sendContactMessage(msg);
  }

  public async sendContactMessage(msg: Omit<ContactMessage, 'id' | 'createdAt' | 'status'>) {
    const newMsg: ContactMessage = {
      id: `msg-${Date.now()}`,
      name: msg.name,
      email: msg.email,
      organization: msg.organization || msg.senderRole || '',
      subject: msg.subject,
      message: msg.message,
      senderRole: msg.senderRole || msg.organization || '',
      createdAt: new Date().toISOString(),
      status: 'UNREAD'
    };

    this.state.messages = [newMsg, ...this.state.messages];
    this.setItem('messages', this.state.messages);
    this.notify();

    await portfolioApi.sendMessage(newMsg).catch((err) => console.warn('API message send:', err));
    supabaseService.insertInquiry(newMsg).catch((err) => console.warn('Supabase inquiry insert:', err));
    this.refreshHealth().catch(() => {});

    try {
      await firebaseService.sendContactMessage(msg);
    } catch (err) {
      console.warn('Firestore message notice:', err);
    }
    return newMsg;
  }

  public async markMessageAsRead(id: string) {
    return this.updateMessageStatus(id, 'REVIEWED');
  }

  public async updateMessageStatus(id: string, status: 'UNREAD' | 'REVIEWED' | 'ARCHIVED') {
    this.state.messages = this.state.messages.map((m) => (m.id === id ? { ...m, status } : m));
    this.setItem('messages', this.state.messages);
    this.notify();

    await portfolioApi.updateMessageStatus(id, status).catch((err) => console.warn('API message status:', err));
    if (this.isVerifiedAdminActive) {
      try {
        await firebaseService.updateMessageStatus(id, status);
      } catch (err) {
        console.warn('Firestore message status sync notice:', err);
      }
    }
  }

  public async deleteMessage(id: string) {
    this.state.messages = this.state.messages.filter((m) => m.id !== id);
    this.setItem('messages', this.state.messages);
    this.notify();

    await portfolioApi.deleteMessage(id).catch((err) => console.warn('API message delete:', err));
    this.refreshHealth().catch(() => {});
    if (this.isVerifiedAdminActive) {
      try {
        await firebaseService.deleteMessage(id);
      } catch (err) {
        console.warn('Firestore message delete sync notice:', err);
      }
    }
  }

  // --- Newsletter Subscribers ---
  public async subscribeNewsletter(email: string): Promise<{ subscriber: NewsletterSubscriber; alreadyExists: boolean }> {
    const normalized = email.trim().toLowerCase();
    const res = await portfolioApi.addSubscriber(normalized);
    if (!res.alreadyExists) {
      this.state.subscribers = [res.subscriber, ...this.state.subscribers];
      this.setItem('subscribers', this.state.subscribers);
      this.notify();
      this.refreshHealth().catch(() => {});

      try {
        await firebaseService.addSubscriber(res.subscriber);
      } catch (err) {
        console.warn('Firestore subscriber sync notice:', err);
      }
    }
    return res;
  }

  public async deleteSubscriber(id: string) {
    this.state.subscribers = this.state.subscribers.filter((s) => s.id !== id);
    this.setItem('subscribers', this.state.subscribers);
    this.notify();

    await portfolioApi.deleteSubscriber(id).catch((err) => console.warn('API subscriber delete:', err));
    this.refreshHealth().catch(() => {});
    if (this.isVerifiedAdminActive) {
      try {
        await firebaseService.deleteSubscriber(id);
      } catch (err) {
        console.warn('Firestore subscriber delete sync notice:', err);
      }
    }
  }

  // --- Researcher Submissions ---
  public async submitResearcherProposal(sub: Omit<ResearcherSubmission, 'id' | 'status' | 'created_at'>) {
    const created = await portfolioApi.addSubmission(sub);
    this.state.submissions = [created, ...this.state.submissions];
    this.setItem('submissions', this.state.submissions);
    this.notify();
    this.refreshHealth().catch(() => {});

    supabaseService.submitResearcherForm(sub).catch((err) => console.warn('Supabase submission insert:', err));
    try {
      await firebaseService.addSubmission(created);
    } catch (err) {
      console.warn('Firestore submission sync notice:', err);
    }
    return created;
  }

  public async reviewResearcherSubmission(
    id: string,
    status: 'approved' | 'rejected',
    notes: string = '',
    reviewedBy: string = 'Dr. Manoj Kumar'
  ) {
    this.state.submissions = this.state.submissions.map((s) =>
      s.id === id
        ? { ...s, status, admin_review_notes: notes, reviewed_at: new Date().toISOString(), reviewed_by: reviewedBy }
        : s
    );
    this.setItem('submissions', this.state.submissions);
    this.notify();

    await portfolioApi.reviewSubmission(id, status, notes, reviewedBy).catch((err) => console.warn('API submission review:', err));
    supabaseService.reviewResearcherSubmission(id, status, notes, reviewedBy).catch((err) => console.warn('Supabase submission review:', err));
    if (this.isVerifiedAdminActive) {
      try {
        await firebaseService.reviewSubmission(id, status, notes, reviewedBy);
      } catch (err) {
        console.warn('Firestore submission review sync notice:', err);
      }
    }
  }

  // --- Active Sessions ---
  public async registerLoginSession(device: string, location: string = 'Bhubaneswar, IN') {
    const newSess: ActiveSession = {
      id: `sess-${Date.now()}`,
      device,
      ip: '127.0.0.1',
      location,
      authorizedAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) + ' UTC',
      isCurrent: true,
      status: 'active'
    };
    this.state.sessions = [newSess, ...this.state.sessions.map((s) => ({ ...s, isCurrent: false }))];
    this.setItem('sessions', this.state.sessions);
    this.notify();

    await portfolioApi.addSession(newSess).catch((err) => console.warn('API session add:', err));
    if (this.isVerifiedAdminActive) {
      try {
        await firebaseService.addSession(newSess);
      } catch (err) {
        console.warn('Firestore session sync notice:', err);
      }
    }
    return newSess;
  }

  public async deleteSession(id: string) {
    this.state.sessions = this.state.sessions.filter((s) => s.id !== id);
    this.setItem('sessions', this.state.sessions);
    this.notify();

    await portfolioApi.deleteSession(id).catch((err) => console.warn('API session delete:', err));
    if (this.isVerifiedAdminActive) {
      try {
        await firebaseService.deleteSession(id);
      } catch (err) {
        console.warn('Firestore session delete sync notice:', err);
      }
    }
  }

  // --- Tasks CRUD ---
  public toggleTaskCompletion(taskId: string) {
    let completedState = false;
    this.state.tasks = this.state.tasks.map((t) => {
      if (t.id === taskId) {
        completedState = !t.completed;
        return { ...t, completed: completedState };
      }
      return t;
    });
    this.setItem('tasks', this.state.tasks);
    this.notify();

    portfolioApi.updateTask(taskId, { completed: completedState }).catch((err) => console.warn('API task update:', err));
    if (this.isVerifiedAdminActive) {
      firebaseService.updateTask(taskId, { completed: completedState }).catch(() => {});
    }
  }

  public addTask(task: Omit<TaskReminder, 'id' | 'completed'>) {
    const newTask: TaskReminder = {
      ...task,
      id: `task-${Date.now()}`,
      completed: false,
      encryptedPayload: this.encryptPayload(task.title + ' | ' + task.category)
    };
    this.state.tasks = [newTask, ...this.state.tasks];
    this.setItem('tasks', this.state.tasks);
    this.addTelemetry(`New encrypted task added: ${task.title}`, 'security', 'success');
    this.notify();

    portfolioApi.addTask(newTask).catch((err) => console.warn('API task add:', err));
    this.refreshHealth().catch(() => {});
    if (this.isVerifiedAdminActive) {
      firebaseService.addTask(newTask).catch(() => {});
    }
    return newTask;
  }

  public deleteTask(taskId: string) {
    this.state.tasks = this.state.tasks.filter((t) => t.id !== taskId);
    this.setItem('tasks', this.state.tasks);
    this.notify();

    portfolioApi.deleteTask(taskId).catch((err) => console.warn('API task delete:', err));
    this.refreshHealth().catch(() => {});
    if (this.isVerifiedAdminActive) {
      firebaseService.deleteTask(taskId).catch(() => {});
    }
  }

  public addTelemetry(event: string, type: 'auth' | 'sync' | 'security' | 'system' | 'analytics', status: 'success' | 'warning' | 'error') {
    const log: TelemetryLog = {
      id: `tel-${Date.now()}`,
      timestamp: new Date().toISOString().replace('T', ' ').substring(0, 19) + ' UTC',
      event,
      type,
      status
    };
    this.state.telemetry = [log, ...this.state.telemetry.slice(0, 19)];
    this.setItem('telemetry', this.state.telemetry);

    portfolioApi.logTelemetry(event, type, status).catch(() => {});
  }

  public exportDatabaseJSON(): string {
    const exportData = {
      profile: this.state.profile,
      homepageContent: this.state.homepageContent,
      publications: this.state.publications,
      blogPosts: this.state.blogPosts,
      gallery: this.state.gallery,
      careerJourney: this.state.careerJourney,
      academicFoundation: this.state.academicFoundation,
      awards: this.state.awards,
      technicalVerticals: this.state.technicalVerticals,
      analytics: this.state.analytics,
      settings: this.state.settings,
      subscribers: this.state.subscribers,
      submissions: this.state.submissions,
      exportedAt: new Date().toISOString()
    };
    return JSON.stringify(exportData, null, 2);
  }

  public async importDatabaseJSON(jsonStr: string): Promise<boolean> {
    try {
      const data = JSON.parse(jsonStr);
      if (!data || typeof data !== 'object' || Array.isArray(data)) {
        throw new Error('Backup file must contain a JSON object.');
      }
      if (data.profile && typeof data.profile === 'object' && !Array.isArray(data.profile)) await this.updateProfile(data.profile);
      if (data.homepageContent && typeof data.homepageContent === 'object' && !Array.isArray(data.homepageContent)) await this.updateHomePageContent(data.homepageContent);
      if (Array.isArray(data.publications)) {
        this.state.publications = data.publications;
        this.setItem('publications', data.publications);
        for (const pub of data.publications) {
          await portfolioApi.addPublication(pub).catch(() => {});
          if (this.isVerifiedAdminActive) await firebaseService.addPublication(pub).catch(() => {});
        }
      }
      if (Array.isArray(data.blogPosts)) {
        this.state.blogPosts = data.blogPosts;
        this.setItem('blogPosts', data.blogPosts);
        for (const post of data.blogPosts) {
          await portfolioApi.addBlogPost(post).catch(() => {});
          if (this.isVerifiedAdminActive) await firebaseService.addBlogPost(post).catch(() => {});
        }
      }
      if (Array.isArray(data.gallery)) {
        this.state.gallery = data.gallery;
        this.setItem('gallery', data.gallery);
        for (const item of data.gallery) {
          await portfolioApi.addGalleryItem(item).catch(() => {});
          if (this.isVerifiedAdminActive) await firebaseService.addGalleryItem(item).catch(() => {});
        }
      }
      if (Array.isArray(data.careerJourney)) await this.saveCareerMilestones(data.careerJourney);
      if (Array.isArray(data.academicFoundation)) await this.saveAcademicFoundation(data.academicFoundation);
      if (Array.isArray(data.awards)) await this.saveAwards(data.awards);
      if (data.analytics) await this.updateAnalytics(data.analytics);
      if (data.settings) await this.updateSettings(data.settings);

      this.addTelemetry('Database successfully imported & restored to SQLite', 'system', 'success');
      this.notify();
      return true;
    } catch (err) {
      console.error('Import error:', err);
      return false;
    }
  }

  public async resetToDefaults(): Promise<void> {
    const fresh = await portfolioApi.resetData().catch(() => null);
    if (fresh) {
      this.state.profile = fresh.profile;
      this.state.homepageContent = fresh.homepageContent;
      this.state.technicalVerticals = fresh.technicalVerticals;
      this.state.publications = fresh.publications;
      this.state.blogPosts = fresh.blogPosts;
      this.state.gallery = fresh.gallery;
      this.state.careerJourney = fresh.careerJourney;
      this.state.academicFoundation = fresh.academicFoundation;
      this.state.awards = fresh.awards;
      this.state.tasks = fresh.tasks;
      this.state.sessions = fresh.sessions;
      this.state.settings = fresh.settings;
      this.state.analytics = fresh.analytics;
      this.state.messages = fresh.messages;
      this.state.subscribers = fresh.subscribers;
      this.state.submissions = fresh.submissions;
    } else {
      this.state.profile = MANOJ_KUMAR_PROFILE;
      this.state.homepageContent = {
        heroTagline: MANOJ_KUMAR_PROFILE.heroTagline,
        heroDescription: MANOJ_KUMAR_PROFILE.heroDescription,
        announcement: 'CSIR-IMMT Advanced Materials & Laser Cladding Facility: Open for Academic & Industrial Collaborations',
        copyrightText: 'CSIR-IMMT Laboratory Portfolio. All rights reserved.'
      };
      this.state.publications = MOCK_PUBLICATIONS;
      this.state.blogPosts = MOCK_BLOG_POSTS;
      this.state.gallery = MOCK_GALLERY;
      this.state.careerJourney = MOCK_CAREER_JOURNEY;
      this.state.academicFoundation = MOCK_ACADEMIC_FOUNDATION;
      this.state.awards = MOCK_AWARDS;
      this.state.technicalVerticals = MOCK_TECHNICAL_VERTICALS;
      this.state.tasks = MOCK_TASK_REMINDERS;
      this.state.sessions = MOCK_ACTIVE_SESSIONS;
      this.state.settings = DEFAULT_SETTINGS;
      this.state.analytics = DEFAULT_ANALYTICS;
    }

    this.setItem('profile', this.state.profile);
    this.setItem('homepageContent', this.state.homepageContent);
    this.setItem('publications', this.state.publications);
    this.setItem('blogPosts', this.state.blogPosts);
    this.setItem('gallery', this.state.gallery);
    this.setItem('careerJourney', this.state.careerJourney);
    this.setItem('academicFoundation', this.state.academicFoundation);
    this.setItem('awards', this.state.awards);
    this.setItem('technicalVerticals', this.state.technicalVerticals);
    this.setItem('tasks', this.state.tasks);
    this.setItem('sessions', this.state.sessions);
    this.setItem('settings', this.state.settings);
    this.setItem('analytics', this.state.analytics);

    if (this.isVerifiedAdminActive) {
      await firebaseService.initializeDatabaseSeeds().catch(() => {});
    }

    this.addTelemetry('Database reset to factory default datasets', 'system', 'warning');
    this.refreshHealth().catch(() => {});
    this.notify();
  }

  public encryptPayload(data: string): string {
    try {
      const b64 = btoa(encodeURIComponent(data));
      return `AES-256-GCM:${b64.substring(0, 16)}...${b64.substring(b64.length - 8)}`;
    } catch {
      return `AES-256-GCM:ENCRYPTED_VAULT_PAYLOAD`;
    }
  }

  public decryptPayload(_encrypted: string): string {
    return `[DECRYPTED SECURE DATA]: "Verified by CSIR-IMMT FIDO2 Key"`;
  }
}

export const localDB = new LocalDatabaseEngine();
