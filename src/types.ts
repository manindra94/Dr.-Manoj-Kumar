export type ActiveTab = 'home' | 'about' | 'papers' | 'blog' | 'gallery' | 'settings' | 'analytics';

export type DisplayMode = 'dark' | 'light' | 'system';
export type AccentColor = 'gold' | 'cyan' | 'green' | 'purple';

export interface ResearchExpertiseItem {
  id: string;
  title: string;
  description: string;
  icon: 'flame' | 'microscope' | 'search' | 'cpu' | 'layers' | string;
}

export interface ContactDetails {
  address: string;
  emailPrimary: string;
  emailSecondary: string;
  phone: string;
  phoneExt: string;
  labHours: string;
  instituteSubtitle: string;
  instituteDescription: string;
}

export interface UserProfile {
  name: string;
  title: string;
  department: string;
  institution: string;
  appointmentPeriod: string;
  bioHeadline: string;
  bioDescription: string;
  specializations: string[];
  heroTagline: string;
  heroDescription: string;
  avatarUrl: string;
  stats: {
    yearsExperience: string;
    affiliation: string;
    patentsFiled: string;
    citations: string;
    totalCitationsCount?: number;
    technicalPublicationsCount?: number;
    industrialPatentsCount?: number;
    activeProjects?: number;
  };
  links: {
    orcid: string;
    googleScholar: string;
    researchGate: string;
    csirProfile: string;
    linkedIn: string;
  };
  contact?: ContactDetails;
  affiliations?: string[];
  researchExpertise?: ResearchExpertiseItem[];
}

export interface HomepageContent {
  heroTagline: string;
  heroDescription: string;
  announcement: string;
  copyrightText?: string;
  featuredVerticals?: TechnicalVertical[];
}

export interface Publication {
  id: string;
  title: string;
  type: 'Journal' | 'Patent' | 'Conference';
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

export interface BlogComment {
  id: string;
  userId?: string;
  userName?: string;
  authorName?: string;
  userRole?: string;
  authorRole?: string;
  text?: string;
  content?: string;
  date?: string;
  timestamp?: string;
  userAvatar?: string;
}

export interface BlogPost {
  id: string;
  logCode: string;
  title: string;
  excerpt: string;
  content: string;
  date: string;
  status: 'PUBLISHED' | 'DRAFTING' | 'INTERNAL_REVIEW';
  readTime: string;
  tags: string[];
  imageUrl?: string;
  coverImage?: string;
  isFeatured?: boolean;
  isSavedOffline?: boolean;
  likesCount?: number;
  likedBy?: string[];
  comments?: BlogComment[];
}

export interface CareerMilestone {
  period: string;
  title: string;
  institution: string;
  description: string;
  isCurrent?: boolean;
}

export interface AcademicDegree {
  period: string;
  degree: string;
  institution: string;
  field: string;
  description: string;
}

export interface AwardItem {
  year: string;
  title: string;
  description: string;
}

export interface GalleryItem {
  id: string;
  title: string;
  figureNo?: string;
  category: 'Cladding' | '3D Printing' | 'Microstructure' | 'Reactor' | 'SEM Scan' | string;
  imageUrl: string;
  description: string;
  scaleBar?: string;
  userNotes?: string;
  isSavedOffline?: boolean;
}

export interface DatasetRequest {
  id: string;
  paperId?: string;
  paperTitle?: string;
  requesterName: string;
  requesterEmail: string;
  institution?: string;
  datasetName?: string;
  purpose: string;
  date?: string;
  status: 'Pending' | 'Approved' | 'Rejected' | 'pending' | 'approved' | 'rejected';
}

export interface TechnicalVertical {
  title: string;
  category: string;
  description: string;
  methods: string[];
}

export interface ActiveSession {
  id: string;
  device: string;
  ip: string;
  location: string;
  authorizedAt: string;
  isCurrent: boolean;
  status: 'active' | 'idle' | 'terminated';
}

export interface TaskReminder {
  id: string;
  title: string;
  category: 'Research' | 'Paper Review' | 'Lab Experiment' | 'Grant Update' | string;
  dueTime: string;
  priority: 'High' | 'Medium' | 'Normal' | string;
  completed: boolean;
  encryptedPayload?: string;
}

export interface TelemetryLog {
  id: string;
  action?: string;
  event?: string;
  category?: string;
  type?: string;
  status: 'success' | 'warning' | 'error' | 'info';
  timestamp: string;
  details?: string;
}

export interface SystemSettings {
  displayMode: DisplayMode;
  accentColor: AccentColor;
  language: string;
  dataRegion: string;
  currency: string;
  timezone: string;
  typographyScale: number;
  highContrast: boolean;
  screenReaderOpt: boolean;
  autoPlayMedia: boolean;
  dataSaverMode: boolean;
  hardwarePasskeys: boolean;
  twoFactorAuth: boolean;
  globalDnd: boolean;
  dndSchedule: string;
  pushDms: boolean;
  pushMentions?: boolean;
  pushLikes?: boolean;
  deliveryFrequency?: string;
  publicProfile?: boolean;
  showResearchOutput?: boolean;
  cameraAccess?: boolean;
  microphoneAccess?: boolean;
  offlineSyncEnabled?: boolean;
  e2eEncryptionEnabled?: boolean;
  alertSound?: string;
  compactCards?: boolean;
  codeHighlights?: boolean;
  analyticsOptIn?: boolean;
  syncIntervalSec?: number;
  bandwidthTier?: string;
}

export interface ThermalLoadPoint {
  time: string;
  meltTemp: number;
  laserKw: number;
  powderRate: number;
}

export interface DomainDistributionItem {
  name: string;
  value: number;
  color: string;
}

export interface AnalyticsData {
  hIndex: number;
  i10Index: number;
  totalCitations: number;
  totalPublications: number;
  totalPatents: number;
  globalReaders: number;
  paperViews: string;
  activeProjects: number;
  grantFunding: string;
  grantFundingINR: string;
  industryProjects: number;
  internationalCollaborations: number;
  meltPoolTemp: string;
  meltPoolAlloy: string;
  annualOutputs: { [year: string]: number };
  monthlyViews: { month: string; views: number; downloads: number }[];
  citationTrends: { year: number; citations: number; papers?: number }[];
  thermalLoad: ThermalLoadPoint[];
  domainDistribution: DomainDistributionItem[];
}

export interface ContactMessage {
  id: string;
  name: string;
  email: string;
  organization?: string;
  subject: string;
  message: string;
  createdAt: string;
  status: 'UNREAD' | 'REVIEWED' | 'ARCHIVED';
  senderRole?: string;
}

export interface NewsletterSubscriber {
  id: string;
  email: string;
  subscribedAt: string;
  status: 'active' | 'unsubscribed';
}

export interface ResearcherSubmission {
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
