import api from './api';
import { CourseSummary } from './reviewsApi';

export type Method = 'online' | 'distance' | 'independent';
export type CreditsBand = '1-3' | '4-5' | '6+';
export type ElectiveSort = 'quick' | 'credits' | 'name';
export type Source = 'opintopolku' | 'moocfi';

export interface Elective {
  oid: string;
  name: string;
  credits_min: number | null;
  credits_max: number | null;
  organisers: string[];
  towns: string[];
  methods: Method[];
  fields: string[];
  enrolment_open: boolean;
  implementation_oid: string | null;
  implementations: number;
  url: string;
  source: Source;
  description: string | null;   // mooc.fi only: comes with the list
  start_date: string | null;    // mooc.fi only
  language: string | null;      // mooc.fi only
  review: CourseSummary | null;
}

export interface ElectiveSearch {
  total: number;
  page: number;
  size: number;
  items: Elective[];
  fetched_at: Partial<Record<Source, string>>;
  unavailable: Source[];
  sources: { id: Source; name: string; url: string }[];
}

export interface ElectiveDetails {
  oid: string;
  name: string;
  description: string;        // HTML from Opintopolku; always shown as plain text
  open_university: boolean;
  enrolment_open: boolean;
  enrolment_url: string | null;
  start_date: string | null;
  end_date: string | null;
  price: string | null;       // may contain HTML; shown as plain text
  teaching_method: string | null;
  organisation: string | null;
}

export interface ElectiveFilters {
  q: string;
  methods: Method[];
  fields: string[];   // field-of-education codes, e.g. '06' = ICT
  sources: Source[];  // empty = all
  credits: CreditsBand | null;
  enrolmentOpen: boolean;
  sort: ElectiveSort;
}

export const electivesApi = {
  async search(filters: ElectiveFilters, page: number, size = 20): Promise<ElectiveSearch> {
    const params = new URLSearchParams({ sort: filters.sort, page: String(page), size: String(size), lang: 'fi' });
    if (filters.q.trim()) params.set('q', filters.q.trim());
    filters.methods.forEach((m) => params.append('method', m));
    filters.fields.forEach((f) => params.append('field', f));
    filters.sources.forEach((s) => params.append('source', s));
    if (filters.credits) params.set('credits', filters.credits);
    if (filters.enrolmentOpen) params.set('enrolment_open', 'true');
    return (await api.get<ElectiveSearch>('/electives', { params })).data;
  },
  async details(implementationOid: string): Promise<ElectiveDetails> {
    return (await api.get<ElectiveDetails>(`/electives/implementations/${implementationOid}`, { params: { lang: 'fi' } })).data;
  },
};

/** Fields of education (Opintopolku level 1). The first three are shown up front. */
export const FIELDS: { code: string; label: string }[] = [
  { code: '06', label: 'ICT' },
  { code: '07', label: 'Engineering' },
  { code: '05', label: 'Natural sciences' },
  { code: '04', label: 'Business & law' },
  { code: '03', label: 'Social sciences' },
  { code: '02', label: 'Humanities & arts' },
  { code: '01', label: 'Education' },
  { code: '09', label: 'Health & welfare' },
  { code: '10', label: 'Services' },
  { code: '08', label: 'Agriculture & forestry' },
  { code: '00', label: 'General education' },
  { code: '99', label: 'Other' },
];
export const MAIN_FIELDS = 3;

export const SOURCE_LABELS: Record<Source, string> = { opintopolku: 'Opintopolku', moocfi: 'mooc.fi' };
export const LANGUAGE_LABELS: Record<string, string> = { fi: 'Finnish', en: 'English', sv: 'Swedish' };

export const METHOD_LABELS: Record<Method, string> = {
  online: 'Online',
  distance: 'Distance',
  independent: 'Self-paced',
};

export const formatCredits = (min: number | null, max: number | null) => {
  if (min === null) return 'Credits not given';
  const fmt = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1));
  return max !== null && max !== min ? `${fmt(min)}–${fmt(max)} cr` : `${fmt(min)} cr`;
};

/** Opintopolku texts contain HTML. Parse without running it and keep only the text. */
export const htmlToText = (html: string | null) => {
  if (!html) return '';
  const doc = new DOMParser().parseFromString(html.replace(/<\/p>|<br\s*\/?>/gi, '\n'), 'text/html');
  return (doc.body.textContent ?? '').replace(/\n{3,}/g, '\n\n').trim();
};
