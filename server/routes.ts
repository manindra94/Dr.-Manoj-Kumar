import { Router, Request, Response } from 'express';
import { backendStorage } from './storage';

export const apiRouter = Router();

function cleanString(val: unknown, maxLen: number, fallback = ''): string {
  if (typeof val !== 'string') return fallback;
  return val.trim().slice(0, maxLen);
}

const SAFE_RASTER_DATA_URL = /^data:image\/(png|jpe?g|webp|gif|bmp);base64,/i;
const ORCID_ID_PATTERN = /^\d{4}-\d{4}-\d{4}-\d{3}[\dX]$/i;

function isSafeUrl(url: unknown): boolean {
  if (typeof url !== 'string' || !url.trim()) return true;
  const trimmed = url.trim();
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) return true;
  if (SAFE_RASTER_DATA_URL.test(trimmed)) return true;
  if (trimmed.toLowerCase().startsWith('data:')) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

function isSafeOrcid(val: unknown): boolean {
  if (typeof val !== 'string' || !val.trim()) return true;
  const trimmed = val.trim();
  return ORCID_ID_PATTERN.test(trimmed) || isSafeUrl(trimmed);
}

function parseNonNegativeIndex(raw: string): number | null {
  if (!/^\d+$/.test(raw)) return null;
  const parsed = Number.parseInt(raw, 10);
  return Number.isSafeInteger(parsed) && parsed >= 0 ? parsed : null;
}

function isPlainObject(val: unknown): val is Record<string, any> {
  return Boolean(val) && typeof val === 'object' && !Array.isArray(val);
}

function isValidEmail(email: unknown): boolean {
  if (typeof email !== 'string') return false;
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

function sanitizeProfilePatch(body: any) {
  const allowed: Record<string, any> = {};
  if (typeof body.name === 'string') allowed.name = cleanString(body.name, 120);
  if (typeof body.title === 'string') allowed.title = cleanString(body.title, 160);
  if (typeof body.department === 'string') allowed.department = cleanString(body.department, 200);
  if (typeof body.institution === 'string') allowed.institution = cleanString(body.institution, 240);
  if (typeof body.appointmentPeriod === 'string') allowed.appointmentPeriod = cleanString(body.appointmentPeriod, 80);
  if (typeof body.bioHeadline === 'string') allowed.bioHeadline = cleanString(body.bioHeadline, 200);
  if (typeof body.bioDescription === 'string') allowed.bioDescription = cleanString(body.bioDescription, 2000);
  if (typeof body.heroTagline === 'string') allowed.heroTagline = cleanString(body.heroTagline, 240);
  if (typeof body.heroDescription === 'string') allowed.heroDescription = cleanString(body.heroDescription, 2000);
  if (typeof body.avatarUrl === 'string' && isSafeUrl(body.avatarUrl)) {
    allowed.avatarUrl = cleanString(body.avatarUrl, body.avatarUrl.startsWith('data:image/') ? 2500000 : 1000);
  }
  if (Array.isArray(body.specializations)) {
    allowed.specializations = body.specializations.slice(0, 12).map((s: unknown) => cleanString(s, 60)).filter(Boolean);
  }
  if (Array.isArray(body.affiliations)) {
    allowed.affiliations = body.affiliations.slice(0, 15).map((s: unknown) => cleanString(s, 300)).filter(Boolean);
  }
  if (Array.isArray(body.researchExpertise)) {
    allowed.researchExpertise = body.researchExpertise.slice(0, 12).map((item: any, idx: number) => ({
      id: cleanString(item?.id, 60, `exp-${idx + 1}`),
      title: cleanString(item?.title, 120, 'Research Focus'),
      description: cleanString(item?.description, 500, ''),
      icon: cleanString(item?.icon, 40, 'flame')
    }));
  }
  if (body.stats && typeof body.stats === 'object') {
    allowed.stats = {
      yearsExperience: cleanString(body.stats.yearsExperience, 20),
      affiliation: cleanString(body.stats.affiliation, 80),
      patentsFiled: cleanString(body.stats.patentsFiled, 20),
      citations: cleanString(body.stats.citations, 30),
      ...(body.stats.totalCitationsCount !== undefined ? { totalCitationsCount: Number(body.stats.totalCitationsCount) || 0 } : {}),
      ...(body.stats.technicalPublicationsCount !== undefined ? { technicalPublicationsCount: Number(body.stats.technicalPublicationsCount) || 0 } : {}),
      ...(body.stats.industrialPatentsCount !== undefined ? { industrialPatentsCount: Number(body.stats.industrialPatentsCount) || 0 } : {}),
      ...(body.stats.activeProjects !== undefined ? { activeProjects: Number(body.stats.activeProjects) || 0 } : {})
    };
  }
  if (body.links && typeof body.links === 'object') {
    const links: Record<string, string> = {};
    for (const k of ['orcid', 'googleScholar', 'researchGate', 'csirProfile', 'linkedIn']) {
      if (typeof body.links[k] === 'string' && (k === 'orcid' ? isSafeOrcid(body.links[k]) : isSafeUrl(body.links[k]))) {
        links[k] = cleanString(body.links[k], 300);
      }
    }
    allowed.links = links;
  }
  if (body.contact && typeof body.contact === 'object') {
    allowed.contact = {
      address: cleanString(body.contact.address, 400),
      emailPrimary: cleanString(body.contact.emailPrimary, 160),
      emailSecondary: cleanString(body.contact.emailSecondary, 160),
      phone: cleanString(body.contact.phone, 60),
      phoneExt: cleanString(body.contact.phoneExt, 60),
      labHours: cleanString(body.contact.labHours, 160),
      instituteSubtitle: cleanString(body.contact.instituteSubtitle, 200),
      instituteDescription: cleanString(body.contact.instituteDescription, 600)
    };
  }
  return allowed;
}

// Health & SQLite Diagnostics
apiRouter.get('/health', (_req: Request, res: Response) => {
  try {
    const health = backendStorage.getHealth();
    res.json({
      ...health,
      service: 'Dr. Manoj Kumar CSIR-IMMT Research Portfolio API',
      timestamp: new Date().toISOString()
    });
  } catch (err: any) {
    res.status(500).json({ status: 'error', error: err?.message || 'Health check error' });
  }
});

// Full Bootstrap Data Payload
apiRouter.get('/bootstrap', (_req: Request, res: Response) => {
  try {
    const data = backendStorage.getBootstrapData();
    res.json({ success: true, data });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message || 'Bootstrap error' });
  }
});

// Global Cross-Entity Search
apiRouter.get('/search', (req: Request, res: Response) => {
  try {
    const q = cleanString(req.query.q, 200);
    const data = backendStorage.searchAll(q);
    res.json({ success: true, query: q, data });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message || 'Search error' });
  }
});

// Factory Reset
apiRouter.post('/reset', (_req: Request, res: Response) => {
  try {
    const fresh = backendStorage.resetToDefaults();
    res.json({ success: true, message: 'All portfolio datasets reset to scientific initial state', data: fresh });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message || 'Reset error' });
  }
});

// ==========================================
// 1. Profile Endpoints
// ==========================================
apiRouter.get('/profile', (_req: Request, res: Response) => {
  try {
    res.json({ success: true, data: backendStorage.getProfile() });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message });
  }
});

apiRouter.put('/profile', (req: Request, res: Response) => {
  try {
    if (!isPlainObject(req.body)) {
      res.status(400).json({ success: false, error: 'Invalid profile payload' });
      return;
    }
    const sanitized = sanitizeProfilePatch(req.body);
    const updated = backendStorage.updateProfile(sanitized);
    backendStorage.addTelemetry('Scientist profile updated in SQLite database', 'system', 'success');
    res.json({ success: true, data: updated });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message });
  }
});

// ==========================================
// 2. Homepage Content Endpoints
// ==========================================
apiRouter.get('/homepage', (_req: Request, res: Response) => {
  try {
    res.json({ success: true, data: backendStorage.getHomepageContent() });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message });
  }
});

apiRouter.put('/homepage', (req: Request, res: Response) => {
  try {
    if (!isPlainObject(req.body)) {
      res.status(400).json({ success: false, error: 'Invalid homepage payload' });
      return;
    }
    const patch: Record<string, string> = {};
    if (typeof req.body?.heroTagline === 'string') patch.heroTagline = cleanString(req.body.heroTagline, 240);
    if (typeof req.body?.heroDescription === 'string') patch.heroDescription = cleanString(req.body.heroDescription, 2000);
    if (typeof req.body?.announcement === 'string') patch.announcement = cleanString(req.body.announcement, 500);
    if (typeof req.body?.copyrightText === 'string') patch.copyrightText = cleanString(req.body.copyrightText, 240);

    const updated = backendStorage.updateHomepageContent(patch);
    backendStorage.addTelemetry('Homepage announcement and banner updated', 'system', 'success');
    res.json({ success: true, data: updated });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message });
  }
});

// ==========================================
// 3. Technical Verticals Endpoints
// ==========================================
apiRouter.get('/technical-verticals', (_req: Request, res: Response) => {
  try {
    res.json({ success: true, data: backendStorage.getTechnicalVerticals() });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message });
  }
});

apiRouter.put('/technical-verticals', (req: Request, res: Response) => {
  try {
    if (!Array.isArray(req.body)) {
      res.status(400).json({ success: false, error: 'Technical verticals must be an array' });
      return;
    }
    const clean = req.body.slice(0, 12).map((v: any) => ({
      category: cleanString(v?.category, 80, 'RESEARCH AREA'),
      title: cleanString(v?.title, 160, 'Technical Vertical'),
      description: cleanString(v?.description, 1000, ''),
      methods: Array.isArray(v?.methods) ? v.methods.slice(0, 15).map((m: unknown) => cleanString(m, 60)).filter(Boolean) : []
    }));
    const updated = backendStorage.updateTechnicalVerticals(clean);
    backendStorage.addTelemetry('Technical verticals updated in SQLite', 'system', 'success');
    res.json({ success: true, data: updated });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message });
  }
});

// ==========================================
// 4. Publications Endpoints
// ==========================================
apiRouter.get('/publications', (req: Request, res: Response) => {
  try {
    const { type, tag, search, year } = req.query;
    let parsedYear: number | undefined;
    if (year !== undefined && year !== '') {
      const n = Number(year);
      if (!Number.isInteger(n) || n < 1900 || n > 2100) {
        res.status(400).json({ success: false, error: 'Invalid year filter parameter' });
        return;
      }
      parsedYear = n;
    }
    const publications = backendStorage.getPublications({
      type: typeof type === 'string' ? type : undefined,
      tag: typeof tag === 'string' ? tag : undefined,
      search: typeof search === 'string' ? search : undefined,
      year: parsedYear
    });
    res.json({ success: true, count: publications.length, data: publications });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message });
  }
});

apiRouter.get('/publications/:id', (req: Request, res: Response) => {
  try {
    const pub = backendStorage.getPublicationById(req.params.id);
    if (!pub) {
      res.status(404).json({ success: false, error: 'Publication not found' });
      return;
    }
    res.json({ success: true, data: pub });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message });
  }
});

apiRouter.post('/publications', (req: Request, res: Response) => {
  try {
    if (!isPlainObject(req.body) || !req.body.title || typeof req.body.title !== 'string' || !req.body.title.trim()) {
      res.status(400).json({ success: false, error: 'Publication title is required' });
      return;
    }
    if (!isSafeUrl(req.body.url) || !isSafeUrl(req.body.coverImage)) {
      res.status(400).json({ success: false, error: 'Invalid URL scheme' });
      return;
    }
    const created = backendStorage.addPublication(req.body);
    backendStorage.addTelemetry(`New publication registered: "${created.title}"`, 'publication', 'success');
    res.status(201).json({ success: true, data: created });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message });
  }
});

apiRouter.put('/publications/:id', (req: Request, res: Response) => {
  try {
    if (!isPlainObject(req.body)) {
      res.status(400).json({ success: false, error: 'Invalid publication payload' });
      return;
    }
    if (req.body.title !== undefined && (typeof req.body.title !== 'string' || !req.body.title.trim())) {
      res.status(400).json({ success: false, error: 'Publication title cannot be empty' });
      return;
    }
    if ((req.body.url && !isSafeUrl(req.body.url)) || (req.body.coverImage && !isSafeUrl(req.body.coverImage))) {
      res.status(400).json({ success: false, error: 'Invalid URL scheme' });
      return;
    }
    const updated = backendStorage.updatePublication(req.params.id, req.body);
    if (!updated) {
      res.status(404).json({ success: false, error: 'Publication not found' });
      return;
    }
    backendStorage.addTelemetry(`Publication "${updated.title}" updated`, 'publication', 'success');
    res.json({ success: true, data: updated });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message });
  }
});

apiRouter.delete('/publications/:id', (req: Request, res: Response) => {
  try {
    const ok = backendStorage.deletePublication(req.params.id);
    if (!ok) {
      res.status(404).json({ success: false, error: 'Publication not found' });
      return;
    }
    backendStorage.addTelemetry(`Publication ${req.params.id} deleted`, 'publication', 'warning');
    res.json({ success: true, message: 'Publication deleted successfully' });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message });
  }
});

apiRouter.post('/publications/:id/note', (req: Request, res: Response) => {
  try {
    const note = cleanString(req.body?.note, 5000);
    const updated = backendStorage.setPublicationNote(req.params.id, note);
    if (!updated) {
      res.status(404).json({ success: false, error: 'Publication not found' });
      return;
    }
    res.json({ success: true, data: updated });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message });
  }
});

apiRouter.patch('/publications/:id/bookmark', (req: Request, res: Response) => {
  try {
    const updated = backendStorage.togglePublicationBookmark(
      req.params.id,
      typeof req.body?.isSavedOffline === 'boolean' ? req.body.isSavedOffline : undefined
    );
    if (!updated) {
      res.status(404).json({ success: false, error: 'Publication not found' });
      return;
    }
    res.json({ success: true, data: updated });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message });
  }
});

// ==========================================
// 5. Blog Posts & Lab Logs Endpoints
// ==========================================
apiRouter.get('/blog-posts', (req: Request, res: Response) => {
  try {
    const { status, tag, search } = req.query;
    const posts = backendStorage.getBlogPosts({
      status: status as string,
      tag: tag as string,
      search: search as string
    });
    res.json({ success: true, count: posts.length, data: posts });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message });
  }
});

apiRouter.get('/blog-posts/:id', (req: Request, res: Response) => {
  try {
    const post = backendStorage.getBlogPostById(req.params.id);
    if (!post) {
      res.status(404).json({ success: false, error: 'Blog post not found' });
      return;
    }
    res.json({ success: true, data: post });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message });
  }
});

apiRouter.post('/blog-posts', (req: Request, res: Response) => {
  try {
    if (!isPlainObject(req.body) || !req.body.title || typeof req.body.title !== 'string' || !req.body.title.trim()) {
      res.status(400).json({ success: false, error: 'Title is required' });
      return;
    }
    if (!isSafeUrl(req.body.imageUrl)) {
      res.status(400).json({ success: false, error: 'Invalid image URL' });
      return;
    }
    const created = backendStorage.addBlogPost(req.body);
    backendStorage.addTelemetry(`New lab log posted: "${created.title}"`, 'blog', 'success');
    res.status(201).json({ success: true, data: created });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message });
  }
});

apiRouter.put('/blog-posts/:id', (req: Request, res: Response) => {
  try {
    if (!isPlainObject(req.body)) {
      res.status(400).json({ success: false, error: 'Invalid blog post payload' });
      return;
    }
    if (req.body.title !== undefined && (typeof req.body.title !== 'string' || !req.body.title.trim())) {
      res.status(400).json({ success: false, error: 'Blog post title cannot be empty' });
      return;
    }
    if (req.body.imageUrl && !isSafeUrl(req.body.imageUrl)) {
      res.status(400).json({ success: false, error: 'Invalid image URL' });
      return;
    }
    const updated = backendStorage.updateBlogPost(req.params.id, req.body);
    if (!updated) {
      res.status(404).json({ success: false, error: 'Blog post not found' });
      return;
    }
    backendStorage.addTelemetry(`Lab log "${updated.title}" modified`, 'blog', 'success');
    res.json({ success: true, data: updated });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message });
  }
});

apiRouter.delete('/blog-posts/:id', (req: Request, res: Response) => {
  try {
    const ok = backendStorage.deleteBlogPost(req.params.id);
    if (!ok) {
      res.status(404).json({ success: false, error: 'Blog post not found' });
      return;
    }
    backendStorage.addTelemetry(`Lab log ${req.params.id} removed`, 'blog', 'warning');
    res.json({ success: true, message: 'Blog post removed' });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message });
  }
});

apiRouter.post('/blog-posts/:id/like', (req: Request, res: Response) => {
  try {
    const userId = cleanString(req.body?.userId, 128, 'anonymous');
    const result = backendStorage.likeBlogPost(req.params.id, userId);
    if (!result) {
      res.status(404).json({ success: false, error: 'Blog post not found' });
      return;
    }
    res.json({ success: true, data: result });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message });
  }
});

apiRouter.patch('/blog-posts/:id/bookmark', (req: Request, res: Response) => {
  try {
    const updated = backendStorage.toggleBlogBookmark(
      req.params.id,
      typeof req.body?.isSavedOffline === 'boolean' ? req.body.isSavedOffline : undefined
    );
    if (!updated) {
      res.status(404).json({ success: false, error: 'Blog post not found' });
      return;
    }
    res.json({ success: true, data: updated });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message });
  }
});

apiRouter.post('/blog-posts/:id/comments', (req: Request, res: Response) => {
  try {
    const text = cleanString(req.body?.text || req.body?.content, 2000);
    if (!text) {
      res.status(400).json({ success: false, error: 'Comment text is required' });
      return;
    }
    const comment = backendStorage.addBlogComment(req.params.id, { ...req.body, text, content: text });
    if (!comment) {
      res.status(404).json({ success: false, error: 'Blog post not found' });
      return;
    }
    res.status(201).json({ success: true, data: comment });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message });
  }
});

// ==========================================
// 6. Micrograph & Material Gallery Endpoints
// ==========================================
apiRouter.get('/gallery', (req: Request, res: Response) => {
  try {
    const { category, search } = req.query;
    const items = backendStorage.getGallery({
      category: category as string,
      search: search as string
    });
    res.json({ success: true, count: items.length, data: items });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message });
  }
});

apiRouter.get('/gallery/:id', (req: Request, res: Response) => {
  try {
    const item = backendStorage.getGalleryById(req.params.id);
    if (!item) {
      res.status(404).json({ success: false, error: 'Gallery item not found' });
      return;
    }
    res.json({ success: true, data: item });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message });
  }
});

apiRouter.post('/gallery', (req: Request, res: Response) => {
  try {
    if (!isPlainObject(req.body) || !req.body.title || typeof req.body.title !== 'string' || !req.body.title.trim()) {
      res.status(400).json({ success: false, error: 'Figure title is required' });
      return;
    }
    if (!isSafeUrl(req.body.imageUrl)) {
      res.status(400).json({ success: false, error: 'Invalid image URL' });
      return;
    }
    const created = backendStorage.addGalleryItem(req.body);
    backendStorage.addTelemetry(`Micrograph uploaded to gallery: "${created.title}"`, 'gallery', 'success');
    res.status(201).json({ success: true, data: created });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message });
  }
});

apiRouter.put('/gallery/:id', (req: Request, res: Response) => {
  try {
    if (!isPlainObject(req.body)) {
      res.status(400).json({ success: false, error: 'Invalid gallery payload' });
      return;
    }
    if (req.body.title !== undefined && (typeof req.body.title !== 'string' || !req.body.title.trim())) {
      res.status(400).json({ success: false, error: 'Figure title cannot be empty' });
      return;
    }
    if (req.body.imageUrl && !isSafeUrl(req.body.imageUrl)) {
      res.status(400).json({ success: false, error: 'Invalid image URL' });
      return;
    }
    const updated = backendStorage.updateGalleryItem(req.params.id, req.body);
    if (!updated) {
      res.status(404).json({ success: false, error: 'Gallery item not found' });
      return;
    }
    res.json({ success: true, data: updated });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message });
  }
});

apiRouter.delete('/gallery/:id', (req: Request, res: Response) => {
  try {
    const ok = backendStorage.deleteGalleryItem(req.params.id);
    if (!ok) {
      res.status(404).json({ success: false, error: 'Gallery item not found' });
      return;
    }
    res.json({ success: true, message: 'Gallery item deleted' });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message });
  }
});

apiRouter.post('/gallery/:id/note', (req: Request, res: Response) => {
  try {
    const note = cleanString(req.body?.note, 5000);
    const updated = backendStorage.setGalleryNote(req.params.id, note);
    if (!updated) {
      res.status(404).json({ success: false, error: 'Gallery item not found' });
      return;
    }
    res.json({ success: true, data: updated });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message });
  }
});

apiRouter.patch('/gallery/:id/bookmark', (req: Request, res: Response) => {
  try {
    const updated = backendStorage.toggleGalleryBookmark(
      req.params.id,
      typeof req.body?.isSavedOffline === 'boolean' ? req.body.isSavedOffline : undefined
    );
    if (!updated) {
      res.status(404).json({ success: false, error: 'Gallery item not found' });
      return;
    }
    res.json({ success: true, data: updated });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message });
  }
});

// ==========================================
// 7. Career Milestones Endpoints
// ==========================================
apiRouter.get('/career-journey', (_req: Request, res: Response) => {
  try {
    res.json({ success: true, data: backendStorage.getCareerJourney() });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message });
  }
});

apiRouter.put('/career-journey', (req: Request, res: Response) => {
  try {
    if (!Array.isArray(req.body)) {
      res.status(400).json({ success: false, error: 'Career journey must be an array' });
      return;
    }
    const clean = req.body.slice(0, 40).map((m: any) => ({
      period: cleanString(m?.period, 80),
      title: cleanString(m?.title, 160),
      institution: cleanString(m?.institution, 200),
      description: cleanString(m?.description, 1500),
      isCurrent: Boolean(m?.isCurrent)
    }));
    const updated = backendStorage.replaceCareerJourney(clean);
    backendStorage.addTelemetry('Career milestones synchronized in SQLite', 'system', 'success');
    res.json({ success: true, data: updated });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message });
  }
});

apiRouter.post('/career-journey', (req: Request, res: Response) => {
  try {
    const updated = backendStorage.addCareerMilestone(req.body);
    res.status(201).json({ success: true, data: updated });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message });
  }
});

apiRouter.put('/career-journey/:index', (req: Request, res: Response) => {
  try {
    const idx = parseNonNegativeIndex(req.params.index);
    if (idx === null) {
      res.status(400).json({ success: false, error: 'Invalid milestone index' });
      return;
    }
    const updated = backendStorage.updateCareerMilestone(idx, req.body);
    if (!updated) {
      res.status(404).json({ success: false, error: 'Milestone not found' });
      return;
    }
    res.json({ success: true, data: updated });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message });
  }
});

apiRouter.delete('/career-journey/:index', (req: Request, res: Response) => {
  try {
    const idx = parseNonNegativeIndex(req.params.index);
    if (idx === null) {
      res.status(400).json({ success: false, error: 'Invalid milestone index' });
      return;
    }
    const ok = backendStorage.deleteCareerMilestone(idx);
    if (!ok) {
      res.status(404).json({ success: false, error: 'Milestone not found' });
      return;
    }
    res.json({ success: true, message: 'Career milestone deleted' });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message });
  }
});

// ==========================================
// 8. Academic Foundation Endpoints
// ==========================================
apiRouter.get('/academic-foundation', (_req: Request, res: Response) => {
  try {
    res.json({ success: true, data: backendStorage.getAcademicFoundation() });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message });
  }
});

apiRouter.put('/academic-foundation', (req: Request, res: Response) => {
  try {
    if (!Array.isArray(req.body)) {
      res.status(400).json({ success: false, error: 'Academic foundation must be an array' });
      return;
    }
    const clean = req.body.slice(0, 30).map((d: any) => ({
      period: cleanString(d?.period, 80),
      degree: cleanString(d?.degree, 200),
      institution: cleanString(d?.institution, 200),
      field: cleanString(d?.field, 200),
      description: cleanString(d?.description, 1500)
    }));
    const updated = backendStorage.replaceAcademicFoundation(clean);
    backendStorage.addTelemetry('Academic foundation synchronized in SQLite', 'system', 'success');
    res.json({ success: true, data: updated });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message });
  }
});

apiRouter.post('/academic-foundation', (req: Request, res: Response) => {
  try {
    const updated = backendStorage.addAcademicDegree(req.body);
    res.status(201).json({ success: true, data: updated });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message });
  }
});

apiRouter.put('/academic-foundation/:index', (req: Request, res: Response) => {
  try {
    const idx = parseNonNegativeIndex(req.params.index);
    if (idx === null) {
      res.status(400).json({ success: false, error: 'Invalid degree index' });
      return;
    }
    const updated = backendStorage.updateAcademicDegree(idx, req.body);
    if (!updated) {
      res.status(404).json({ success: false, error: 'Degree not found' });
      return;
    }
    res.json({ success: true, data: updated });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message });
  }
});

apiRouter.delete('/academic-foundation/:index', (req: Request, res: Response) => {
  try {
    const idx = parseNonNegativeIndex(req.params.index);
    if (idx === null) {
      res.status(400).json({ success: false, error: 'Invalid degree index' });
      return;
    }
    const ok = backendStorage.deleteAcademicDegree(idx);
    if (!ok) {
      res.status(404).json({ success: false, error: 'Degree not found' });
      return;
    }
    res.json({ success: true, message: 'Academic degree removed' });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message });
  }
});

// ==========================================
// 9. Awards & Honors Endpoints
// ==========================================
apiRouter.get('/awards', (_req: Request, res: Response) => {
  try {
    res.json({ success: true, data: backendStorage.getAwards() });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message });
  }
});

apiRouter.put('/awards', (req: Request, res: Response) => {
  try {
    if (!Array.isArray(req.body)) {
      res.status(400).json({ success: false, error: 'Awards must be an array' });
      return;
    }
    const clean = req.body.slice(0, 40).map((a: any) => ({
      year: cleanString(a?.year, 20),
      title: cleanString(a?.title, 200),
      description: cleanString(a?.description, 1500)
    }));
    const updated = backendStorage.replaceAwards(clean);
    backendStorage.addTelemetry('Awards & honors synchronized in SQLite', 'system', 'success');
    res.json({ success: true, data: updated });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message });
  }
});

apiRouter.post('/awards', (req: Request, res: Response) => {
  try {
    const updated = backendStorage.addAward(req.body);
    res.status(201).json({ success: true, data: updated });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message });
  }
});

apiRouter.put('/awards/:index', (req: Request, res: Response) => {
  try {
    const idx = parseNonNegativeIndex(req.params.index);
    if (idx === null) {
      res.status(400).json({ success: false, error: 'Invalid award index' });
      return;
    }
    const updated = backendStorage.updateAward(idx, req.body);
    if (!updated) {
      res.status(404).json({ success: false, error: 'Award not found' });
      return;
    }
    res.json({ success: true, data: updated });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message });
  }
});

apiRouter.delete('/awards/:index', (req: Request, res: Response) => {
  try {
    const idx = parseNonNegativeIndex(req.params.index);
    if (idx === null) {
      res.status(400).json({ success: false, error: 'Invalid award index' });
      return;
    }
    const ok = backendStorage.deleteAward(idx);
    if (!ok) {
      res.status(404).json({ success: false, error: 'Award not found' });
      return;
    }
    res.json({ success: true, message: 'Award removed' });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message });
  }
});

// ==========================================
// 10. Lab Tasks & Reminders Endpoints
// ==========================================
apiRouter.get('/tasks', (_req: Request, res: Response) => {
  try {
    const tasks = backendStorage.getTasks();
    res.json({ success: true, count: tasks.length, data: tasks });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message });
  }
});

apiRouter.post('/tasks', (req: Request, res: Response) => {
  try {
    if (!req.body?.title || typeof req.body.title !== 'string') {
      res.status(400).json({ success: false, error: 'Task title is required' });
      return;
    }
    const created = backendStorage.addTask(req.body);
    res.status(201).json({ success: true, data: created });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message });
  }
});

apiRouter.put('/tasks/:id', (req: Request, res: Response) => {
  try {
    const updated = backendStorage.updateTask(req.params.id, req.body);
    if (!updated) {
      res.status(404).json({ success: false, error: 'Task not found' });
      return;
    }
    res.json({ success: true, data: updated });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message });
  }
});

apiRouter.delete('/tasks/:id', (req: Request, res: Response) => {
  try {
    const ok = backendStorage.deleteTask(req.params.id);
    if (!ok) {
      res.status(404).json({ success: false, error: 'Task not found' });
      return;
    }
    res.json({ success: true, message: 'Task deleted' });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message });
  }
});

// ==========================================
// 11. Scientometrics & Analytics Endpoints
// ==========================================
apiRouter.get('/analytics', (_req: Request, res: Response) => {
  try {
    res.json({ success: true, data: backendStorage.getAnalytics() });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message });
  }
});

apiRouter.put('/analytics', (req: Request, res: Response) => {
  try {
    if (!isPlainObject(req.body)) {
      res.status(400).json({ success: false, error: 'Invalid analytics payload' });
      return;
    }
    const updated = backendStorage.updateAnalytics(req.body);
    backendStorage.addTelemetry('Scientometrics & analytics updated in SQLite', 'analytics', 'success');
    res.json({ success: true, data: updated });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message });
  }
});

// ==========================================
// 12. Inquiries & Contact Messages Endpoints
// ==========================================
apiRouter.get('/messages', (_req: Request, res: Response) => {
  try {
    const messages = backendStorage.getMessages();
    res.json({ success: true, count: messages.length, data: messages });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message });
  }
});

apiRouter.post('/messages', (req: Request, res: Response) => {
  try {
    if (!req.body?.name || !req.body?.message) {
      res.status(400).json({ success: false, error: 'Name and message are required' });
      return;
    }
    if (req.body.email && !isValidEmail(req.body.email)) {
      res.status(400).json({ success: false, error: 'Valid email address is required' });
      return;
    }
    const created = backendStorage.addMessage(req.body);
    backendStorage.addTelemetry(`New scientific collaboration inquiry from ${created.name}`, 'system', 'info');
    res.status(201).json({ success: true, data: created });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message });
  }
});

apiRouter.patch('/messages/:id/status', (req: Request, res: Response) => {
  try {
    const status = String(req.body?.status || '').toUpperCase();
    if (!['UNREAD', 'REVIEWED', 'ARCHIVED'].includes(status)) {
      res.status(400).json({ success: false, error: 'Invalid message status' });
      return;
    }
    const updated = backendStorage.updateMessageStatus(req.params.id, status);
    if (!updated) {
      res.status(404).json({ success: false, error: 'Message not found' });
      return;
    }
    res.json({ success: true, data: updated });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message });
  }
});

apiRouter.delete('/messages/:id', (req: Request, res: Response) => {
  try {
    const ok = backendStorage.deleteMessage(req.params.id);
    if (!ok) {
      res.status(404).json({ success: false, error: 'Message not found' });
      return;
    }
    res.json({ success: true, message: 'Message removed' });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message });
  }
});

// ==========================================
// 13. Active Sessions Endpoints
// ==========================================
apiRouter.get('/sessions', (_req: Request, res: Response) => {
  try {
    res.json({ success: true, data: backendStorage.getSessions() });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message });
  }
});

apiRouter.post('/sessions', (req: Request, res: Response) => {
  try {
    const created = backendStorage.addSession(req.body || {});
    backendStorage.addTelemetry(`Session registered: ${created.device}`, 'auth', 'success');
    res.status(201).json({ success: true, data: created });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message });
  }
});

apiRouter.delete('/sessions/:id', (req: Request, res: Response) => {
  try {
    const ok = backendStorage.deleteSession(req.params.id);
    if (!ok) {
      res.status(404).json({ success: false, error: 'Session not found' });
      return;
    }
    backendStorage.addTelemetry(`Session ${req.params.id} revoked`, 'auth', 'warning');
    res.json({ success: true, message: 'Session revoked' });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message });
  }
});

// ==========================================
// 14. Newsletter Subscribers Endpoints
// ==========================================
apiRouter.get('/subscribers', (_req: Request, res: Response) => {
  try {
    const subscribers = backendStorage.getSubscribers();
    res.json({ success: true, count: subscribers.length, data: subscribers });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message });
  }
});

apiRouter.post('/subscribers', (req: Request, res: Response) => {
  try {
    const email = cleanString(req.body?.email, 180);
    if (!isValidEmail(email)) {
      res.status(400).json({ success: false, error: 'Valid email address is required' });
      return;
    }
    const result = backendStorage.addSubscriber(email);
    if (!result.alreadyExists) {
      backendStorage.addTelemetry(`Newsletter dispatch subscribed: ${result.subscriber.email}`, 'system', 'success');
    }
    res.status(result.alreadyExists ? 200 : 201).json({
      success: true,
      alreadyExists: result.alreadyExists,
      data: result.subscriber
    });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message });
  }
});

apiRouter.delete('/subscribers/:id', (req: Request, res: Response) => {
  try {
    const ok = backendStorage.deleteSubscriber(req.params.id);
    if (!ok) {
      res.status(404).json({ success: false, error: 'Subscriber not found' });
      return;
    }
    res.json({ success: true, message: 'Subscriber removed' });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message });
  }
});

// ==========================================
// 15. Researcher Submissions Endpoints
// ==========================================
apiRouter.get('/submissions', (_req: Request, res: Response) => {
  try {
    const submissions = backendStorage.getSubmissions();
    res.json({ success: true, count: submissions.length, data: submissions });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message });
  }
});

apiRouter.post('/submissions', (req: Request, res: Response) => {
  try {
    if (!req.body?.researcher_name || !req.body?.researcher_email || !req.body?.title) {
      res.status(400).json({ success: false, error: 'Researcher name, email, and title are required' });
      return;
    }
    if (!isValidEmail(req.body.researcher_email)) {
      res.status(400).json({ success: false, error: 'Valid researcher email is required' });
      return;
    }
    const created = backendStorage.addSubmission(req.body);
    backendStorage.addTelemetry(`New researcher submission queued: "${created.title}"`, 'system', 'info');
    res.status(201).json({ success: true, data: created });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message });
  }
});

apiRouter.patch('/submissions/:id/review', (req: Request, res: Response) => {
  try {
    const status = req.body?.status;
    if (status !== 'approved' && status !== 'rejected') {
      res.status(400).json({ success: false, error: 'Review status must be approved or rejected' });
      return;
    }
    const updated = backendStorage.reviewSubmission(
      req.params.id,
      status,
      cleanString(req.body?.notes, 1000),
      cleanString(req.body?.reviewedBy, 120)
    );
    if (!updated) {
      res.status(404).json({ success: false, error: 'Submission not found' });
      return;
    }
    backendStorage.addTelemetry(`Submission "${updated.title}" marked ${status}`, 'system', status === 'approved' ? 'success' : 'warning');
    res.json({ success: true, data: updated });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message });
  }
});

// ==========================================
// 16. System Settings Endpoints
// ==========================================
apiRouter.get('/settings', (_req: Request, res: Response) => {
  try {
    res.json({ success: true, data: backendStorage.getSettings() });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message });
  }
});

apiRouter.put('/settings', (req: Request, res: Response) => {
  try {
    if (!isPlainObject(req.body)) {
      res.status(400).json({ success: false, error: 'Invalid settings payload' });
      return;
    }
    const updated = backendStorage.updateSettings(req.body);
    backendStorage.addTelemetry('System preferences saved to SQLite', 'system', 'success');
    res.json({ success: true, data: updated });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message });
  }
});

// ==========================================
// 17. Telemetry Logs Endpoints
// ==========================================
apiRouter.get('/telemetry', (_req: Request, res: Response) => {
  try {
    const logs = backendStorage.getTelemetry();
    res.json({ success: true, count: logs.length, data: logs });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message });
  }
});

apiRouter.post('/telemetry', (req: Request, res: Response) => {
  try {
    const event = cleanString(req.body?.event, 500, 'Generic Event');
    const type = cleanString(req.body?.type, 40, 'system');
    const status = cleanString(req.body?.status, 20, 'info');
    const log = backendStorage.addTelemetry(event, type, status);
    res.status(201).json({ success: true, data: log });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message });
  }
});

// Catch-all JSON 404 for unknown API endpoints
apiRouter.use((_req: Request, res: Response) => {
  res.status(404).json({ success: false, error: 'API endpoint not found' });
});
