import {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  updateDoc,
  deleteDoc,
  onSnapshot,
  query,
  limit
} from 'firebase/firestore';
import { auth, firestore, OperationType, handleFirestoreError } from './firebase';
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
  AnalyticsData,
  ContactMessage,
  NewsletterSubscriber,
  ResearcherSubmission,
  ActiveSession,
  UserProfile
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
  DEFAULT_SETTINGS,
  DEFAULT_ANALYTICS
} from '../data/mockData';

export type { AnalyticsData, ContactMessage, UserProfile };
export { DEFAULT_ANALYTICS };

export interface SiteContent {
  homepage: {
    heroTagline: string;
    heroDescription: string;
    announcement?: string;
    copyrightText?: string;
    featuredVerticals: TechnicalVertical[];
    customStats?: {
      yearsExperience?: string;
      affiliation?: string;
      patentsFiled?: string;
      citations?: string;
    };
  };
  about: {
    bioHeadline: string;
    bioDescription: string;
    affiliations: string[];
    specializations: string[];
  };
}

export class FirebaseBackendService {
  private isInitialized = false;

  private canWriteAsVerifiedAdmin(): boolean {
    return Boolean(auth.currentUser && auth.currentUser.emailVerified);
  }

  private stripUndefined<T extends Record<string, any>>(obj: T): Partial<T> {
    const out: Record<string, any> = {};
    for (const [k, v] of Object.entries(obj)) {
      if (v === undefined) continue;
      if (Array.isArray(v)) {
        out[k] = v.filter((item) => item !== undefined);
      } else if (v !== null && typeof v === 'object' && !(v instanceof Date)) {
        out[k] = this.stripUndefined(v);
      } else {
        out[k] = v;
      }
    }
    return out as Partial<T>;
  }

  private sanitizeFirestoreImageUrl(url: unknown, maxLen: number, fallbackUrl?: string): string | undefined {
    if (typeof url !== 'string' || !url.trim()) return fallbackUrl;
    const trimmed = url.trim();
    if (trimmed.startsWith('data:image/') || trimmed.length > maxLen) {
      return fallbackUrl;
    }
    return trimmed;
  }

  private sanitizePublicationForFirestore(pub: Partial<Publication>): Record<string, any> {
    const clean: Record<string, any> = { ...pub };
    if (typeof clean.title === 'string') clean.title = clean.title.slice(0, 300);
    if (typeof clean.authors === 'string') clean.authors = clean.authors.slice(0, 400);
    if (typeof clean.journal === 'string') clean.journal = clean.journal.slice(0, 300);
    if (typeof clean.abstract === 'string') clean.abstract = clean.abstract.slice(0, 5000);
    if (typeof clean.url === 'string') clean.url = clean.url.slice(0, 500);
    if (typeof clean.doi === 'string') clean.doi = clean.doi.slice(0, 160);
    if (typeof clean.patentNo === 'string') clean.patentNo = clean.patentNo.slice(0, 160);
    if (typeof clean.confProc === 'string') clean.confProc = clean.confProc.slice(0, 200);
    if (typeof clean.userNotes === 'string') clean.userNotes = clean.userNotes.slice(0, 5000);
    if ('coverImage' in clean) {
      clean.coverImage = this.sanitizeFirestoreImageUrl(clean.coverImage, 500);
    }
    if (Array.isArray(clean.tags)) {
      clean.tags = clean.tags.slice(0, 20).map((t: unknown) => String(t).slice(0, 60));
    }
    return this.stripUndefined(clean);
  }

  private sanitizeBlogForFirestore(post: Partial<BlogPost>): Record<string, any> {
    const clean: Record<string, any> = { ...post };
    if (typeof clean.logCode === 'string') clean.logCode = clean.logCode.slice(0, 64);
    if (typeof clean.title === 'string') clean.title = clean.title.slice(0, 300);
    if (typeof clean.excerpt === 'string') clean.excerpt = clean.excerpt.slice(0, 1000);
    if (typeof clean.content === 'string') clean.content = clean.content.slice(0, 20000);
    if (typeof clean.date === 'string') clean.date = clean.date.slice(0, 64);
    if (typeof clean.readTime === 'string') clean.readTime = clean.readTime.slice(0, 40);
    if ('imageUrl' in clean) {
      clean.imageUrl = this.sanitizeFirestoreImageUrl(clean.imageUrl, 1000);
    }
    if ('coverImage' in clean) {
      clean.coverImage = this.sanitizeFirestoreImageUrl((clean as any).coverImage, 1000);
    }
    if (Array.isArray(clean.tags)) {
      clean.tags = clean.tags.slice(0, 20).map((t: unknown) => String(t).slice(0, 60));
    }
    return this.stripUndefined(clean);
  }

  private sanitizeGalleryForFirestore(item: Partial<GalleryItem>, requireImageUrl: boolean): Record<string, any> {
    const clean: Record<string, any> = { ...item };
    if (typeof clean.title === 'string') clean.title = clean.title.slice(0, 200);
    if (typeof clean.category === 'string') clean.category = clean.category.slice(0, 80);
    if (typeof clean.description === 'string') clean.description = clean.description.slice(0, 2000);
    if (typeof clean.figureNo === 'string') clean.figureNo = clean.figureNo.slice(0, 40);
    if (typeof clean.scaleBar === 'string') clean.scaleBar = clean.scaleBar.slice(0, 160);
    if (typeof clean.userNotes === 'string') clean.userNotes = clean.userNotes.slice(0, 5000);
    if ('imageUrl' in clean || requireImageUrl) {
      clean.imageUrl = this.sanitizeFirestoreImageUrl(
        clean.imageUrl,
        1000,
        requireImageUrl
          ? 'https://images.unsplash.com/photo-1507413245164-6160d8298b31?auto=format&fit=crop&q=80&w=800'
          : undefined
      );
    }
    return this.stripUndefined(clean);
  }

  /**
   * Seed Firestore collections when triggered by a verified admin
   */
  public async initializeDatabaseSeeds() {
    if (this.isInitialized || !this.canWriteAsVerifiedAdmin()) return;
    this.isInitialized = true;

    try {
      const profileDoc = await getDoc(doc(firestore, 'content', 'profile'));
      if (!profileDoc.exists()) {
        await setDoc(doc(firestore, 'content', 'profile'), MANOJ_KUMAR_PROFILE);
      }

      const homeDoc = await getDoc(doc(firestore, 'content', 'homepage'));
      if (!homeDoc.exists()) {
        await setDoc(doc(firestore, 'content', 'homepage'), {
          heroTagline: MANOJ_KUMAR_PROFILE.heroTagline,
          heroDescription: MANOJ_KUMAR_PROFILE.heroDescription,
          announcement: 'CSIR-IMMT Advanced Materials & Laser Cladding Facility: Open for Academic & Industrial Collaborations',
          copyrightText: 'CSIR-IMMT Laboratory Portfolio. All rights reserved.',
          featuredVerticals: MOCK_TECHNICAL_VERTICALS,
          customStats: MANOJ_KUMAR_PROFILE.stats
        });
      }

      const careerDoc = await getDoc(doc(firestore, 'content', 'career'));
      if (!careerDoc.exists()) {
        await setDoc(doc(firestore, 'content', 'career'), { items: MOCK_CAREER_JOURNEY });
      }

      const academicDoc = await getDoc(doc(firestore, 'content', 'academic'));
      if (!academicDoc.exists()) {
        await setDoc(doc(firestore, 'content', 'academic'), { items: MOCK_ACADEMIC_FOUNDATION });
      }

      const awardsDoc = await getDoc(doc(firestore, 'content', 'awards'));
      if (!awardsDoc.exists()) {
        await setDoc(doc(firestore, 'content', 'awards'), { items: MOCK_AWARDS });
      }

      const analyticsDoc = await getDoc(doc(firestore, 'analytics', 'overview'));
      if (!analyticsDoc.exists()) {
        await setDoc(doc(firestore, 'analytics', 'overview'), DEFAULT_ANALYTICS);
      }

      const settingsDoc = await getDoc(doc(firestore, 'settings', 'global'));
      if (!settingsDoc.exists()) {
        await setDoc(doc(firestore, 'settings', 'global'), DEFAULT_SETTINGS);
      }

      const pubSnap = await getDocs(query(collection(firestore, 'publications'), limit(5)));
      if (pubSnap.empty) {
        for (const pub of MOCK_PUBLICATIONS) {
          await setDoc(doc(firestore, 'publications', pub.id), pub);
        }
      }

      const blogSnap = await getDocs(query(collection(firestore, 'blog_posts'), limit(5)));
      if (blogSnap.empty) {
        for (const post of MOCK_BLOG_POSTS) {
          await setDoc(doc(firestore, 'blog_posts', post.id), post);
        }
      }

      const galSnap = await getDocs(query(collection(firestore, 'gallery_items'), limit(5)));
      if (galSnap.empty) {
        for (const item of MOCK_GALLERY) {
          await setDoc(doc(firestore, 'gallery_items', item.id), item);
        }
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'content/seed');
    }
  }

  // --- Quota-Efficient Public Snapshot Fetch (bounded getDoc/getDocs) ---

  public async fetchPublicSnapshot(): Promise<{
    profile?: UserProfile;
    homepage?: SiteContent['homepage'];
    career?: CareerMilestone[];
    academic?: AcademicDegree[];
    awards?: AwardItem[];
    publications?: Publication[];
    blogPosts?: BlogPost[];
    gallery?: GalleryItem[];
    analytics?: AnalyticsData;
    settings?: SystemSettings;
  }> {
    const out: {
      profile?: UserProfile;
      homepage?: SiteContent['homepage'];
      career?: CareerMilestone[];
      academic?: AcademicDegree[];
      awards?: AwardItem[];
      publications?: Publication[];
      blogPosts?: BlogPost[];
      gallery?: GalleryItem[];
      analytics?: AnalyticsData;
      settings?: SystemSettings;
    } = {};

    try {
      const [
        profileSnap,
        homeSnap,
        careerSnap,
        academicSnap,
        awardsSnap,
        analyticsSnap,
        settingsSnap,
        pubSnap,
        blogSnap,
        galSnap
      ] = await Promise.all([
        getDoc(doc(firestore, 'content', 'profile')).catch(() => null),
        getDoc(doc(firestore, 'content', 'homepage')).catch(() => null),
        getDoc(doc(firestore, 'content', 'career')).catch(() => null),
        getDoc(doc(firestore, 'content', 'academic')).catch(() => null),
        getDoc(doc(firestore, 'content', 'awards')).catch(() => null),
        getDoc(doc(firestore, 'analytics', 'overview')).catch(() => null),
        getDoc(doc(firestore, 'settings', 'global')).catch(() => null),
        getDocs(query(collection(firestore, 'publications'), limit(100))).catch(() => null),
        getDocs(query(collection(firestore, 'blog_posts'), limit(100))).catch(() => null),
        getDocs(query(collection(firestore, 'gallery_items'), limit(100))).catch(() => null)
      ]);

      if (profileSnap?.exists()) out.profile = profileSnap.data() as UserProfile;
      if (homeSnap?.exists()) out.homepage = homeSnap.data() as SiteContent['homepage'];
      if (careerSnap?.exists() && Array.isArray(careerSnap.data().items)) {
        out.career = careerSnap.data().items as CareerMilestone[];
      }
      if (academicSnap?.exists() && Array.isArray(academicSnap.data().items)) {
        out.academic = academicSnap.data().items as AcademicDegree[];
      }
      if (awardsSnap?.exists() && Array.isArray(awardsSnap.data().items)) {
        out.awards = awardsSnap.data().items as AwardItem[];
      }
      if (analyticsSnap?.exists()) out.analytics = analyticsSnap.data() as AnalyticsData;
      if (settingsSnap?.exists()) out.settings = settingsSnap.data() as SystemSettings;

      if (pubSnap && !pubSnap.empty) {
        const pubs: Publication[] = [];
        pubSnap.forEach((d) => pubs.push({ id: d.id, ...d.data() } as Publication));
        pubs.sort((a, b) => b.year - a.year);
        out.publications = pubs;
      }

      if (blogSnap && !blogSnap.empty) {
        const posts: BlogPost[] = [];
        blogSnap.forEach((d) => posts.push({ id: d.id, ...d.data() } as BlogPost));
        out.blogPosts = posts;
      }

      if (galSnap && !galSnap.empty) {
        const items: GalleryItem[] = [];
        galSnap.forEach((d) => items.push({ id: d.id, ...d.data() } as GalleryItem));
        out.gallery = items;
      }
    } catch (err) {
      console.warn('Firestore public snapshot fetch notice:', err);
    }

    return out;
  }

  // --- Public Read Real-time Listeners (bounded) ---

  public subscribeProfile(callback: (profile: UserProfile) => void) {
    const path = 'content/profile';
    return onSnapshot(
      doc(firestore, 'content', 'profile'),
      (snap) => {
        if (snap.exists()) {
          callback(snap.data() as UserProfile);
        }
      },
      (err) => {
        if (auth.currentUser) {
          handleFirestoreError(err, OperationType.GET, path);
        } else {
          console.warn('Firestore profile listener notice:', err.message);
        }
      }
    );
  }

  public subscribeHomePage(callback: (data: SiteContent['homepage']) => void) {
    const path = 'content/homepage';
    return onSnapshot(
      doc(firestore, 'content', 'homepage'),
      (snap) => {
        if (snap.exists()) {
          callback(snap.data() as SiteContent['homepage']);
        }
      },
      (err) => {
        if (auth.currentUser) {
          handleFirestoreError(err, OperationType.GET, path);
        } else {
          console.warn('Firestore homepage listener notice:', err.message);
        }
      }
    );
  }

  public subscribeCareer(callback: (items: CareerMilestone[]) => void) {
    const path = 'content/career';
    return onSnapshot(
      doc(firestore, 'content', 'career'),
      (snap) => {
        if (snap.exists() && Array.isArray(snap.data().items)) {
          callback(snap.data().items as CareerMilestone[]);
        }
      },
      (err) => {
        if (auth.currentUser) {
          handleFirestoreError(err, OperationType.GET, path);
        } else {
          console.warn('Firestore career listener notice:', err.message);
        }
      }
    );
  }

  public subscribeAcademic(callback: (items: AcademicDegree[]) => void) {
    const path = 'content/academic';
    return onSnapshot(
      doc(firestore, 'content', 'academic'),
      (snap) => {
        if (snap.exists() && Array.isArray(snap.data().items)) {
          callback(snap.data().items as AcademicDegree[]);
        }
      },
      (err) => {
        if (auth.currentUser) {
          handleFirestoreError(err, OperationType.GET, path);
        } else {
          console.warn('Firestore academic listener notice:', err.message);
        }
      }
    );
  }

  public subscribeAwards(callback: (items: AwardItem[]) => void) {
    const path = 'content/awards';
    return onSnapshot(
      doc(firestore, 'content', 'awards'),
      (snap) => {
        if (snap.exists() && Array.isArray(snap.data().items)) {
          callback(snap.data().items as AwardItem[]);
        }
      },
      (err) => {
        if (auth.currentUser) {
          handleFirestoreError(err, OperationType.GET, path);
        } else {
          console.warn('Firestore awards listener notice:', err.message);
        }
      }
    );
  }

  public subscribePublications(callback: (pubs: Publication[]) => void) {
    const path = 'publications';
    const q = query(collection(firestore, path), limit(100));
    return onSnapshot(
      q,
      (snap) => {
        const pubs: Publication[] = [];
        snap.forEach((docSnap) => {
          pubs.push({ id: docSnap.id, ...docSnap.data() } as Publication);
        });
        pubs.sort((a, b) => b.year - a.year);
        callback(pubs);
      },
      (err) => {
        if (auth.currentUser) {
          handleFirestoreError(err, OperationType.LIST, path);
        } else {
          console.warn('Firestore publications listener notice:', err.message);
        }
      }
    );
  }

  public subscribeBlogPosts(callback: (posts: BlogPost[]) => void) {
    const path = 'blog_posts';
    const q = query(collection(firestore, path), limit(100));
    return onSnapshot(
      q,
      (snap) => {
        const posts: BlogPost[] = [];
        snap.forEach((docSnap) => {
          posts.push({ id: docSnap.id, ...docSnap.data() } as BlogPost);
        });
        callback(posts);
      },
      (err) => {
        if (auth.currentUser) {
          handleFirestoreError(err, OperationType.LIST, path);
        } else {
          console.warn('Firestore blog_posts listener notice:', err.message);
        }
      }
    );
  }

  public subscribeGallery(callback: (items: GalleryItem[]) => void) {
    const path = 'gallery_items';
    const q = query(collection(firestore, path), limit(100));
    return onSnapshot(
      q,
      (snap) => {
        const items: GalleryItem[] = [];
        snap.forEach((docSnap) => {
          items.push({ id: docSnap.id, ...docSnap.data() } as GalleryItem);
        });
        callback(items);
      },
      (err) => {
        if (auth.currentUser) {
          handleFirestoreError(err, OperationType.LIST, path);
        } else {
          console.warn('Firestore gallery_items listener notice:', err.message);
        }
      }
    );
  }

  public subscribeAnalytics(callback: (analytics: AnalyticsData) => void) {
    const path = 'analytics/overview';
    return onSnapshot(
      doc(firestore, 'analytics', 'overview'),
      (snap) => {
        if (snap.exists()) {
          callback(snap.data() as AnalyticsData);
        }
      },
      (err) => {
        if (auth.currentUser) {
          handleFirestoreError(err, OperationType.GET, path);
        } else {
          console.warn('Firestore analytics listener notice:', err.message);
        }
      }
    );
  }

  public subscribeSettings(callback: (settings: SystemSettings) => void) {
    const path = 'settings/global';
    return onSnapshot(
      doc(firestore, 'settings', 'global'),
      (snap) => {
        if (snap.exists()) {
          callback(snap.data() as SystemSettings);
        }
      },
      (err) => {
        if (auth.currentUser) {
          handleFirestoreError(err, OperationType.GET, path);
        } else {
          console.warn('Firestore settings listener notice:', err.message);
        }
      }
    );
  }

  // --- Admin-Scoped Real-time Listeners (ONLY invoke when verified Admin is signed in) ---

  private handleListenerError(err: any, op: OperationType, path: string) {
    const code = err?.code || '';
    const msg = err?.message || String(err || '');
    if (code === 'unavailable' || msg.includes('offline') || msg.includes('Could not reach Cloud Firestore backend')) {
      console.warn(`Firestore listener offline notice (${path}):`, msg);
      return;
    }
    handleFirestoreError(err, op, path);
  }

  public subscribeMessages(callback: (messages: ContactMessage[]) => void) {
    const path = 'messages';
    const q = query(collection(firestore, path), limit(100));
    return onSnapshot(
      q,
      (snap) => {
        const msgs: ContactMessage[] = [];
        snap.forEach((docSnap) => {
          msgs.push({ id: docSnap.id, ...docSnap.data() } as ContactMessage);
        });
        msgs.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
        callback(msgs);
      },
      (err) => this.handleListenerError(err, OperationType.LIST, path)
    );
  }

  public subscribeSubscribers(callback: (subs: NewsletterSubscriber[]) => void) {
    const path = 'subscribers';
    const q = query(collection(firestore, path), limit(200));
    return onSnapshot(
      q,
      (snap) => {
        const subs: NewsletterSubscriber[] = [];
        snap.forEach((docSnap) => {
          subs.push({ id: docSnap.id, ...docSnap.data() } as NewsletterSubscriber);
        });
        callback(subs);
      },
      (err) => this.handleListenerError(err, OperationType.LIST, path)
    );
  }

  public subscribeSubmissions(callback: (subs: ResearcherSubmission[]) => void) {
    const path = 'submissions';
    const q = query(collection(firestore, path), limit(100));
    return onSnapshot(
      q,
      (snap) => {
        const list: ResearcherSubmission[] = [];
        snap.forEach((docSnap) => {
          list.push({ id: docSnap.id, ...docSnap.data() } as ResearcherSubmission);
        });
        callback(list);
      },
      (err) => this.handleListenerError(err, OperationType.LIST, path)
    );
  }

  public subscribeTasks(callback: (tasks: TaskReminder[]) => void) {
    const path = 'tasks';
    const q = query(collection(firestore, path), limit(100));
    return onSnapshot(
      q,
      (snap) => {
        const list: TaskReminder[] = [];
        snap.forEach((docSnap) => {
          list.push({ id: docSnap.id, ...docSnap.data() } as TaskReminder);
        });
        callback(list);
      },
      (err) => this.handleListenerError(err, OperationType.LIST, path)
    );
  }

  public subscribeSessions(callback: (sessions: ActiveSession[]) => void) {
    const path = 'sessions';
    const q = query(collection(firestore, path), limit(50));
    return onSnapshot(
      q,
      (snap) => {
        const list: ActiveSession[] = [];
        snap.forEach((docSnap) => {
          list.push({ id: docSnap.id, ...docSnap.data() } as ActiveSession);
        });
        callback(list);
      },
      (err) => this.handleListenerError(err, OperationType.LIST, path)
    );
  }

  // --- Profile & Content Mutations ---

  public async updateProfile(partial: Partial<UserProfile>) {
    if (!this.canWriteAsVerifiedAdmin()) return;
    const path = 'content/profile';
    try {
      const cleanProfile = this.stripUndefined({
        ...partial,
        avatarUrl: this.sanitizeFirestoreImageUrl(partial.avatarUrl, 2000)
      });
      await setDoc(doc(firestore, 'content', 'profile'), cleanProfile, { merge: true });
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, path);
    }
  }

  public async updateHomePage(partial: Partial<SiteContent['homepage']>) {
    if (!this.canWriteAsVerifiedAdmin()) return;
    const path = 'content/homepage';
    try {
      await setDoc(doc(firestore, 'content', 'homepage'), partial, { merge: true });
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, path);
    }
  }

  public async saveCareerMilestones(items: CareerMilestone[]) {
    if (!this.canWriteAsVerifiedAdmin()) return;
    const path = 'content/career';
    try {
      await setDoc(doc(firestore, 'content', 'career'), { items });
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, path);
    }
  }

  public async saveAcademicFoundation(items: AcademicDegree[]) {
    if (!this.canWriteAsVerifiedAdmin()) return;
    const path = 'content/academic';
    try {
      await setDoc(doc(firestore, 'content', 'academic'), { items });
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, path);
    }
  }

  public async saveAwards(items: AwardItem[]) {
    if (!this.canWriteAsVerifiedAdmin()) return;
    const path = 'content/awards';
    try {
      await setDoc(doc(firestore, 'content', 'awards'), { items });
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, path);
    }
  }

  // --- Publications CRUD ---

  public async addPublication(publication: Omit<Publication, 'id'> & { id?: string }) {
    const id = publication.id || `pub-${Date.now()}`;
    const pubWithId: Publication = { ...publication, id };
    if (!this.canWriteAsVerifiedAdmin()) return pubWithId;
    const path = `publications/${id}`;
    try {
      await setDoc(doc(firestore, 'publications', id), this.sanitizePublicationForFirestore(pubWithId));
      return pubWithId;
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, path);
    }
  }

  public async updatePublication(id: string, partial: Partial<Publication>) {
    if (!this.canWriteAsVerifiedAdmin()) return;
    const path = `publications/${id}`;
    try {
      await updateDoc(doc(firestore, 'publications', id), this.sanitizePublicationForFirestore(partial));
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  }

  public async deletePublication(id: string) {
    if (!this.canWriteAsVerifiedAdmin()) return;
    const path = `publications/${id}`;
    try {
      await deleteDoc(doc(firestore, 'publications', id));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, path);
    }
  }

  // --- Blog Posts CRUD ---

  public async addBlogPost(post: Omit<BlogPost, 'id'> & { id?: string }) {
    const id = post.id || `blog-${Date.now()}`;
    const postWithId: BlogPost = { ...post, id };
    if (!this.canWriteAsVerifiedAdmin()) return postWithId;
    const path = `blog_posts/${id}`;
    try {
      await setDoc(doc(firestore, 'blog_posts', id), this.sanitizeBlogForFirestore(postWithId));
      return postWithId;
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, path);
    }
  }

  public async updateBlogPost(id: string, partial: Partial<BlogPost>) {
    if (!this.canWriteAsVerifiedAdmin()) return;
    const path = `blog_posts/${id}`;
    try {
      await updateDoc(doc(firestore, 'blog_posts', id), this.sanitizeBlogForFirestore(partial));
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  }

  public async deleteBlogPost(id: string) {
    if (!this.canWriteAsVerifiedAdmin()) return;
    const path = `blog_posts/${id}`;
    try {
      await deleteDoc(doc(firestore, 'blog_posts', id));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, path);
    }
  }

  // --- Gallery Items CRUD ---

  public async addGalleryItem(item: Omit<GalleryItem, 'id'> & { id?: string }) {
    const id = item.id || `gal-${Date.now()}`;
    const itemWithId: GalleryItem = { ...item, id };
    if (!this.canWriteAsVerifiedAdmin()) return itemWithId;
    const path = `gallery_items/${id}`;
    try {
      await setDoc(doc(firestore, 'gallery_items', id), this.sanitizeGalleryForFirestore(itemWithId, true));
      return itemWithId;
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, path);
    }
  }

  public async updateGalleryItem(id: string, partial: Partial<GalleryItem>) {
    if (!this.canWriteAsVerifiedAdmin()) return;
    const path = `gallery_items/${id}`;
    try {
      await updateDoc(doc(firestore, 'gallery_items', id), this.sanitizeGalleryForFirestore(partial, false));
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  }

  public async deleteGalleryItem(id: string) {
    if (!this.canWriteAsVerifiedAdmin()) return;
    const path = `gallery_items/${id}`;
    try {
      await deleteDoc(doc(firestore, 'gallery_items', id));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, path);
    }
  }

  // --- Analytics & Settings Updates ---

  public async updateAnalytics(partial: Partial<AnalyticsData>) {
    if (!this.canWriteAsVerifiedAdmin()) return;
    const path = 'analytics/overview';
    try {
      await setDoc(doc(firestore, 'analytics', 'overview'), partial, { merge: true });
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, path);
    }
  }

  public async updateSettings(partial: Partial<SystemSettings>) {
    if (!this.canWriteAsVerifiedAdmin()) return;
    const path = 'settings/global';
    try {
      await setDoc(doc(firestore, 'settings', 'global'), partial, { merge: true });
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, path);
    }
  }

  // --- Contact Messages ---

  public async sendContactMessage(msg: Omit<ContactMessage, 'id' | 'createdAt' | 'status'>) {
    const id = `msg-${Date.now()}`;
    const newMsg = {
      name: String(msg.name || 'Researcher').slice(0, 120),
      email: String(msg.email || '').slice(0, 180),
      organization: String(msg.organization || msg.senderRole || '').slice(0, 200),
      subject: String(msg.subject || 'Scientific Inquiry').slice(0, 240),
      message: String(msg.message || '').slice(0, 4000),
      senderRole: String(msg.senderRole || msg.organization || '').slice(0, 200),
      createdAt: new Date().toISOString(),
      status: 'UNREAD' as const
    };
    const path = `messages/${id}`;
    try {
      await setDoc(doc(firestore, 'messages', id), newMsg);
      return { id, ...newMsg };
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, path);
    }
  }

  public async updateMessageStatus(id: string, status: 'UNREAD' | 'REVIEWED' | 'ARCHIVED') {
    if (!this.canWriteAsVerifiedAdmin()) return;
    const path = `messages/${id}`;
    try {
      await updateDoc(doc(firestore, 'messages', id), { status });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  }

  public async deleteMessage(id: string) {
    if (!this.canWriteAsVerifiedAdmin()) return;
    const path = `messages/${id}`;
    try {
      await deleteDoc(doc(firestore, 'messages', id));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, path);
    }
  }

  // --- Newsletter Subscribers ---

  public async addSubscriber(sub: NewsletterSubscriber) {
    const path = `subscribers/${sub.id}`;
    try {
      await setDoc(doc(firestore, 'subscribers', sub.id), {
        id: sub.id,
        email: sub.email,
        subscribedAt: sub.subscribedAt,
        status: 'active'
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, path);
    }
  }

  public async deleteSubscriber(id: string) {
    if (!this.canWriteAsVerifiedAdmin()) return;
    const path = `subscribers/${id}`;
    try {
      await deleteDoc(doc(firestore, 'subscribers', id));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, path);
    }
  }

  // --- Researcher Submissions ---

  public async addSubmission(sub: ResearcherSubmission) {
    const path = `submissions/${sub.id}`;
    const cleanSub = this.stripUndefined({
      id: sub.id.slice(0, 128),
      researcher_name: sub.researcher_name.slice(0, 120),
      researcher_email: sub.researcher_email.slice(0, 180),
      affiliation: (sub.affiliation || 'Research Scholar').slice(0, 200),
      submission_type: sub.submission_type,
      title: sub.title.slice(0, 300),
      description: sub.description.slice(0, 4000),
      category: sub.category ? sub.category.slice(0, 80) : undefined,
      raw_payload: sub.raw_payload && typeof sub.raw_payload === 'object' ? sub.raw_payload : {},
      status: sub.status || 'pending',
      created_at: sub.created_at || new Date().toISOString()
    });
    try {
      await setDoc(doc(firestore, 'submissions', sub.id), cleanSub);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, path);
    }
  }

  public async reviewSubmission(id: string, status: 'approved' | 'rejected', notes: string, reviewedBy: string) {
    if (!this.canWriteAsVerifiedAdmin()) return;
    const path = `submissions/${id}`;
    try {
      await updateDoc(doc(firestore, 'submissions', id), {
        status,
        admin_review_notes: notes,
        reviewed_at: new Date().toISOString(),
        reviewed_by: reviewedBy
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  }

  // --- Tasks & Sessions ---

  public async addTask(task: TaskReminder) {
    if (!this.canWriteAsVerifiedAdmin()) return;
    const path = `tasks/${task.id}`;
    try {
      await setDoc(doc(firestore, 'tasks', task.id), task);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, path);
    }
  }

  public async updateTask(id: string, partial: Partial<TaskReminder>) {
    if (!this.canWriteAsVerifiedAdmin()) return;
    const path = `tasks/${id}`;
    try {
      await updateDoc(doc(firestore, 'tasks', id), partial);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  }

  public async deleteTask(id: string) {
    if (!this.canWriteAsVerifiedAdmin()) return;
    const path = `tasks/${id}`;
    try {
      await deleteDoc(doc(firestore, 'tasks', id));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, path);
    }
  }

  public async addSession(session: ActiveSession) {
    if (!this.canWriteAsVerifiedAdmin()) return;
    const path = `sessions/${session.id}`;
    try {
      await setDoc(doc(firestore, 'sessions', session.id), session);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, path);
    }
  }

  public async deleteSession(id: string) {
    if (!this.canWriteAsVerifiedAdmin()) return;
    const path = `sessions/${id}`;
    try {
      await deleteDoc(doc(firestore, 'sessions', id));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, path);
    }
  }

  // --- Audit Telemetry Log ---

  public async logTelemetry(
    event: string,
    type: 'auth' | 'sync' | 'security' | 'system' | 'analytics',
    status: 'success' | 'warning' | 'error' | 'info'
  ) {
    if (!this.canWriteAsVerifiedAdmin()) return;
    const id = `tel-${Date.now()}`;
    const path = `telemetry_logs/${id}`;
    try {
      await setDoc(doc(firestore, 'telemetry_logs', id), {
        event: event.slice(0, 500),
        type,
        status,
        timestamp: new Date().toISOString()
      });
    } catch (err) {
      console.warn('Could not record telemetry in Firestore:', err);
    }
  }
}

export const firebaseService = new FirebaseBackendService();
