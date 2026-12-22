import fs from 'fs';
import path from 'path';
import { DatabaseSync } from 'node:sqlite';
import {
  MANOJ_KUMAR_PROFILE,
  MOCK_HOMEPAGE_CONTENT,
  MOCK_TECHNICAL_VERTICALS,
  MOCK_PUBLICATIONS,
  MOCK_BLOG_POSTS,
  MOCK_CAREER_JOURNEY,
  MOCK_ACADEMIC_FOUNDATION,
  MOCK_AWARDS,
  MOCK_GALLERY,
  MOCK_ACTIVE_SESSIONS,
  MOCK_TASK_REMINDERS,
  DEFAULT_SETTINGS,
  MOCK_TELEMETRY,
  MOCK_ANALYTICS,
  MOCK_MESSAGES,
  MOCK_SUBSCRIBERS,
  MOCK_SUBMISSIONS
} from './mockData';

export interface StoredPublication {
  id: string;
  title: string;
  type: 'Journal' | 'Patent' | 'Conference' | string;
  year: number;
  doi?: string;
  patentNo?: string;
  confProc?: string;
  authors: string;
  journal: string;
  abstract: string;
  tags: string[];
  citations: number;
  url: string;
  coverImage?: string;
  isSavedOffline?: boolean;
  userNotes?: string;
}

export interface StoredGalleryItem {
  id: string;
  title: string;
  figureNo?: string;
  category: string;
  imageUrl: string;
  description: string;
  scaleBar?: string;
  userNotes?: string;
  isSavedOffline?: boolean;
}

export interface StoredSubscriber {
  id: string;
  email: string;
  subscribedAt: string;
  status: 'active' | 'unsubscribed';
}

export interface StoredSubmission {
  id: string;
  researcher_name: string;
  researcher_email: string;
  affiliation: string;
  submission_type: 'publication' | 'blog' | 'gallery' | 'collaboration' | 'dataset_request';
  title: string;
  description: string;
  category?: string;
  raw_payload: Record<string, any>;
  status: 'pending' | 'approved' | 'rejected';
  admin_review_notes?: string;
  created_at: string;
  reviewed_at?: string;
  reviewed_by?: string;
}

function safeJsonParse<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function escapeLike(val: string): string {
  return val.replace(/[\\%_]/g, '\\$&');
}

class SqliteStorageEngine {
  private db: DatabaseSync;
  private dbPath: string;
  private legacyJsonPath: string;

  constructor() {
    const dataDir = path.join(process.cwd(), 'data');
    fs.mkdirSync(dataDir, { recursive: true });
    this.dbPath = path.join(dataDir, 'portfolio.db');
    this.legacyJsonPath = path.join(process.cwd(), '.server-data.json');

    this.db = new DatabaseSync(this.dbPath);
    this.db.exec('PRAGMA journal_mode = WAL;');
    this.db.exec('PRAGMA synchronous = NORMAL;');
    this.db.exec('PRAGMA foreign_keys = ON;');

    this.initSchema();
    this.seedIfEmpty();
  }

  private initSchema(): void {
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS site_documents (
        key TEXT PRIMARY KEY,
        data TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS publications (
        id TEXT PRIMARY KEY,
        title TEXT NOT NULL,
        type TEXT NOT NULL,
        year INTEGER NOT NULL,
        doi TEXT DEFAULT '',
        patent_no TEXT DEFAULT '',
        conf_proc TEXT DEFAULT '',
        authors TEXT NOT NULL,
        journal TEXT NOT NULL,
        abstract TEXT NOT NULL,
        tags TEXT NOT NULL,
        citations INTEGER NOT NULL DEFAULT 0,
        url TEXT NOT NULL,
        cover_image TEXT DEFAULT '',
        is_saved_offline INTEGER NOT NULL DEFAULT 0,
        user_notes TEXT NOT NULL DEFAULT '',
        sort_order INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS blog_posts (
        id TEXT PRIMARY KEY,
        log_code TEXT NOT NULL,
        title TEXT NOT NULL,
        excerpt TEXT NOT NULL,
        content TEXT NOT NULL,
        date TEXT NOT NULL,
        status TEXT NOT NULL,
        read_time TEXT NOT NULL,
        tags TEXT NOT NULL,
        image_url TEXT DEFAULT '',
        is_featured INTEGER NOT NULL DEFAULT 0,
        is_saved_offline INTEGER NOT NULL DEFAULT 0,
        likes_count INTEGER NOT NULL DEFAULT 0,
        liked_by TEXT NOT NULL,
        comments TEXT NOT NULL,
        sort_order INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS gallery_items (
        id TEXT PRIMARY KEY,
        title TEXT NOT NULL,
        figure_no TEXT DEFAULT '',
        category TEXT NOT NULL,
        image_url TEXT NOT NULL,
        description TEXT NOT NULL,
        scale_bar TEXT DEFAULT '',
        user_notes TEXT NOT NULL DEFAULT '',
        is_saved_offline INTEGER NOT NULL DEFAULT 0,
        sort_order INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS tasks (
        id TEXT PRIMARY KEY,
        title TEXT NOT NULL,
        category TEXT NOT NULL,
        due_time TEXT NOT NULL,
        priority TEXT NOT NULL,
        completed INTEGER NOT NULL DEFAULT 0,
        encrypted_payload TEXT DEFAULT '',
        created_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS messages (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        email TEXT NOT NULL,
        organization TEXT DEFAULT '',
        subject TEXT NOT NULL,
        message TEXT NOT NULL,
        sender_role TEXT DEFAULT '',
        status TEXT NOT NULL DEFAULT 'UNREAD',
        created_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS sessions (
        id TEXT PRIMARY KEY,
        device TEXT NOT NULL,
        ip TEXT NOT NULL,
        location TEXT NOT NULL,
        authorized_at TEXT NOT NULL,
        is_current INTEGER NOT NULL DEFAULT 0,
        status TEXT NOT NULL DEFAULT 'active',
        created_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS subscribers (
        id TEXT PRIMARY KEY,
        email TEXT UNIQUE NOT NULL,
        subscribed_at TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'active'
      );

      CREATE TABLE IF NOT EXISTS submissions (
        id TEXT PRIMARY KEY,
        researcher_name TEXT NOT NULL,
        researcher_email TEXT NOT NULL,
        affiliation TEXT NOT NULL,
        submission_type TEXT NOT NULL,
        title TEXT NOT NULL,
        description TEXT NOT NULL,
        category TEXT DEFAULT '',
        raw_payload TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'pending',
        admin_review_notes TEXT DEFAULT '',
        created_at TEXT NOT NULL,
        reviewed_at TEXT DEFAULT '',
        reviewed_by TEXT DEFAULT ''
      );

      CREATE TABLE IF NOT EXISTS telemetry_logs (
        id TEXT PRIMARY KEY,
        timestamp TEXT NOT NULL,
        event TEXT NOT NULL,
        type TEXT NOT NULL,
        status TEXT NOT NULL
      );
    `);
  }

  private seedIfEmpty(): void {
    const existingCountRow = this.db.prepare('SELECT COUNT(*) as cnt FROM site_documents').get() as { cnt: number };
    if (existingCountRow && existingCountRow.cnt > 0) {
      // Ensure new subscribers/submissions tables are seeded if empty
      const subRow = this.db.prepare('SELECT COUNT(*) as cnt FROM subscribers').get() as { cnt: number };
      if (!subRow || subRow.cnt === 0) {
        const insertSub = this.db.prepare('INSERT OR IGNORE INTO subscribers (id, email, subscribed_at, status) VALUES (?, ?, ?, ?)');
        for (const s of MOCK_SUBSCRIBERS) {
          insertSub.run(s.id, s.email, s.subscribedAt, s.status);
        }
      }
      return;
    }

    let legacy: any = null;
    try {
      if (fs.existsSync(this.legacyJsonPath)) {
        legacy = JSON.parse(fs.readFileSync(this.legacyJsonPath, 'utf-8'));
      }
    } catch {
      legacy = null;
    }

    const profile = {
      ...MANOJ_KUMAR_PROFILE,
      ...(legacy?.profile || {}),
      stats: { ...MANOJ_KUMAR_PROFILE.stats, ...(legacy?.profile?.stats || {}) },
      links: { ...MANOJ_KUMAR_PROFILE.links, ...(legacy?.profile?.links || {}) },
      contact: { ...MANOJ_KUMAR_PROFILE.contact, ...(legacy?.profile?.contact || {}) },
      affiliations: Array.isArray(legacy?.profile?.affiliations) && legacy.profile.affiliations.length > 0
        ? legacy.profile.affiliations
        : MANOJ_KUMAR_PROFILE.affiliations,
      researchExpertise: Array.isArray(legacy?.profile?.researchExpertise) && legacy.profile.researchExpertise.length > 0
        ? legacy.profile.researchExpertise
        : MANOJ_KUMAR_PROFILE.researchExpertise
    };

    const homepage = {
      ...MOCK_HOMEPAGE_CONTENT,
      ...(legacy?.homepageContent || {})
    };

    const analytics = {
      ...MOCK_ANALYTICS,
      ...(legacy?.analytics || {}),
      annualOutputs: { ...MOCK_ANALYTICS.annualOutputs, ...(legacy?.analytics?.annualOutputs || {}) }
    };

    const settings = { ...DEFAULT_SETTINGS, ...(legacy?.settings || {}) };
    const verticals = Array.isArray(legacy?.technicalVerticals) && legacy.technicalVerticals.length > 0 ? legacy.technicalVerticals : MOCK_TECHNICAL_VERTICALS;
    const career = Array.isArray(legacy?.careerJourney) && legacy.careerJourney.length > 0 ? legacy.careerJourney : MOCK_CAREER_JOURNEY;
    const academic = Array.isArray(legacy?.academicFoundation) && legacy.academicFoundation.length > 0 ? legacy.academicFoundation : MOCK_ACADEMIC_FOUNDATION;
    const awards = Array.isArray(legacy?.awards) && legacy.awards.length > 0 ? legacy.awards : MOCK_AWARDS;

    const pubs = Array.isArray(legacy?.publications) && legacy.publications.length > 0 ? legacy.publications : MOCK_PUBLICATIONS;
    const blogs = Array.isArray(legacy?.blogPosts) && legacy.blogPosts.length > 0 ? legacy.blogPosts : MOCK_BLOG_POSTS;
    const gallery = Array.isArray(legacy?.gallery) && legacy.gallery.length > 0 ? legacy.gallery : MOCK_GALLERY;
    const tasks = Array.isArray(legacy?.tasks) && legacy.tasks.length > 0 ? legacy.tasks : MOCK_TASK_REMINDERS;
    const sessions = Array.isArray(legacy?.sessions) && legacy.sessions.length > 0 ? legacy.sessions : MOCK_ACTIVE_SESSIONS;
    const messages = Array.isArray(legacy?.messages) && legacy.messages.length > 0 ? legacy.messages : MOCK_MESSAGES;
    const telemetry = Array.isArray(legacy?.telemetry) && legacy.telemetry.length > 0 ? legacy.telemetry : MOCK_TELEMETRY;

    this.populateAllData({
      profile,
      homepage,
      verticals,
      career,
      academic,
      awards,
      analytics,
      settings,
      pubs,
      blogs,
      gallery,
      tasks,
      sessions,
      messages,
      subscribers: MOCK_SUBSCRIBERS,
      submissions: MOCK_SUBMISSIONS,
      telemetry
    });
  }

  private populateAllData(payload: {
    profile: any;
    homepage: any;
    verticals: any[];
    career: any[];
    academic: any[];
    awards: any[];
    analytics: any;
    settings: any;
    pubs: any[];
    blogs: any[];
    gallery: any[];
    tasks: any[];
    sessions: any[];
    messages: any[];
    subscribers: any[];
    submissions: any[];
    telemetry: any[];
  }, manageTransaction: boolean = true): void {
    const now = new Date().toISOString();
    if (manageTransaction) {
      this.db.exec('BEGIN');
    }
    try {
      const upsertDoc = this.db.prepare('INSERT OR REPLACE INTO site_documents (key, data, updated_at) VALUES (?, ?, ?)');
      upsertDoc.run('profile', JSON.stringify(payload.profile), now);
      upsertDoc.run('homepage', JSON.stringify(payload.homepage), now);
      upsertDoc.run('technical_verticals', JSON.stringify(payload.verticals), now);
      upsertDoc.run('career_journey', JSON.stringify(payload.career), now);
      upsertDoc.run('academic_foundation', JSON.stringify(payload.academic), now);
      upsertDoc.run('awards', JSON.stringify(payload.awards), now);
      upsertDoc.run('analytics', JSON.stringify(payload.analytics), now);
      upsertDoc.run('settings', JSON.stringify(payload.settings), now);

      const insertPub = this.db.prepare(`
        INSERT OR REPLACE INTO publications
        (id, title, type, year, doi, patent_no, conf_proc, authors, journal, abstract, tags, citations, url, cover_image, is_saved_offline, user_notes, sort_order, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);
      payload.pubs.forEach((p, idx) => {
        insertPub.run(
          String(p.id || `pub-${idx + 1}`),
          String(p.title || 'Untitled Publication'),
          String(p.type || 'Journal'),
          Number(p.year || new Date().getFullYear()),
          String(p.doi || ''),
          String(p.patentNo || ''),
          String(p.confProc || ''),
          String(p.authors || 'Dr. Manoj Kumar'),
          String(p.journal || 'Materials Research'),
          String(p.abstract || ''),
          JSON.stringify(Array.isArray(p.tags) ? p.tags : []),
          Number(p.citations || 0),
          String(p.url || 'https://doi.org'),
          String(p.coverImage || ''),
          p.isSavedOffline ? 1 : 0,
          String(p.userNotes || ''),
          idx,
          now
        );
      });

      const insertBlog = this.db.prepare(`
        INSERT OR REPLACE INTO blog_posts
        (id, log_code, title, excerpt, content, date, status, read_time, tags, image_url, is_featured, is_saved_offline, likes_count, liked_by, comments, sort_order, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);
      payload.blogs.forEach((b, idx) => {
        insertBlog.run(
          String(b.id || `blog-${idx + 1}`),
          String(b.logCode || `LOG_${100 + idx}_IMMT`),
          String(b.title || 'Untitled Log'),
          String(b.excerpt || ''),
          String(b.content || ''),
          String(b.date || 'MAR 2024'),
          String(b.status || 'PUBLISHED'),
          String(b.readTime || '10 MIN'),
          JSON.stringify(Array.isArray(b.tags) ? b.tags : []),
          String(b.imageUrl || b.coverImage || ''),
          b.isFeatured ? 1 : 0,
          b.isSavedOffline ? 1 : 0,
          Number(b.likesCount || 0),
          JSON.stringify(Array.isArray(b.likedBy) ? b.likedBy : []),
          JSON.stringify(Array.isArray(b.comments) ? b.comments : []),
          idx,
          now
        );
      });

      const insertGallery = this.db.prepare(`
        INSERT OR REPLACE INTO gallery_items
        (id, title, figure_no, category, image_url, description, scale_bar, user_notes, is_saved_offline, sort_order, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);
      payload.gallery.forEach((g, idx) => {
        insertGallery.run(
          String(g.id || `gal-${idx + 1}`),
          String(g.title || 'Micrograph'),
          String(g.figureNo || `FIG ${idx + 1}`),
          String(g.category || 'Cladding'),
          String(g.imageUrl || ''),
          String(g.description || ''),
          String(g.scaleBar || ''),
          String(g.userNotes || ''),
          g.isSavedOffline ? 1 : 0,
          idx,
          now
        );
      });

      const insertTask = this.db.prepare(`
        INSERT OR REPLACE INTO tasks (id, title, category, due_time, priority, completed, encrypted_payload, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `);
      payload.tasks.forEach((t, idx) => {
        insertTask.run(
          String(t.id || `task-${idx + 1}`),
          String(t.title || 'Lab Task'),
          String(t.category || 'Research'),
          String(t.dueTime || 'Tomorrow'),
          String(t.priority || 'Medium'),
          t.completed ? 1 : 0,
          String(t.encryptedPayload || ''),
          now
        );
      });

      const insertMsg = this.db.prepare(`
        INSERT OR REPLACE INTO messages (id, name, email, organization, subject, message, sender_role, status, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);
      payload.messages.forEach((m, idx) => {
        const rawStatus = String(m.status || 'UNREAD').toUpperCase();
        const status = rawStatus === 'REVIEWED' || rawStatus === 'ARCHIVED' ? rawStatus : 'UNREAD';
        insertMsg.run(
          String(m.id || `msg-${idx + 1}`),
          String(m.name || 'Researcher'),
          String(m.email || ''),
          String(m.organization || m.senderRole || ''),
          String(m.subject || 'Scientific Inquiry'),
          String(m.message || ''),
          String(m.senderRole || m.organization || ''),
          status,
          String(m.createdAt || m.timestamp || now)
        );
      });

      const insertSession = this.db.prepare(`
        INSERT OR REPLACE INTO sessions (id, device, ip, location, authorized_at, is_current, status, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `);
      payload.sessions.forEach((s, idx) => {
        insertSession.run(
          String(s.id || `sess-${idx + 1}`),
          String(s.device || 'Browser Session'),
          String(s.ip || '127.0.0.1'),
          String(s.location || 'Bhubaneswar, IN'),
          String(s.authorizedAt || 'Just now'),
          s.isCurrent ? 1 : 0,
          String(s.status || 'active'),
          now
        );
      });

      const insertSubscriber = this.db.prepare(`
        INSERT OR REPLACE INTO subscribers (id, email, subscribed_at, status)
        VALUES (?, ?, ?, ?)
      `);
      payload.subscribers.forEach((s, idx) => {
        insertSubscriber.run(
          String(s.id || `sub-${idx + 1}`),
          String(s.email).toLowerCase(),
          String(s.subscribedAt || now),
          String(s.status || 'active')
        );
      });

      const insertSubmission = this.db.prepare(`
        INSERT OR REPLACE INTO submissions
        (id, researcher_name, researcher_email, affiliation, submission_type, title, description, category, raw_payload, status, admin_review_notes, created_at, reviewed_at, reviewed_by)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);
      payload.submissions.forEach((sub, idx) => {
        insertSubmission.run(
          String(sub.id || `rsub-${idx + 1}`),
          String(sub.researcher_name || ''),
          String(sub.researcher_email || ''),
          String(sub.affiliation || ''),
          String(sub.submission_type || 'publication'),
          String(sub.title || ''),
          String(sub.description || ''),
          String(sub.category || ''),
          JSON.stringify(sub.raw_payload || {}),
          String(sub.status || 'pending'),
          String(sub.admin_review_notes || ''),
          String(sub.created_at || now),
          String(sub.reviewed_at || ''),
          String(sub.reviewed_by || '')
        );
      });

      const insertTelemetry = this.db.prepare(`
        INSERT OR REPLACE INTO telemetry_logs (id, timestamp, event, type, status)
        VALUES (?, ?, ?, ?, ?)
      `);
      payload.telemetry.forEach((t, idx) => {
        insertTelemetry.run(
          String(t.id || `tel-${idx + 1}`),
          String(t.timestamp || now),
          String(t.event || ''),
          String(t.type || 'system'),
          String(t.status || 'info')
        );
      });

      if (manageTransaction) {
        this.db.exec('COMMIT');
      }
    } catch (err) {
      if (manageTransaction) {
        try {
          this.db.exec('ROLLBACK');
        } catch {
          // ignore rollback error
        }
      }
      throw err;
    }
  }

  private getDoc<T>(key: string, fallback: T): T {
    const row = this.db.prepare('SELECT data FROM site_documents WHERE key = ?').get(key) as { data: string } | undefined;
    return safeJsonParse<T>(row?.data, fallback);
  }

  private setDoc(key: string, data: unknown): void {
    const now = new Date().toISOString();
    this.db.prepare('INSERT OR REPLACE INTO site_documents (key, data, updated_at) VALUES (?, ?, ?)').run(key, JSON.stringify(data), now);
  }

  private mapPublication(row: any): StoredPublication {
    return {
      id: row.id,
      title: row.title,
      type: row.type,
      year: Number(row.year),
      doi: row.doi || undefined,
      patentNo: row.patent_no || undefined,
      confProc: row.conf_proc || undefined,
      authors: row.authors,
      journal: row.journal,
      abstract: row.abstract,
      tags: safeJsonParse<string[]>(row.tags, []),
      citations: Number(row.citations || 0),
      url: row.url,
      coverImage: row.cover_image || undefined,
      isSavedOffline: Boolean(row.is_saved_offline),
      userNotes: row.user_notes || ''
    };
  }

  private mapBlogPost(row: any) {
    return {
      id: row.id,
      logCode: row.log_code,
      title: row.title,
      excerpt: row.excerpt,
      content: row.content,
      date: row.date,
      status: row.status,
      readTime: row.read_time,
      tags: safeJsonParse<string[]>(row.tags, []),
      imageUrl: row.image_url || undefined,
      isFeatured: Boolean(row.is_featured),
      isSavedOffline: Boolean(row.is_saved_offline),
      likesCount: Number(row.likes_count || 0),
      likedBy: safeJsonParse<string[]>(row.liked_by, []),
      comments: safeJsonParse<any[]>(row.comments, [])
    };
  }

  private mapGalleryItem(row: any): StoredGalleryItem {
    return {
      id: row.id,
      title: row.title,
      figureNo: row.figure_no || undefined,
      category: row.category,
      imageUrl: row.image_url,
      description: row.description,
      scaleBar: row.scale_bar || undefined,
      userNotes: row.user_notes || '',
      isSavedOffline: Boolean(row.is_saved_offline)
    };
  }

  private mapTask(row: any) {
    return {
      id: row.id,
      title: row.title,
      category: row.category,
      dueTime: row.due_time,
      priority: row.priority,
      completed: Boolean(row.completed),
      encryptedPayload: row.encrypted_payload || ''
    };
  }

  private mapMessage(row: any) {
    return {
      id: row.id,
      name: row.name,
      email: row.email,
      organization: row.organization || '',
      subject: row.subject,
      message: row.message,
      senderRole: row.sender_role || row.organization || '',
      status: row.status as 'UNREAD' | 'REVIEWED' | 'ARCHIVED',
      createdAt: row.created_at
    };
  }

  private mapSession(row: any) {
    return {
      id: row.id,
      device: row.device,
      ip: row.ip,
      location: row.location,
      authorizedAt: row.authorized_at,
      isCurrent: Boolean(row.is_current),
      status: row.status as 'active' | 'idle' | 'terminated'
    };
  }

  private mapSubscriber(row: any): StoredSubscriber {
    return {
      id: row.id,
      email: row.email,
      subscribedAt: row.subscribed_at,
      status: row.status === 'unsubscribed' ? 'unsubscribed' : 'active'
    };
  }

  private mapSubmission(row: any): StoredSubmission {
    return {
      id: row.id,
      researcher_name: row.researcher_name,
      researcher_email: row.researcher_email,
      affiliation: row.affiliation,
      submission_type: row.submission_type,
      title: row.title,
      description: row.description,
      category: row.category || undefined,
      raw_payload: safeJsonParse<Record<string, any>>(row.raw_payload, {}),
      status: row.status,
      admin_review_notes: row.admin_review_notes || undefined,
      created_at: row.created_at,
      reviewed_at: row.reviewed_at || undefined,
      reviewed_by: row.reviewed_by || undefined
    };
  }

  // --- Database Health & Diagnostics ---
  public getHealth() {
    let sizeBytes = 0;
    try {
      sizeBytes = fs.statSync(this.dbPath).size;
    } catch {
      sizeBytes = 0;
    }

    const countOf = (table: string) => {
      const r = this.db.prepare(`SELECT COUNT(*) as cnt FROM ${table}`).get() as { cnt: number };
      return r?.cnt || 0;
    };

    return {
      status: 'ok',
      engine: 'SQLite (node:sqlite DatabaseSync)',
      dbPath: 'data/portfolio.db',
      dbSizeBytes: sizeBytes,
      tables: {
        site_documents: countOf('site_documents'),
        publications: countOf('publications'),
        blog_posts: countOf('blog_posts'),
        gallery_items: countOf('gallery_items'),
        tasks: countOf('tasks'),
        messages: countOf('messages'),
        sessions: countOf('sessions'),
        subscribers: countOf('subscribers'),
        submissions: countOf('submissions'),
        telemetry_logs: countOf('telemetry_logs')
      }
    };
  }

  // --- Bootstrap Full Payload ---
  public getBootstrapData() {
    return {
      profile: this.getProfile(),
      homepageContent: this.getHomepageContent(),
      technicalVerticals: this.getTechnicalVerticals(),
      publications: this.getPublications(),
      blogPosts: this.getBlogPosts(),
      careerJourney: this.getCareerJourney(),
      academicFoundation: this.getAcademicFoundation(),
      awards: this.getAwards(),
      gallery: this.getGallery(),
      sessions: this.getSessions(),
      tasks: this.getTasks(),
      settings: this.getSettings(),
      telemetry: this.getTelemetry(),
      analytics: this.getAnalytics(),
      messages: this.getMessages(),
      subscribers: this.getSubscribers(),
      submissions: this.getSubmissions()
    };
  }

  public resetToDefaults() {
    this.db.exec('BEGIN IMMEDIATE');
    try {
      this.db.exec(`
        DELETE FROM site_documents;
        DELETE FROM publications;
        DELETE FROM blog_posts;
        DELETE FROM gallery_items;
        DELETE FROM tasks;
        DELETE FROM messages;
        DELETE FROM sessions;
        DELETE FROM subscribers;
        DELETE FROM submissions;
        DELETE FROM telemetry_logs;
      `);
      this.populateAllData({
        profile: MANOJ_KUMAR_PROFILE,
        homepage: MOCK_HOMEPAGE_CONTENT,
        verticals: MOCK_TECHNICAL_VERTICALS,
        career: MOCK_CAREER_JOURNEY,
        academic: MOCK_ACADEMIC_FOUNDATION,
        awards: MOCK_AWARDS,
        analytics: MOCK_ANALYTICS,
        settings: DEFAULT_SETTINGS,
        pubs: MOCK_PUBLICATIONS,
        blogs: MOCK_BLOG_POSTS,
        gallery: MOCK_GALLERY,
        tasks: MOCK_TASK_REMINDERS,
        sessions: MOCK_ACTIVE_SESSIONS,
        messages: MOCK_MESSAGES,
        subscribers: MOCK_SUBSCRIBERS,
        submissions: MOCK_SUBMISSIONS,
        telemetry: [
          {
            id: `tel-${Date.now()}`,
            timestamp: new Date().toISOString().replace('T', ' ').substring(0, 19) + ' UTC',
            event: 'SQLite database reset to scientific factory defaults',
            type: 'system',
            status: 'info'
          },
          ...MOCK_TELEMETRY
        ]
      }, false);
      this.db.exec('COMMIT');
    } catch (err) {
      try {
        this.db.exec('ROLLBACK');
      } catch {
        // ignore rollback errors if transaction already closed
      }
      throw err;
    }
    return this.getBootstrapData();
  }

  // --- Cross-Entity Search ---
  public searchAll(queryText: string) {
    const q = queryText.trim();
    if (!q) {
      return { publications: [], blogPosts: [], gallery: [] };
    }
    const pattern = `%${escapeLike(q.toLowerCase())}%`;

    const pubRows = this.db.prepare(`
      SELECT * FROM publications
      WHERE LOWER(title) LIKE ? ESCAPE '\\'
         OR LOWER(abstract) LIKE ? ESCAPE '\\'
         OR LOWER(authors) LIKE ? ESCAPE '\\'
         OR LOWER(journal) LIKE ? ESCAPE '\\'
         OR LOWER(tags) LIKE ? ESCAPE '\\'
      ORDER BY sort_order ASC, year DESC
      LIMIT 25
    `).all(pattern, pattern, pattern, pattern, pattern);

    const blogRows = this.db.prepare(`
      SELECT * FROM blog_posts
      WHERE LOWER(title) LIKE ? ESCAPE '\\'
         OR LOWER(excerpt) LIKE ? ESCAPE '\\'
         OR LOWER(content) LIKE ? ESCAPE '\\'
         OR LOWER(tags) LIKE ? ESCAPE '\\'
         OR LOWER(log_code) LIKE ? ESCAPE '\\'
      ORDER BY sort_order ASC
      LIMIT 25
    `).all(pattern, pattern, pattern, pattern, pattern);

    const galRows = this.db.prepare(`
      SELECT * FROM gallery_items
      WHERE LOWER(title) LIKE ? ESCAPE '\\'
         OR LOWER(description) LIKE ? ESCAPE '\\'
         OR LOWER(category) LIKE ? ESCAPE '\\'
         OR LOWER(scale_bar) LIKE ? ESCAPE '\\'
      ORDER BY sort_order ASC
      LIMIT 25
    `).all(pattern, pattern, pattern, pattern);

    return {
      publications: pubRows.map((r) => this.mapPublication(r)),
      blogPosts: blogRows.map((r) => this.mapBlogPost(r)),
      gallery: galRows.map((r) => this.mapGalleryItem(r))
    };
  }

  // --- Profile ---
  public getProfile() {
    const stored = this.getDoc('profile', MANOJ_KUMAR_PROFILE);
    return {
      ...MANOJ_KUMAR_PROFILE,
      ...stored,
      stats: { ...MANOJ_KUMAR_PROFILE.stats, ...(stored.stats || {}) },
      links: { ...MANOJ_KUMAR_PROFILE.links, ...(stored.links || {}) },
      contact: { ...MANOJ_KUMAR_PROFILE.contact, ...(stored.contact || {}) },
      affiliations: Array.isArray(stored.affiliations) ? stored.affiliations : MANOJ_KUMAR_PROFILE.affiliations,
      researchExpertise: Array.isArray(stored.researchExpertise) ? stored.researchExpertise : MANOJ_KUMAR_PROFILE.researchExpertise
    };
  }

  public updateProfile(patch: Partial<typeof MANOJ_KUMAR_PROFILE>) {
    const current = this.getProfile();
    const updated = {
      ...current,
      ...patch,
      stats: { ...current.stats, ...(patch.stats || {}) },
      links: { ...current.links, ...(patch.links || {}) },
      contact: { ...current.contact, ...(patch.contact || {}) },
      affiliations: Array.isArray(patch.affiliations) ? patch.affiliations : current.affiliations,
      researchExpertise: Array.isArray(patch.researchExpertise) ? patch.researchExpertise : current.researchExpertise
    };
    this.setDoc('profile', updated);
    return updated;
  }

  // --- Homepage Content ---
  public getHomepageContent() {
    const content = this.getDoc('homepage', MOCK_HOMEPAGE_CONTENT);
    return {
      ...MOCK_HOMEPAGE_CONTENT,
      ...content,
      featuredVerticals: this.getTechnicalVerticals()
    };
  }

  public updateHomepageContent(patch: Partial<typeof MOCK_HOMEPAGE_CONTENT>) {
    const current = this.getDoc('homepage', MOCK_HOMEPAGE_CONTENT);
    const updated = { ...current, ...patch };
    this.setDoc('homepage', updated);
    return { ...updated, featuredVerticals: this.getTechnicalVerticals() };
  }

  // --- Technical Verticals ---
  public getTechnicalVerticals() {
    return this.getDoc('technical_verticals', MOCK_TECHNICAL_VERTICALS);
  }

  public updateTechnicalVerticals(verticals: typeof MOCK_TECHNICAL_VERTICALS) {
    this.setDoc('technical_verticals', verticals);
    return verticals;
  }

  // --- Publications ---
  public getPublications(filter?: { type?: string; tag?: string; search?: string; year?: number }) {
    const rows = this.db.prepare('SELECT * FROM publications ORDER BY sort_order ASC, year DESC').all();
    let list = rows.map((r) => this.mapPublication(r));
    if (filter?.type && filter.type !== 'All') {
      const t = filter.type.toLowerCase();
      list = list.filter((p) => String(p.type || '').toLowerCase() === t);
    }
    if (filter?.tag) {
      const tg = filter.tag.toLowerCase();
      list = list.filter((p) => (Array.isArray(p.tags) ? p.tags : []).some((x) => String(x || '').toLowerCase() === tg));
    }
    if (filter?.year) {
      list = list.filter((p) => Number(p.year) === Number(filter.year));
    }
    if (filter?.search) {
      const q = filter.search.toLowerCase();
      list = list.filter((p) =>
        String(p.title || '').toLowerCase().includes(q) ||
        String(p.abstract || '').toLowerCase().includes(q) ||
        String(p.authors || '').toLowerCase().includes(q) ||
        String(p.journal || '').toLowerCase().includes(q)
      );
    }
    return list;
  }

  public getPublicationById(id: string) {
    const row = this.db.prepare('SELECT * FROM publications WHERE id = ?').get(id);
    return row ? this.mapPublication(row) : undefined;
  }

  public addPublication(item: any) {
    const id = item.id || `pub-${Date.now()}`;
    const minRow = this.db.prepare('SELECT MIN(sort_order) as minOrder FROM publications').get() as { minOrder: number | null };
    const nextOrder = (minRow?.minOrder ?? 0) - 1;
    const now = new Date().toISOString();
    const parsedYear = Number(item.year);
    const safeYear = Number.isFinite(parsedYear) ? Math.min(2100, Math.max(1980, Math.floor(parsedYear))) : new Date().getFullYear();
    const parsedCitations = Number(item.citations);
    const safeCitations = Number.isFinite(parsedCitations) ? Math.max(0, Math.floor(parsedCitations)) : 0;
    const newPub: StoredPublication = {
      id,
      title: String(item.title || 'Untitled Publication'),
      type: String(item.type || 'Journal'),
      year: safeYear,
      doi: String(item.doi || ''),
      patentNo: String(item.patentNo || ''),
      confProc: String(item.confProc || ''),
      authors: String(item.authors || 'Dr. Manoj Kumar'),
      journal: String(item.journal || 'Materials & Additive Manufacturing Review'),
      abstract: String(item.abstract || ''),
      tags: Array.isArray(item.tags) ? item.tags.map(String) : ['Additive Manufacturing'],
      citations: safeCitations,
      url: String(item.url || (item.doi ? `https://doi.org/${item.doi}` : 'https://doi.org')),
      coverImage: item.coverImage ? String(item.coverImage) : '',
      isSavedOffline: Boolean(item.isSavedOffline),
      userNotes: String(item.userNotes || '')
    };

    this.db.prepare(`
      INSERT OR REPLACE INTO publications
      (id, title, type, year, doi, patent_no, conf_proc, authors, journal, abstract, tags, citations, url, cover_image, is_saved_offline, user_notes, sort_order, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      newPub.id,
      newPub.title,
      newPub.type,
      newPub.year,
      newPub.doi || '',
      newPub.patentNo || '',
      newPub.confProc || '',
      newPub.authors,
      newPub.journal,
      newPub.abstract,
      JSON.stringify(newPub.tags),
      newPub.citations,
      newPub.url,
      newPub.coverImage || '',
      newPub.isSavedOffline ? 1 : 0,
      newPub.userNotes || '',
      nextOrder,
      now
    );

    return newPub;
  }

  public updatePublication(id: string, patch: any) {
    const existing = this.getPublicationById(id);
    if (!existing) return null;
    const rawYear = patch.year !== undefined ? Number(patch.year) : existing.year;
    const safeYear = Number.isFinite(rawYear) ? Math.min(2100, Math.max(1980, Math.floor(rawYear))) : existing.year;
    const rawCitations = patch.citations !== undefined ? Number(patch.citations) : existing.citations;
    const safeCitations = Number.isFinite(rawCitations) ? Math.max(0, Math.floor(rawCitations)) : existing.citations;
    const updated: StoredPublication = {
      ...existing,
      ...patch,
      id,
      year: safeYear,
      citations: safeCitations,
      tags: Array.isArray(patch.tags) ? patch.tags.map(String) : existing.tags
    };

    this.db.prepare(`
      UPDATE publications
      SET title = ?, type = ?, year = ?, doi = ?, patent_no = ?, conf_proc = ?, authors = ?, journal = ?, abstract = ?, tags = ?, citations = ?, url = ?, cover_image = ?, is_saved_offline = ?, user_notes = ?
      WHERE id = ?
    `).run(
      updated.title,
      updated.type,
      updated.year,
      updated.doi || '',
      updated.patentNo || '',
      updated.confProc || '',
      updated.authors,
      updated.journal,
      updated.abstract,
      JSON.stringify(updated.tags),
      updated.citations,
      updated.url,
      updated.coverImage || '',
      updated.isSavedOffline ? 1 : 0,
      updated.userNotes || '',
      id
    );
    return updated;
  }

  public deletePublication(id: string) {
    const info = this.db.prepare('DELETE FROM publications WHERE id = ?').run(id);
    return info.changes > 0;
  }

  public setPublicationNote(id: string, note: string) {
    const info = this.db.prepare('UPDATE publications SET user_notes = ? WHERE id = ?').run(note, id);
    if (info.changes === 0) return null;
    return this.getPublicationById(id);
  }

  public togglePublicationBookmark(id: string, isSavedOffline?: boolean) {
    const existing = this.getPublicationById(id);
    if (!existing) return null;
    const nextVal = isSavedOffline !== undefined ? isSavedOffline : !existing.isSavedOffline;
    this.db.prepare('UPDATE publications SET is_saved_offline = ? WHERE id = ?').run(nextVal ? 1 : 0, id);
    return this.getPublicationById(id);
  }

  // --- Blog Posts ---
  public getBlogPosts(filter?: { status?: string; tag?: string; search?: string }) {
    const rows = this.db.prepare('SELECT * FROM blog_posts ORDER BY sort_order ASC').all();
    let list = rows.map((r) => this.mapBlogPost(r));
    if (filter?.status && filter.status !== 'ALL') {
      list = list.filter((b) => b.status === filter.status);
    }
    if (filter?.tag) {
      const tg = filter.tag.toLowerCase();
      list = list.filter((b) => (Array.isArray(b.tags) ? b.tags : []).some((t) => String(t || '').toLowerCase() === tg));
    }
    if (filter?.search) {
      const q = filter.search.toLowerCase();
      list = list.filter((b) =>
        String(b.title || '').toLowerCase().includes(q) ||
        String(b.excerpt || '').toLowerCase().includes(q) ||
        String(b.content || '').toLowerCase().includes(q)
      );
    }
    return list;
  }

  public getBlogPostById(id: string) {
    const row = this.db.prepare('SELECT * FROM blog_posts WHERE id = ?').get(id);
    return row ? this.mapBlogPost(row) : undefined;
  }

  public addBlogPost(item: any) {
    const id = item.id || `blog-${Date.now()}`;
    const minRow = this.db.prepare('SELECT MIN(sort_order) as minOrder FROM blog_posts').get() as { minOrder: number | null };
    const nextOrder = (minRow?.minOrder ?? 0) - 1;
    const now = new Date().toISOString();
    const newPost = {
      id,
      logCode: String(item.logCode || `LOG_${Math.floor(100 + Math.random() * 900)}_IMMT`),
      title: String(item.title || 'Untitled Research Log'),
      excerpt: String(item.excerpt || ''),
      content: String(item.content || ''),
      date: String(item.date || new Date().toLocaleDateString('en-US', { month: 'short', day: '2-digit', year: 'numeric' }).toUpperCase()),
      status: String(item.status || 'PUBLISHED'),
      readTime: String(item.readTime || '10 MIN'),
      tags: Array.isArray(item.tags) ? item.tags.map(String) : ['#RESEARCH'],
      imageUrl: String(item.imageUrl || item.coverImage || ''),
      isFeatured: Boolean(item.isFeatured),
      isSavedOffline: Boolean(item.isSavedOffline),
      likesCount: Number.isFinite(Number(item.likesCount)) ? Math.max(0, Math.floor(Number(item.likesCount))) : 0,
      likedBy: Array.isArray(item.likedBy) ? item.likedBy : [],
      comments: Array.isArray(item.comments) ? item.comments : []
    };

    this.db.prepare(`
      INSERT OR REPLACE INTO blog_posts
      (id, log_code, title, excerpt, content, date, status, read_time, tags, image_url, is_featured, is_saved_offline, likes_count, liked_by, comments, sort_order, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      newPost.id,
      newPost.logCode,
      newPost.title,
      newPost.excerpt,
      newPost.content,
      newPost.date,
      newPost.status,
      newPost.readTime,
      JSON.stringify(newPost.tags),
      newPost.imageUrl,
      newPost.isFeatured ? 1 : 0,
      newPost.isSavedOffline ? 1 : 0,
      newPost.likesCount,
      JSON.stringify(newPost.likedBy),
      JSON.stringify(newPost.comments),
      nextOrder,
      now
    );

    return newPost;
  }

  public updateBlogPost(id: string, patch: any) {
    const existing = this.getBlogPostById(id);
    if (!existing) return null;
    const updated = {
      ...existing,
      ...patch,
      id,
      tags: Array.isArray(patch.tags) ? patch.tags.map(String) : existing.tags,
      likedBy: Array.isArray(patch.likedBy) ? patch.likedBy : existing.likedBy,
      comments: Array.isArray(patch.comments) ? patch.comments : existing.comments
    };

    this.db.prepare(`
      UPDATE blog_posts
      SET log_code = ?, title = ?, excerpt = ?, content = ?, date = ?, status = ?, read_time = ?, tags = ?, image_url = ?, is_featured = ?, is_saved_offline = ?, likes_count = ?, liked_by = ?, comments = ?
      WHERE id = ?
    `).run(
      updated.logCode,
      updated.title,
      updated.excerpt,
      updated.content,
      updated.date,
      updated.status,
      updated.readTime,
      JSON.stringify(updated.tags),
      updated.imageUrl || '',
      updated.isFeatured ? 1 : 0,
      updated.isSavedOffline ? 1 : 0,
      Number.isFinite(Number(updated.likesCount)) ? Math.max(0, Math.floor(Number(updated.likesCount))) : 0,
      JSON.stringify(updated.likedBy || []),
      JSON.stringify(updated.comments || []),
      id
    );
    return updated;
  }

  public deleteBlogPost(id: string) {
    const info = this.db.prepare('DELETE FROM blog_posts WHERE id = ?').run(id);
    return info.changes > 0;
  }

  public likeBlogPost(id: string, userId: string) {
    const post = this.getBlogPostById(id);
    if (!post) return null;
    const likedBy = post.likedBy || [];
    const isLiked = likedBy.includes(userId);
    const nextLikedBy = isLiked ? likedBy.filter((u) => u !== userId) : [...likedBy, userId];
    const nextLikesCount = isLiked ? Math.max(0, (post.likesCount || 1) - 1) : (post.likesCount || 0) + 1;
    this.db.prepare('UPDATE blog_posts SET liked_by = ?, likes_count = ? WHERE id = ?').run(
      JSON.stringify(nextLikedBy),
      nextLikesCount,
      id
    );
    return { post: this.getBlogPostById(id), isLiked: !isLiked };
  }

  public toggleBlogBookmark(id: string, isSavedOffline?: boolean) {
    const post = this.getBlogPostById(id);
    if (!post) return null;
    const nextVal = isSavedOffline !== undefined ? isSavedOffline : !post.isSavedOffline;
    this.db.prepare('UPDATE blog_posts SET is_saved_offline = ? WHERE id = ?').run(nextVal ? 1 : 0, id);
    return this.getBlogPostById(id);
  }

  public addBlogComment(id: string, comment: any) {
    const post = this.getBlogPostById(id);
    if (!post) return null;
    const author = String(comment.userName || comment.authorName || 'Visiting Researcher');
    const role = String(comment.authorRole || comment.userRole || 'Materials Engineer');
    const content = String(comment.text || comment.content || '');
    const newComment = {
      id: comment.id || `c-${Date.now()}`,
      userId: comment.userId || 'visitor',
      userName: author,
      authorName: author,
      userRole: role,
      authorRole: role,
      text: content,
      content,
      userAvatar: comment.userAvatar || '',
      timestamp: comment.timestamp || new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      date: comment.date || new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
    };
    const nextComments = [newComment, ...(post.comments || [])];
    this.db.prepare('UPDATE blog_posts SET comments = ? WHERE id = ?').run(JSON.stringify(nextComments), id);
    return newComment;
  }

  // --- Gallery ---
  public getGallery(filter?: { category?: string; search?: string }) {
    const rows = this.db.prepare('SELECT * FROM gallery_items ORDER BY sort_order ASC').all();
    let list = rows.map((r) => this.mapGalleryItem(r));
    if (filter?.category && filter.category !== 'All') {
      list = list.filter((g) => g.category.toLowerCase() === filter.category!.toLowerCase());
    }
    if (filter?.search) {
      const q = filter.search.toLowerCase();
      list = list.filter((g) =>
        g.title.toLowerCase().includes(q) ||
        g.description.toLowerCase().includes(q)
      );
    }
    return list;
  }

  public getGalleryById(id: string) {
    const row = this.db.prepare('SELECT * FROM gallery_items WHERE id = ?').get(id);
    return row ? this.mapGalleryItem(row) : undefined;
  }

  public addGalleryItem(item: any) {
    const id = item.id || `gal-${Date.now()}`;
    const minRow = this.db.prepare('SELECT MIN(sort_order) as minOrder FROM gallery_items').get() as { minOrder: number | null };
    const countRow = this.db.prepare('SELECT COUNT(*) as cnt FROM gallery_items').get() as { cnt: number };
    const nextOrder = (minRow?.minOrder ?? 0) - 1;
    const now = new Date().toISOString();

    const newItem: StoredGalleryItem = {
      id,
      title: String(item.title || 'Micrograph Figure'),
      figureNo: String(item.figureNo || `FIG ${(countRow?.cnt || 0) + 1}`),
      category: String(item.category || 'Cladding'),
      imageUrl: String(item.imageUrl || 'https://images.unsplash.com/photo-1581092160607-ee22621dd758?auto=format&fit=crop&q=80&w=800'),
      description: String(item.description || ''),
      scaleBar: String(item.scaleBar || 'Power: 2.0 kW'),
      userNotes: String(item.userNotes || ''),
      isSavedOffline: Boolean(item.isSavedOffline)
    };

    this.db.prepare(`
      INSERT OR REPLACE INTO gallery_items
      (id, title, figure_no, category, image_url, description, scale_bar, user_notes, is_saved_offline, sort_order, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      newItem.id,
      newItem.title,
      newItem.figureNo || '',
      newItem.category,
      newItem.imageUrl,
      newItem.description,
      newItem.scaleBar || '',
      newItem.userNotes || '',
      newItem.isSavedOffline ? 1 : 0,
      nextOrder,
      now
    );

    return newItem;
  }

  public updateGalleryItem(id: string, patch: any) {
    const existing = this.getGalleryById(id);
    if (!existing) return null;
    const updated: StoredGalleryItem = { ...existing, ...patch, id };

    this.db.prepare(`
      UPDATE gallery_items
      SET title = ?, figure_no = ?, category = ?, image_url = ?, description = ?, scale_bar = ?, user_notes = ?, is_saved_offline = ?
      WHERE id = ?
    `).run(
      updated.title,
      updated.figureNo || '',
      updated.category,
      updated.imageUrl,
      updated.description,
      updated.scaleBar || '',
      updated.userNotes || '',
      updated.isSavedOffline ? 1 : 0,
      id
    );
    return updated;
  }

  public deleteGalleryItem(id: string) {
    const info = this.db.prepare('DELETE FROM gallery_items WHERE id = ?').run(id);
    return info.changes > 0;
  }

  public setGalleryNote(id: string, note: string) {
    const info = this.db.prepare('UPDATE gallery_items SET user_notes = ? WHERE id = ?').run(note, id);
    if (info.changes === 0) return null;
    return this.getGalleryById(id);
  }

  public toggleGalleryBookmark(id: string, isSavedOffline?: boolean) {
    const existing = this.getGalleryById(id);
    if (!existing) return null;
    const nextVal = isSavedOffline !== undefined ? isSavedOffline : !existing.isSavedOffline;
    this.db.prepare('UPDATE gallery_items SET is_saved_offline = ? WHERE id = ?').run(nextVal ? 1 : 0, id);
    return this.getGalleryById(id);
  }

  // --- Career Journey ---
  public getCareerJourney() {
    return this.getDoc('career_journey', MOCK_CAREER_JOURNEY);
  }

  public replaceCareerJourney(items: any[]) {
    this.setDoc('career_journey', items);
    return items;
  }

  public addCareerMilestone(milestone: any) {
    const raw = this.getCareerJourney();
    const list = Array.isArray(raw) ? [...raw] : [];
    list.push(milestone);
    this.setDoc('career_journey', list);
    return list;
  }

  public updateCareerMilestone(index: number, milestone: any) {
    const list = this.getCareerJourney();
    if (index >= 0 && index < list.length) {
      list[index] = milestone;
      this.setDoc('career_journey', list);
      return list;
    }
    return null;
  }

  public deleteCareerMilestone(index: number) {
    const list = this.getCareerJourney();
    if (index >= 0 && index < list.length) {
      list.splice(index, 1);
      this.setDoc('career_journey', list);
      return true;
    }
    return false;
  }

  // --- Academic Foundation ---
  public getAcademicFoundation() {
    return this.getDoc('academic_foundation', MOCK_ACADEMIC_FOUNDATION);
  }

  public replaceAcademicFoundation(items: any[]) {
    this.setDoc('academic_foundation', items);
    return items;
  }

  public addAcademicDegree(degree: any) {
    const raw = this.getAcademicFoundation();
    const list = Array.isArray(raw) ? [...raw] : [];
    list.push(degree);
    this.setDoc('academic_foundation', list);
    return list;
  }

  public updateAcademicDegree(index: number, degree: any) {
    const list = this.getAcademicFoundation();
    if (index >= 0 && index < list.length) {
      list[index] = degree;
      this.setDoc('academic_foundation', list);
      return list;
    }
    return null;
  }

  public deleteAcademicDegree(index: number) {
    const list = this.getAcademicFoundation();
    if (index >= 0 && index < list.length) {
      list.splice(index, 1);
      this.setDoc('academic_foundation', list);
      return true;
    }
    return false;
  }

  // --- Awards ---
  public getAwards() {
    return this.getDoc('awards', MOCK_AWARDS);
  }

  public replaceAwards(items: any[]) {
    this.setDoc('awards', items);
    return items;
  }

  public addAward(award: any) {
    const raw = this.getAwards();
    const list = Array.isArray(raw) ? [...raw] : [];
    list.unshift(award);
    this.setDoc('awards', list);
    return list;
  }

  public updateAward(index: number, award: any) {
    const list = this.getAwards();
    if (index >= 0 && index < list.length) {
      list[index] = award;
      this.setDoc('awards', list);
      return list;
    }
    return null;
  }

  public deleteAward(index: number) {
    const list = this.getAwards();
    if (index >= 0 && index < list.length) {
      list.splice(index, 1);
      this.setDoc('awards', list);
      return true;
    }
    return false;
  }

  // --- Task Reminders ---
  public getTasks() {
    const rows = this.db.prepare('SELECT * FROM tasks ORDER BY created_at DESC').all();
    return rows.map((r) => this.mapTask(r));
  }

  public addTask(task: any) {
    const id = task.id || `task-${Date.now()}`;
    const now = new Date().toISOString();
    const newTask = {
      id,
      title: String(task.title || 'Untitled Lab Task'),
      category: String(task.category || 'Research'),
      dueTime: String(task.dueTime || 'Tomorrow'),
      priority: String(task.priority || 'Medium'),
      completed: Boolean(task.completed),
      encryptedPayload: String(task.encryptedPayload || '')
    };

    this.db.prepare(`
      INSERT OR REPLACE INTO tasks (id, title, category, due_time, priority, completed, encrypted_payload, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `).run(newTask.id, newTask.title, newTask.category, newTask.dueTime, newTask.priority, newTask.completed ? 1 : 0, newTask.encryptedPayload, now);
    return newTask;
  }

  public updateTask(id: string, patch: any) {
    const row = this.db.prepare('SELECT * FROM tasks WHERE id = ?').get(id);
    if (!row) return null;
    const existing = this.mapTask(row);
    const updated = {
      ...existing,
      ...patch,
      id,
      completed: patch.completed !== undefined ? Boolean(patch.completed) : existing.completed
    };
    this.db.prepare(`
      UPDATE tasks SET title = ?, category = ?, due_time = ?, priority = ?, completed = ?, encrypted_payload = ?
      WHERE id = ?
    `).run(updated.title, updated.category, updated.dueTime, updated.priority, updated.completed ? 1 : 0, updated.encryptedPayload || '', id);
    return updated;
  }

  public deleteTask(id: string) {
    const info = this.db.prepare('DELETE FROM tasks WHERE id = ?').run(id);
    return info.changes > 0;
  }

  // --- Scientometrics & Analytics ---
  public getAnalytics() {
    const stored = this.getDoc('analytics', MOCK_ANALYTICS);
    return {
      ...MOCK_ANALYTICS,
      ...stored,
      annualOutputs: { ...MOCK_ANALYTICS.annualOutputs, ...(stored.annualOutputs || {}) },
      monthlyViews: Array.isArray(stored.monthlyViews) ? stored.monthlyViews : MOCK_ANALYTICS.monthlyViews,
      citationTrends: Array.isArray(stored.citationTrends) ? stored.citationTrends : MOCK_ANALYTICS.citationTrends,
      thermalLoad: Array.isArray(stored.thermalLoad) ? stored.thermalLoad : MOCK_ANALYTICS.thermalLoad,
      domainDistribution: Array.isArray(stored.domainDistribution) ? stored.domainDistribution : MOCK_ANALYTICS.domainDistribution
    };
  }

  public updateAnalytics(patch: Partial<typeof MOCK_ANALYTICS>) {
    const current = this.getAnalytics();
    const updated = {
      ...current,
      ...patch,
      annualOutputs: { ...current.annualOutputs, ...(patch.annualOutputs || {}) }
    };
    this.setDoc('analytics', updated);
    return updated;
  }

  // --- Messages & Inquiries ---
  public getMessages() {
    const rows = this.db.prepare('SELECT * FROM messages ORDER BY created_at DESC').all();
    return rows.map((r) => this.mapMessage(r));
  }

  public addMessage(msg: any) {
    const id = msg.id || `msg-${Date.now()}`;
    const now = msg.createdAt || new Date().toISOString();
    const rawStatus = String(msg.status || 'UNREAD').toUpperCase();
    const status = rawStatus === 'REVIEWED' || rawStatus === 'ARCHIVED' ? rawStatus : 'UNREAD';

    const newMsg = {
      id,
      name: String(msg.name || 'Anonymous Researcher'),
      email: String(msg.email || ''),
      organization: String(msg.organization || msg.senderRole || ''),
      subject: String(msg.subject || 'Scientific Inquiry'),
      message: String(msg.message || ''),
      senderRole: String(msg.senderRole || msg.organization || ''),
      status,
      createdAt: now
    };

    this.db.prepare(`
      INSERT OR REPLACE INTO messages (id, name, email, organization, subject, message, sender_role, status, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(newMsg.id, newMsg.name, newMsg.email, newMsg.organization, newMsg.subject, newMsg.message, newMsg.senderRole, newMsg.status, newMsg.createdAt);
    return newMsg;
  }

  public updateMessageStatus(id: string, status: string) {
    const norm = String(status || 'REVIEWED').toUpperCase();
    const info = this.db.prepare('UPDATE messages SET status = ? WHERE id = ?').run(norm, id);
    if (info.changes === 0) return null;
    const row = this.db.prepare('SELECT * FROM messages WHERE id = ?').get(id);
    return row ? this.mapMessage(row) : null;
  }

  public deleteMessage(id: string) {
    const info = this.db.prepare('DELETE FROM messages WHERE id = ?').run(id);
    return info.changes > 0;
  }

  // --- Sessions ---
  public getSessions() {
    const rows = this.db.prepare('SELECT * FROM sessions ORDER BY is_current DESC, created_at DESC').all();
    return rows.map((r) => this.mapSession(r));
  }

  public addSession(session: any) {
    const id = session.id || `sess-${Date.now()}`;
    const now = new Date().toISOString();
    const item = {
      id,
      device: String(session.device || 'Web Client Session'),
      ip: String(session.ip || '127.0.0.1'),
      location: String(session.location || 'Bhubaneswar, IN'),
      authorizedAt: String(session.authorizedAt || new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) + ' UTC'),
      isCurrent: Boolean(session.isCurrent),
      status: String(session.status || 'active')
    };
    this.db.prepare(`
      INSERT OR REPLACE INTO sessions (id, device, ip, location, authorized_at, is_current, status, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `).run(item.id, item.device, item.ip, item.location, item.authorizedAt, item.isCurrent ? 1 : 0, item.status, now);
    return item;
  }

  public deleteSession(id: string) {
    const info = this.db.prepare('DELETE FROM sessions WHERE id = ?').run(id);
    return info.changes > 0;
  }

  // --- Newsletter Subscribers ---
  public getSubscribers(): StoredSubscriber[] {
    const rows = this.db.prepare('SELECT * FROM subscribers ORDER BY subscribed_at DESC').all();
    return rows.map((r) => this.mapSubscriber(r));
  }

  public addSubscriber(email: string): { subscriber: StoredSubscriber; alreadyExists: boolean } {
    const normalized = email.trim().toLowerCase();
    const existing = this.db.prepare('SELECT * FROM subscribers WHERE email = ?').get(normalized);
    if (existing) {
      return { subscriber: this.mapSubscriber(existing), alreadyExists: true };
    }
    const sub: StoredSubscriber = {
      id: `sub-${Date.now()}`,
      email: normalized,
      subscribedAt: new Date().toISOString(),
      status: 'active'
    };
    try {
      this.db.prepare('INSERT INTO subscribers (id, email, subscribed_at, status) VALUES (?, ?, ?, ?)').run(
        sub.id,
        sub.email,
        sub.subscribedAt,
        sub.status
      );
      return { subscriber: sub, alreadyExists: false };
    } catch (err: any) {
      const concurrent = this.db.prepare('SELECT * FROM subscribers WHERE email = ?').get(normalized);
      if (concurrent) {
        return { subscriber: this.mapSubscriber(concurrent), alreadyExists: true };
      }
      throw err;
    }
  }

  public deleteSubscriber(id: string) {
    const info = this.db.prepare('DELETE FROM subscribers WHERE id = ?').run(id);
    return info.changes > 0;
  }

  // --- Researcher Submissions ---
  public getSubmissions(): StoredSubmission[] {
    const rows = this.db.prepare('SELECT * FROM submissions ORDER BY created_at DESC').all();
    return rows.map((r) => this.mapSubmission(r));
  }

  public addSubmission(sub: any): StoredSubmission {
    const id = sub.id || `rsub-${Date.now()}`;
    const now = new Date().toISOString();
    const item: StoredSubmission = {
      id,
      researcher_name: String(sub.researcher_name || 'External Researcher'),
      researcher_email: String(sub.researcher_email || ''),
      affiliation: String(sub.affiliation || 'External Institution'),
      submission_type: sub.submission_type || 'publication',
      title: String(sub.title || 'Research Submission'),
      description: String(sub.description || ''),
      category: String(sub.category || ''),
      raw_payload: typeof sub.raw_payload === 'object' && sub.raw_payload !== null ? sub.raw_payload : {},
      status: 'pending',
      admin_review_notes: '',
      created_at: sub.created_at || now
    };
    this.db.prepare(`
      INSERT OR REPLACE INTO submissions
      (id, researcher_name, researcher_email, affiliation, submission_type, title, description, category, raw_payload, status, admin_review_notes, created_at, reviewed_at, reviewed_by)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, '', '')
    `).run(
      item.id,
      item.researcher_name,
      item.researcher_email,
      item.affiliation,
      item.submission_type,
      item.title,
      item.description,
      item.category || '',
      JSON.stringify(item.raw_payload),
      item.status,
      '',
      item.created_at
    );
    return item;
  }

  public reviewSubmission(id: string, status: 'approved' | 'rejected', notes?: string, reviewedBy?: string): StoredSubmission | null {
    const row = this.db.prepare('SELECT * FROM submissions WHERE id = ?').get(id);
    if (!row) return null;
    const now = new Date().toISOString();
    this.db.prepare(`
      UPDATE submissions
      SET status = ?, admin_review_notes = ?, reviewed_at = ?, reviewed_by = ?
      WHERE id = ?
    `).run(status, String(notes || ''), now, String(reviewedBy || 'admin@csir-immt.res.in'), id);
    const updatedRow = this.db.prepare('SELECT * FROM submissions WHERE id = ?').get(id);
    return updatedRow ? this.mapSubmission(updatedRow) : null;
  }

  // --- System Settings ---
  public getSettings() {
    return { ...DEFAULT_SETTINGS, ...this.getDoc('settings', DEFAULT_SETTINGS) };
  }

  public updateSettings(patch: Partial<typeof DEFAULT_SETTINGS>) {
    const updated = { ...this.getSettings(), ...patch };
    this.setDoc('settings', updated);
    return updated;
  }

  // --- Telemetry ---
  public getTelemetry() {
    return this.db.prepare('SELECT * FROM telemetry_logs ORDER BY rowid DESC LIMIT 50').all();
  }

  public addTelemetry(event: string, type: string = 'system', status: string = 'info') {
    const log = {
      id: `tel-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      timestamp: new Date().toISOString().replace('T', ' ').substring(0, 19) + ' UTC',
      event: String(event).slice(0, 500),
      type: String(type).slice(0, 40),
      status: String(status).slice(0, 20)
    };
    this.db.prepare('INSERT INTO telemetry_logs (id, timestamp, event, type, status) VALUES (?, ?, ?, ?, ?)').run(
      log.id,
      log.timestamp,
      log.event,
      log.type,
      log.status
    );
    // Prune older rows beyond 100
    this.db.exec('DELETE FROM telemetry_logs WHERE id NOT IN (SELECT id FROM telemetry_logs ORDER BY rowid DESC LIMIT 100)');
    return log;
  }
}

export const backendStorage = new SqliteStorageEngine();
