export interface ResumeContact {
  name: string;
  email: string;
  phone: string;
  phoneIsWhatsapp?: boolean;
  linkedin: string;
  portfolio: string;
  location: string;
}

export interface ResumeExperience {
  role: string;
  company: string;
  startDate: string;
  endDate: string;
  bullets: string[];
}

export interface ResumeProject {
  name: string;
  url: string;
  description: string;
  bullets: string[];
}

export interface ResumeEducation {
  degree: string;
  institution: string;
  year: string;
  details?: string[];
}

export interface ResumeCertificate {
  name: string;
  institution: string;
  year: string;
}

export interface ResumeLanguage {
  language: string;
  level: string;
}

export interface ResumeData {
  contact: ResumeContact;
  summary: string;
  experiences: ResumeExperience[];
  projects: ResumeProject[];
  skills: {
    hard: string[];
    soft: string[];
  };
  education: ResumeEducation[];
  certificates: ResumeCertificate[];
  languages: ResumeLanguage[];
}

export interface AnalysisStrength {
  title: string;
  description: string;
}

export interface AnalysisResult {
  atsScore: number;
  probability: 'Alta' | 'Média' | 'Baixa';
  screeningReason: string;
  matchScore: number | null;
  matchAnalysis: string | null;
  foundKeywords: string[] | null;
  missingKeywords: string[] | null;
  strengths: AnalysisStrength[];
  keywordOps: string[];
  tips: string[];
}

export interface PdfMetadata {
  pageCount: number;
  parsedPageCount?: number;
  imageCount: number;
  links?: string[];
  likelyTwoColumns: boolean;
  possibleSidebar: boolean;
  sections?: Record<string, boolean>;
  warnings: string[];
}

export interface KeywordComparison {
  totalJobKeywords: number;
  beforeMatched: string[];
  afterMatched: string[];
  addedKeywords: string[];
  preservedKeywords: string[];
  missingKeywords: string[];
  beforeCoverage: number;
  afterCoverage: number;
  deltaCoverage: number;
}

export type OutputLanguageId = 'pt-BR' | 'en' | 'es';
export type SelectableLanguageId = 'auto' | OutputLanguageId;
