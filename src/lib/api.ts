import {
  Publication,
  BlogPost,
  GalleryItem,
  TaskReminder,
  TechnicalVertical,
  CareerMilestone,
  AcademicDegree,
  AwardItem,
  SystemSettings,
  TelemetryLog,
  ActiveSession,
  AnalyticsData,
  ContactMessage,
  NewsletterSubscriber,
  ResearcherSubmission,
  UserProfile,
  HomepageContent
} from '../types';

const API_BASE = '/api';

async function request<T>(endpoint: string, options?: RequestInit): Promise<T> {
  const url = `${API_BASE}${endpoint}`;
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 15000);
  const { headers: optionHeaders, signal: optionSignal, ...restOptions } = options || {};

  // Forward caller abort signal if supplied
  if (optionSignal) {
    if (optionSignal.aborted) {
      controller.abort();
    } else {
      optionSignal.addEventListener('abort', () => controller.abort(), { once: true });
    }
  }

  let response: Response;
  try {
    response = await fetch(url, {
      ...restOptions,
      signal: controller.signal,
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        ...(optionHeaders || {})
      }
    });
  } catch (err: any) {
    clearTimeout(timeoutId);
    if (err?.name === 'AbortError') {
      throw new Error('Request timed out. Please check your connection and try again.');
    }
    throw err;
  }
  clearTimeout(timeoutId);

  if (!response.ok) {
    let errorMsg = `HTTP Error ${response.status}: ${response.statusText}`;
    try {
      const text = await response.text();
      if (text) {
        try {
          const errJson = JSON.parse(text);
          if (errJson?.error) errorMsg = String(errJson.error);
        } catch {
          errorMsg = text.slice(0, 200);
        }
      }
    } catch {
      // ignore body read error
    }
    throw new Error(errorMsg);
  }

  if (response.status === 204) {
    return undefined as T;
  }

  const text = await response.text();
  if (!text) {
    return undefined as T;
  }
  try {
    return JSON.parse(text) as T;
  } catch {
    throw new Error('Server returned an unexpected non-JSON response.');
  }
}

export interface ApiHealthResponse {
  status: string;
  engine?: string;
  dbPath?: string;
  dbSizeBytes?: number;
  tables?: Record<string, number>;
  service?: string;
  timestamp: string;
}

export interface BootstrapResponse {
  success: boolean;
  data: {
    profile: UserProfile;
    homepageContent: HomepageContent;
    technicalVerticals: TechnicalVertical[];
    publications: Publication[];
    blogPosts: BlogPost[];
    careerJourney: CareerMilestone[];
    academicFoundation: AcademicDegree[];
    awards: AwardItem[];
    gallery: GalleryItem[];
    sessions: ActiveSession[];
    tasks: TaskReminder[];
    settings: SystemSettings;
    telemetry: TelemetryLog[];
    analytics: AnalyticsData;
    messages: ContactMessage[];
    subscribers: NewsletterSubscriber[];
    submissions: ResearcherSubmission[];
  };
}

export const portfolioApi = {
  // Bootstrap & Reset
  async getBootstrap(): Promise<BootstrapResponse['data']> {
    const res = await request<BootstrapResponse>('/bootstrap');
    return res.data;
  },

  async resetData(): Promise<BootstrapResponse['data']> {
    const res = await request<{ success: boolean; data: BootstrapResponse['data'] }>('/reset', {
      method: 'POST'
    });
    return res.data;
  },

  // Health & Search
  async checkHealth(): Promise<ApiHealthResponse> {
    return request<ApiHealthResponse>('/health');
  },

  async searchAll(queryText: string): Promise<{
    publications: Publication[];
    blogPosts: BlogPost[];
    gallery: GalleryItem[];
  }> {
    const params = new URLSearchParams({ q: queryText });
    const res = await request<{
      success: boolean;
      data: { publications: Publication[]; blogPosts: BlogPost[]; gallery: GalleryItem[] };
    }>(`/search?${params.toString()}`);
    return res.data;
  },

  // Profile
  async getProfile(): Promise<UserProfile> {
    const res = await request<{ success: boolean; data: UserProfile }>('/profile');
    return res.data;
  },

  async updateProfile(profile: Partial<UserProfile>): Promise<UserProfile> {
    const res = await request<{ success: boolean; data: UserProfile }>('/profile', {
      method: 'PUT',
      body: JSON.stringify(profile)
    });
    return res.data;
  },

  // Homepage Content
  async getHomepage(): Promise<HomepageContent> {
    const res = await request<{ success: boolean; data: HomepageContent }>('/homepage');
    return res.data;
  },

  async updateHomepage(data: Partial<HomepageContent>): Promise<HomepageContent> {
    const res = await request<{ success: boolean; data: HomepageContent }>('/homepage', {
      method: 'PUT',
      body: JSON.stringify(data)
    });
    return res.data;
  },

  // Technical Verticals
  async getTechnicalVerticals(): Promise<TechnicalVertical[]> {
    const res = await request<{ success: boolean; data: TechnicalVertical[] }>('/technical-verticals');
    return res.data;
  },

  async updateTechnicalVerticals(verticals: TechnicalVertical[]): Promise<TechnicalVertical[]> {
    const res = await request<{ success: boolean; data: TechnicalVertical[] }>('/technical-verticals', {
      method: 'PUT',
      body: JSON.stringify(verticals)
    });
    return res.data;
  },

  // Publications
  async getPublications(query?: { type?: string; tag?: string; search?: string; year?: number }): Promise<Publication[]> {
    const params = new URLSearchParams();
    if (query?.type) params.set('type', query.type);
    if (query?.tag) params.set('tag', query.tag);
    if (query?.search) params.set('search', query.search);
    if (query?.year) params.set('year', String(query.year));
    const qs = params.toString();
    const res = await request<{ success: boolean; data: Publication[] }>(`/publications${qs ? `?${qs}` : ''}`);
    return res.data;
  },

  async getPublicationById(id: string): Promise<Publication> {
    const res = await request<{ success: boolean; data: Publication }>(`/publications/${encodeURIComponent(id)}`);
    return res.data;
  },

  async addPublication(pub: Partial<Publication>): Promise<Publication> {
    const res = await request<{ success: boolean; data: Publication }>('/publications', {
      method: 'POST',
      body: JSON.stringify(pub)
    });
    return res.data;
  },

  async updatePublication(id: string, pub: Partial<Publication>): Promise<Publication> {
    const res = await request<{ success: boolean; data: Publication }>(`/publications/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify(pub)
    });
    return res.data;
  },

  async deletePublication(id: string): Promise<void> {
    await request(`/publications/${encodeURIComponent(id)}`, { method: 'DELETE' });
  },

  async setPublicationNote(id: string, note: string): Promise<Publication> {
    const res = await request<{ success: boolean; data: Publication }>(`/publications/${encodeURIComponent(id)}/note`, {
      method: 'POST',
      body: JSON.stringify({ note })
    });
    return res.data;
  },

  async togglePublicationBookmark(id: string, isSavedOffline?: boolean): Promise<Publication> {
    const res = await request<{ success: boolean; data: Publication }>(`/publications/${encodeURIComponent(id)}/bookmark`, {
      method: 'PATCH',
      body: JSON.stringify({ isSavedOffline })
    });
    return res.data;
  },

  // Blog Posts
  async getBlogPosts(query?: { status?: string; tag?: string; search?: string }): Promise<BlogPost[]> {
    const params = new URLSearchParams();
    if (query?.status) params.set('status', query.status);
    if (query?.tag) params.set('tag', query.tag);
    if (query?.search) params.set('search', query.search);
    const qs = params.toString();
    const res = await request<{ success: boolean; data: BlogPost[] }>(`/blog-posts${qs ? `?${qs}` : ''}`);
    return res.data;
  },

  async getBlogPostById(id: string): Promise<BlogPost> {
    const res = await request<{ success: boolean; data: BlogPost }>(`/blog-posts/${encodeURIComponent(id)}`);
    return res.data;
  },

  async addBlogPost(post: Partial<BlogPost>): Promise<BlogPost> {
    const res = await request<{ success: boolean; data: BlogPost }>('/blog-posts', {
      method: 'POST',
      body: JSON.stringify(post)
    });
    return res.data;
  },

  async updateBlogPost(id: string, post: Partial<BlogPost>): Promise<BlogPost> {
    const res = await request<{ success: boolean; data: BlogPost }>(`/blog-posts/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify(post)
    });
    return res.data;
  },

  async deleteBlogPost(id: string): Promise<void> {
    await request(`/blog-posts/${encodeURIComponent(id)}`, { method: 'DELETE' });
  },

  async likeBlogPost(id: string, userId?: string): Promise<{ post: BlogPost; isLiked: boolean }> {
    const res = await request<{ success: boolean; data: { post: BlogPost; isLiked: boolean } }>(`/blog-posts/${encodeURIComponent(id)}/like`, {
      method: 'POST',
      body: JSON.stringify({ userId })
    });
    return res.data;
  },

  async toggleBlogBookmark(id: string, isSavedOffline?: boolean): Promise<BlogPost> {
    const res = await request<{ success: boolean; data: BlogPost }>(`/blog-posts/${encodeURIComponent(id)}/bookmark`, {
      method: 'PATCH',
      body: JSON.stringify({ isSavedOffline })
    });
    return res.data;
  },

  async addBlogComment(id: string, comment: any): Promise<any> {
    const res = await request<{ success: boolean; data: any }>(`/blog-posts/${encodeURIComponent(id)}/comments`, {
      method: 'POST',
      body: JSON.stringify(comment)
    });
    return res.data;
  },

  // Gallery
  async getGallery(query?: { category?: string; search?: string }): Promise<GalleryItem[]> {
    const params = new URLSearchParams();
    if (query?.category) params.set('category', query.category);
    if (query?.search) params.set('search', query.search);
    const qs = params.toString();
    const res = await request<{ success: boolean; data: GalleryItem[] }>(`/gallery${qs ? `?${qs}` : ''}`);
    return res.data;
  },

  async getGalleryById(id: string): Promise<GalleryItem> {
    const res = await request<{ success: boolean; data: GalleryItem }>(`/gallery/${encodeURIComponent(id)}`);
    return res.data;
  },

  async addGalleryItem(item: Partial<GalleryItem>): Promise<GalleryItem> {
    const res = await request<{ success: boolean; data: GalleryItem }>('/gallery', {
      method: 'POST',
      body: JSON.stringify(item)
    });
    return res.data;
  },

  async updateGalleryItem(id: string, item: Partial<GalleryItem>): Promise<GalleryItem> {
    const res = await request<{ success: boolean; data: GalleryItem }>(`/gallery/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify(item)
    });
    return res.data;
  },

  async deleteGalleryItem(id: string): Promise<void> {
    await request(`/gallery/${encodeURIComponent(id)}`, { method: 'DELETE' });
  },

  async setGalleryNote(id: string, note: string): Promise<GalleryItem> {
    const res = await request<{ success: boolean; data: GalleryItem }>(`/gallery/${encodeURIComponent(id)}/note`, {
      method: 'POST',
      body: JSON.stringify({ note })
    });
    return res.data;
  },

  async toggleGalleryBookmark(id: string, isSavedOffline?: boolean): Promise<GalleryItem> {
    const res = await request<{ success: boolean; data: GalleryItem }>(`/gallery/${encodeURIComponent(id)}/bookmark`, {
      method: 'PATCH',
      body: JSON.stringify({ isSavedOffline })
    });
    return res.data;
  },

  // Tasks
  async getTasks(): Promise<TaskReminder[]> {
    const res = await request<{ success: boolean; data: TaskReminder[] }>('/tasks');
    return res.data;
  },

  async addTask(task: Partial<TaskReminder>): Promise<TaskReminder> {
    const res = await request<{ success: boolean; data: TaskReminder }>('/tasks', {
      method: 'POST',
      body: JSON.stringify(task)
    });
    return res.data;
  },

  async updateTask(id: string, patch: Partial<TaskReminder>): Promise<TaskReminder> {
    const res = await request<{ success: boolean; data: TaskReminder }>(`/tasks/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify(patch)
    });
    return res.data;
  },

  async deleteTask(id: string): Promise<void> {
    await request(`/tasks/${encodeURIComponent(id)}`, { method: 'DELETE' });
  },

  // Analytics
  async getAnalytics(): Promise<AnalyticsData> {
    const res = await request<{ success: boolean; data: AnalyticsData }>('/analytics');
    return res.data;
  },

  async updateAnalytics(analytics: Partial<AnalyticsData>): Promise<AnalyticsData> {
    const res = await request<{ success: boolean; data: AnalyticsData }>('/analytics', {
      method: 'PUT',
      body: JSON.stringify(analytics)
    });
    return res.data;
  },

  // Messages / Inquiries
  async getMessages(): Promise<ContactMessage[]> {
    const res = await request<{ success: boolean; data: ContactMessage[] }>('/messages');
    return res.data;
  },

  async sendMessage(msg: Partial<ContactMessage>): Promise<ContactMessage> {
    const res = await request<{ success: boolean; data: ContactMessage }>('/messages', {
      method: 'POST',
      body: JSON.stringify(msg)
    });
    return res.data;
  },

  async updateMessageStatus(id: string, status: string): Promise<ContactMessage> {
    const res = await request<{ success: boolean; data: ContactMessage }>(`/messages/${encodeURIComponent(id)}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status })
    });
    return res.data;
  },

  async deleteMessage(id: string): Promise<void> {
    await request(`/messages/${encodeURIComponent(id)}`, { method: 'DELETE' });
  },

  // Active Sessions
  async getSessions(): Promise<ActiveSession[]> {
    const res = await request<{ success: boolean; data: ActiveSession[] }>('/sessions');
    return res.data;
  },

  async addSession(session: Partial<ActiveSession>): Promise<ActiveSession> {
    const res = await request<{ success: boolean; data: ActiveSession }>('/sessions', {
      method: 'POST',
      body: JSON.stringify(session)
    });
    return res.data;
  },

  async deleteSession(id: string): Promise<void> {
    await request(`/sessions/${encodeURIComponent(id)}`, { method: 'DELETE' });
  },

  // Newsletter Subscribers
  async getSubscribers(): Promise<NewsletterSubscriber[]> {
    const res = await request<{ success: boolean; data: NewsletterSubscriber[] }>('/subscribers');
    return res.data;
  },

  async addSubscriber(email: string): Promise<{ subscriber: NewsletterSubscriber; alreadyExists: boolean }> {
    const res = await request<{ success: boolean; alreadyExists: boolean; data: NewsletterSubscriber }>('/subscribers', {
      method: 'POST',
      body: JSON.stringify({ email })
    });
    return { subscriber: res.data, alreadyExists: Boolean(res.alreadyExists) };
  },

  async deleteSubscriber(id: string): Promise<void> {
    await request(`/subscribers/${encodeURIComponent(id)}`, { method: 'DELETE' });
  },

  // Researcher Submissions
  async getSubmissions(): Promise<ResearcherSubmission[]> {
    const res = await request<{ success: boolean; data: ResearcherSubmission[] }>('/submissions');
    return res.data;
  },

  async addSubmission(submission: Partial<ResearcherSubmission>): Promise<ResearcherSubmission> {
    const res = await request<{ success: boolean; data: ResearcherSubmission }>('/submissions', {
      method: 'POST',
      body: JSON.stringify(submission)
    });
    return res.data;
  },

  async reviewSubmission(
    id: string,
    status: 'approved' | 'rejected',
    notes?: string,
    reviewedBy?: string
  ): Promise<ResearcherSubmission> {
    const res = await request<{ success: boolean; data: ResearcherSubmission }>(`/submissions/${encodeURIComponent(id)}/review`, {
      method: 'PATCH',
      body: JSON.stringify({ status, notes, reviewedBy })
    });
    return res.data;
  },

  // Settings
  async getSettings(): Promise<SystemSettings> {
    const res = await request<{ success: boolean; data: SystemSettings }>('/settings');
    return res.data;
  },

  async updateSettings(settings: Partial<SystemSettings>): Promise<SystemSettings> {
    const res = await request<{ success: boolean; data: SystemSettings }>('/settings', {
      method: 'PUT',
      body: JSON.stringify(settings)
    });
    return res.data;
  },

  // Telemetry
  async getTelemetry(): Promise<TelemetryLog[]> {
    const res = await request<{ success: boolean; data: TelemetryLog[] }>('/telemetry');
    return res.data;
  },

  async logTelemetry(event: string, type: string = 'system', status: string = 'info'): Promise<TelemetryLog> {
    const res = await request<{ success: boolean; data: TelemetryLog }>('/telemetry', {
      method: 'POST',
      body: JSON.stringify({ event, type, status })
    });
    return res.data;
  },

  // Career, Academics, Awards
  async getCareer(): Promise<CareerMilestone[]> {
    const res = await request<{ success: boolean; data: CareerMilestone[] }>('/career-journey');
    return res.data;
  },

  async saveCareerMilestones(items: CareerMilestone[]): Promise<CareerMilestone[]> {
    const res = await request<{ success: boolean; data: CareerMilestone[] }>('/career-journey', {
      method: 'PUT',
      body: JSON.stringify(items)
    });
    return res.data;
  },

  async getAcademic(): Promise<AcademicDegree[]> {
    const res = await request<{ success: boolean; data: AcademicDegree[] }>('/academic-foundation');
    return res.data;
  },

  async saveAcademicFoundation(items: AcademicDegree[]): Promise<AcademicDegree[]> {
    const res = await request<{ success: boolean; data: AcademicDegree[] }>('/academic-foundation', {
      method: 'PUT',
      body: JSON.stringify(items)
    });
    return res.data;
  },

  async getAwards(): Promise<AwardItem[]> {
    const res = await request<{ success: boolean; data: AwardItem[] }>('/awards');
    return res.data;
  },

  async saveAwards(items: AwardItem[]): Promise<AwardItem[]> {
    const res = await request<{ success: boolean; data: AwardItem[] }>('/awards', {
      method: 'PUT',
      body: JSON.stringify(items)
    });
    return res.data;
  }
};
