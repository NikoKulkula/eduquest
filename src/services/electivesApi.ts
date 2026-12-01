import api from './api';
import type { MessageKey, Translator } from '../i18n';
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

/** Fields of education (Opintopolku level 1), in display order. The first three are shown up front. */
export const FIELD_CODES = ['06', '07', '05', '04', '03', '02', '01', '09', '10', '08', '00', '99'] as const;
export type FieldCode = typeof FIELD_CODES[number];
export const FIELDS: { code: FieldCode; label: MessageKey }[] = FIELD_CODES.map((code) => ({ code, label: `electives.field.${code}` }));
export const MAIN_FIELDS = 3;

export const SOURCE_LABELS: Record<Source, string> = { opintopolku: 'Opintopolku', moocfi: 'mooc.fi' };
export const LANGUAGE_LABELS: Record<string, MessageKey> = { fi: 'electives.lang.fi', en: 'electives.lang.en', sv: 'electives.lang.sv' };

export const METHOD_LABELS: Record<Method, MessageKey> = {
  online: 'electives.method.online',
  distance: 'electives.method.distance',
  independent: 'electives.method.independent',
};

export const formatCredits = (min: number | null, max: number | null, t: Translator['t']) => {
  if (min === null) return t('electives.creditsNotGiven');
  return max !== null && max !== min ? t('common.creditsRange', { min, max }) : t('common.credits', { n: min });
};

/** Opintopolku texts contain HTML. Parse without running it and keep only the text. */
export const htmlToText = (html: string | null) => {
  if (!html) return '';
  const doc = new DOMParser().parseFromString(html.replace(/<\/p>|<br\s*\/?>/gi, '\n'), 'text/html');
  return (doc.body.textContent ?? '').replace(/\n{3,}/g, '\n\n').trim();
};
