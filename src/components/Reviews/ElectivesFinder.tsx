import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowDownUp, CalendarDays, ExternalLink, Info, Laptop, Loader2, MapPin, Search, Sparkles, Users, Wallet,
} from 'lucide-react';
import Modal from '../Modal';
import {
  CreditsBand, Elective, ElectiveDetails, ElectiveFilters, ElectiveSort, FIELDS, LANGUAGE_LABELS, MAIN_FIELDS,
  METHOD_LABELS, Method, SOURCE_LABELS, Source, electivesApi, formatCredits, htmlToText,
} from '../../services/electivesApi';
import { ratingTone } from '../../services/reviewsApi';
import { MessageKey, useT } from '../../i18n';
import { apiErrorText } from '../../i18n/apiErrors';

const SORTS: { key: ElectiveSort; label: MessageKey }[] = [
  { key: 'quick', label: 'electives.sort.quick' },
  { key: 'credits', label: 'electives.sort.credits' },
  { key: 'name', label: 'electives.sort.name' },
];
const CREDIT_BANDS: { key: CreditsBand | null; label: string }[] = [
  { key: null, label: '' }, { key: '1-3', label: '1–3' }, { key: '4-5', label: '4–5' }, { key: '6+', label: '6+' },
];
const METHODS: Method[] = ['online', 'independent', 'distance'];
const SOURCES: Source[] = ['opintopolku', 'moocfi'];
const PAGE_SIZE = 20;
const FIELDS_KEY = 'eduquest-elective-fields';

// The chosen fields are a per-browser convenience: remembered if storage works, harmless if not
const loadFields = (): string[] => {
  try {
    const saved = JSON.parse(localStorage.getItem(FIELDS_KEY) ?? '[]');
    return Array.isArray(saved) ? saved.filter((c) => FIELDS.some((f) => f.code === c)) : [];
  } catch {
    return [];
  }
};
const saveFields = (fields: string[]) => {
  try { localStorage.setItem(FIELDS_KEY, JSON.stringify(fields)); } catch { /* storage unavailable */ }
};

const chip = (active: boolean) =>
  `rounded-full border px-3 py-1.5 text-xs font-medium transition-colors ${active
    ? 'border-indigo-600 bg-indigo-600 text-white dark:border-indigo-500 dark:bg-indigo-500'
    : 'border-gray-200 bg-white text-gray-700 hover:border-gray-300 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-300'}`;

/** Details of one course: fetched from Opintopolku (through the API) when opened. */
const ElectiveDetailsView: React.FC<{ course: Elective }> = ({ course }) => {
  const [details, setDetails] = useState<ElectiveDetails | null>(null);
  const [error, setError] = useState<string | null>(null);
  const { t, formatNumber, formatDate } = useT();

  const isMooc = course.source === 'moocfi';

  useEffect(() => {
    if (isMooc || !course.implementation_oid) return;
    electivesApi.details(course.implementation_oid)
      .then(setDetails)
      .catch((err) => setError(apiErrorText(err, 'electives.detailsFailed')));
  }, [course.implementation_oid, isMooc]);

  const description = isMooc ? (course.description ?? '') : htmlToText(details?.description ?? null);
  const price = htmlToText(details?.price ?? null);
  const enrolUrl = details?.enrolment_url && /^https?:\/\//i.test(details.enrolment_url) ? details.enrolment_url : null;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap gap-2">
        <span className="chip bg-indigo-100 text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-200">{formatCredits(course.credits_min, course.credits_max, t)}</span>
        {course.methods.map((m) => (
          <span key={m} className="chip bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300">{t(METHOD_LABELS[m])}</span>
        ))}
        {isMooc && <span className="chip bg-sky-100 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300">mooc.fi</span>}
        {isMooc && course.language && LANGUAGE_LABELS[course.language] && (
          <span className="chip bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300">{t(LANGUAGE_LABELS[course.language])}</span>
        )}
        {details?.open_university && <span className="chip bg-sky-100 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300">{t('electives.openUniversity')}</span>}
        {(details?.enrolment_open ?? course.enrolment_open) && (
          <span className="chip bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">{isMooc ? t('electives.openNow') : t('electives.enrolmentOpen')}</span>
        )}
        {isMooc && !course.enrolment_open && (
          <span className="chip bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300">{t('electives.upcoming')}</span>
        )}
      </div>

      <p className="text-sm text-gray-600 dark:text-gray-400">{course.organisers.join(', ') || details?.organisation}</p>

      {course.review && (
        <div className="card-muted flex flex-wrap items-center gap-2 text-sm">
          <Users className="h-4 w-4 text-indigo-500" />
          <span className="text-gray-700 dark:text-gray-300">{t('electives.eduquestStudents', { n: course.review.count })}</span>
          <span className={`chip ${ratingTone(course.review.difficulty)}`}>{t('electives.difficultyN', { n: formatNumber(course.review.difficulty, 1) })}</span>
          <span className={`chip ${ratingTone(course.review.workload)}`}>{t('electives.workloadN', { n: formatNumber(course.review.workload, 1) })}</span>
        </div>
      )}

      {error && <p className="alert-error">{error}</p>}
      {isMooc && (
        <div className="card-muted flex items-start gap-2 text-sm text-gray-700 dark:text-gray-300">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-sky-500" />
          <p>
            {t('electives.moocInfo')}
            {course.start_date && <> {t('electives.starts', { date: formatDate(course.start_date) })}</>}
          </p>
        </div>
      )}

      {!isMooc && !details && !error && course.implementation_oid && (
        <p className="flex items-center gap-2 text-sm text-gray-500 dark:text-gray-400"><Loader2 className="h-4 w-4 animate-spin" /> {t('electives.loadingDetails')}</p>
      )}

      {isMooc && description && (
        <div>
          <h4 className="mb-1.5 font-semibold text-gray-900 dark:text-gray-100">{t('electives.about')}</h4>
          <p className="max-h-60 overflow-y-auto whitespace-pre-line text-sm leading-relaxed text-gray-700 dark:text-gray-300">{description}</p>
        </div>
      )}

      {details && (
        <>
          <dl className="grid gap-3 sm:grid-cols-2">
            {(details.start_date || details.end_date) && (
              <div className="card-muted !p-3">
                <dt className="stat-label flex items-center gap-1.5"><CalendarDays className="h-3.5 w-3.5" /> {t('electives.dates')}</dt>
                <dd className="mt-1 text-sm text-gray-900 dark:text-gray-100">
                  {[details.start_date, details.end_date].filter(Boolean).map((d) => formatDate(d!)).join(' – ')}
                </dd>
              </div>
            )}
            {price && (
              <div className="card-muted !p-3">
                <dt className="stat-label flex items-center gap-1.5"><Wallet className="h-3.5 w-3.5" /> {t('electives.price')}</dt>
                <dd className="mt-1 line-clamp-3 text-sm text-gray-900 dark:text-gray-100">{price}</dd>
              </div>
            )}
          </dl>
          {description && (
            <div>
              <h4 className="mb-1.5 font-semibold text-gray-900 dark:text-gray-100">{t('electives.about')}</h4>
              {/* Plain text only: the HTML from Opintopolku is never inserted into the page */}
              <p className="max-h-60 overflow-y-auto whitespace-pre-line text-sm leading-relaxed text-gray-700 dark:text-gray-300">{description}</p>
            </div>
          )}
        </>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-gray-100 pt-4 dark:border-gray-800">
        <p className="text-xs text-gray-500 dark:text-gray-400">
          {isMooc ? t('electives.sourceMooc') : t('electives.sourceOpintopolku')}
        </p>
        <div className="flex gap-2">
          <a href={course.url} target="_blank" rel="noreferrer" className={isMooc ? 'btn btn-primary' : 'btn btn-secondary'}>
            {isMooc ? t('electives.goToCourse') : 'Opintopolku'} <ExternalLink className="h-3.5 w-3.5" />
          </a>
          {enrolUrl && (
            <a href={enrolUrl} target="_blank" rel="noreferrer" className="btn btn-primary">
              {t('electives.enrol')} <ExternalLink className="h-3.5 w-3.5" />
            </a>
          )}
        </div>
      </div>
    </div>
  );
};

/** Higher-education courses from Opintopolku, with filters and EduQuest student ratings. */
const ElectivesFinder: React.FC = () => {
  const [filters, setFilters] = useState<ElectiveFilters>(() => ({
    q: '', methods: [], fields: loadFields(), sources: [], credits: '1-3', enrolmentOpen: true, sort: 'quick',
  }));
  const [moreFields, setMoreFields] = useState(() => filters.fields.some((c) => FIELDS.findIndex((f) => f.code === c) >= MAIN_FIELDS));
  const [query, setQuery] = useState('');
  const [items, setItems] = useState<Elective[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [unavailable, setUnavailable] = useState<Source[]>([]);
  const [open, setOpen] = useState<Elective | null>(null);
  const requestId = useRef(0);
  const { t, tn, formatNumber } = useT();

  // Search as the user types, but not on every keystroke
  useEffect(() => {
    const timer = setTimeout(() => setFilters((f) => (f.q === query ? f : { ...f, q: query })), 300);
    return () => clearTimeout(timer);
  }, [query]);

  // A new filter starts from page 1; "Show more" adds the next page
  const load = async (nextPage: number, append: boolean) => {
    const id = ++requestId.current;   // ignore answers to older searches
    setLoading(true);
    setError(null);
    try {
      const result = await electivesApi.search(filters, nextPage, PAGE_SIZE);
      if (id !== requestId.current) return;
      setItems((current) => (append ? [...current, ...result.items] : result.items));
      setTotal(result.total);
      setUnavailable(result.unavailable ?? []);
      setPage(nextPage);
    } catch (err) {
      if (id === requestId.current) setError(apiErrorText(err, 'electives.loadFailed'));
    } finally {
      if (id === requestId.current) setLoading(false);
    }
  };

  useEffect(() => { load(1, false); }, [filters]); // eslint-disable-line react-hooks/exhaustive-deps

  const toggleField = (code: string) =>
    setFilters((f) => {
      const fields = f.fields.includes(code) ? f.fields.filter((x) => x !== code) : [...f.fields, code];
      saveFields(fields);
      return { ...f, fields };
    });

  const toggleSource = (src: Source) =>
    setFilters((f) => ({ ...f, sources: f.sources.includes(src) ? f.sources.filter((x) => x !== src) : [...f.sources, src] }));

  const toggleMethod = (m: Method) =>
    setFilters((f) => ({ ...f, methods: f.methods.includes(m) ? f.methods.filter((x) => x !== m) : [...f.methods, m] }));

  return (
    <div className="space-y-6">
      <section className="card space-y-4">
        <div className="flex flex-col gap-2 sm:flex-row">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
            <input type="search" value={query} onChange={(e) => setQuery(e.target.value)}
              placeholder={t('electives.searchPlaceholder')} aria-label={t('electives.searchLabel')} className="input pl-10" />
          </div>
          <div className="relative sm:w-56">
            <ArrowDownUp className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
            <select value={filters.sort} onChange={(e) => setFilters((f) => ({ ...f, sort: e.target.value as ElectiveSort }))}
              aria-label={t('electives.sortLabel')} className="input appearance-none pl-10">
              {SORTS.map((s) => <option key={s.key} value={s.key}>{t(s.label)}</option>)}
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2" role="group" aria-label={t('electives.fieldGroup')}>
          <span className="stat-label mr-1">{t('electives.fieldLabel')}</span>
          {FIELDS.slice(0, moreFields ? FIELDS.length : MAIN_FIELDS).map((f) => (
            <button key={f.code} type="button" aria-pressed={filters.fields.includes(f.code)} onClick={() => toggleField(f.code)}
              className={chip(filters.fields.includes(f.code))}>
              {t(f.label)}
            </button>
          ))}
          <button type="button" onClick={() => setMoreFields(!moreFields)} aria-expanded={moreFields}
            className="px-1 text-xs font-medium text-indigo-600 hover:text-indigo-500 dark:text-indigo-400">
            {moreFields ? t('electives.fewerFields') : t('electives.moreFields')}
          </button>
          {filters.fields.length === 0 && (
            <span className="text-xs text-gray-500 dark:text-gray-400">{t('electives.pickField')}</span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
          <div className="flex flex-wrap items-center gap-2" role="group" aria-label={t('electives.methodGroup')}>
            <span className="stat-label mr-1">{t('electives.methodLabel')}</span>
            {METHODS.map((m) => (
              <button key={m} type="button" aria-pressed={filters.methods.includes(m)} onClick={() => toggleMethod(m)} className={chip(filters.methods.includes(m))}>
                {t(METHOD_LABELS[m])}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-2" role="group" aria-label={t('electives.creditsLabel')}>
            <span className="stat-label mr-1">{t('electives.creditsLabel')}</span>
            {CREDIT_BANDS.map((b) => (
              <button key={b.key ?? 'any'} type="button" aria-pressed={filters.credits === b.key}
                onClick={() => setFilters((f) => ({ ...f, credits: b.key }))} className={chip(filters.credits === b.key)}>
                {b.key === null ? t('electives.any') : b.label}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-2" role="group" aria-label={t('electives.sourceLabel')}>
            <span className="stat-label mr-1">{t('electives.sourceLabel')}</span>
            {SOURCES.map((src) => (
              <button key={src} type="button" aria-pressed={filters.sources.includes(src)} onClick={() => toggleSource(src)}
                className={chip(filters.sources.includes(src))}>
                {SOURCE_LABELS[src]}
              </button>
            ))}
          </div>
          <label className="flex cursor-pointer items-center gap-2 text-sm text-gray-700 dark:text-gray-300">
            <input type="checkbox" checked={filters.enrolmentOpen}
              onChange={(e) => setFilters((f) => ({ ...f, enrolmentOpen: e.target.checked }))}
              className="h-4 w-4 accent-indigo-600" />
            {t('electives.enrolmentOpenNow')}
          </label>
        </div>

        {filters.sort === 'quick' && (
          <p className="flex items-start gap-2 text-xs text-gray-500 dark:text-gray-400">
            <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            {t('electives.quickInfo')}
          </p>
        )}
      </section>

      <section className="card">
        <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="card-title">{loading && items.length === 0 ? t('electives.searching') : tn('common.courses', total)}</h2>
          <p className="text-xs text-gray-500 dark:text-gray-400">
            {t('electives.coursesFrom')}{' '}
            <a href="https://opintopolku.fi" target="_blank" rel="noreferrer" className="underline-offset-2 hover:underline">Opintopolku</a>
            {t('electives.and')}<a href="https://www.mooc.fi" target="_blank" rel="noreferrer" className="underline-offset-2 hover:underline">mooc.fi</a>
          </p>
        </div>

        {error && <p className="alert-error">{error}</p>}
        {!error && unavailable.length > 0 && (
          <p className="mb-3 flex items-center gap-2 rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-800 dark:bg-amber-500/10 dark:text-amber-300">
            <Info className="h-4 w-4 shrink-0" />
            {t('electives.unavailable', { sources: unavailable.map((src) => SOURCE_LABELS[src]).join(t('electives.and')) })}
          </p>
        )}

        {!error && !loading && items.length === 0 && (
          <div className="rounded-xl border border-dashed border-gray-300 px-4 py-12 text-center dark:border-gray-700">
            <p className="font-medium text-gray-900 dark:text-gray-100">{t('electives.noMatch')}</p>
            <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">{t('electives.noMatchHint')}</p>
          </div>
        )}

        <ul className="divide-y divide-gray-100 dark:divide-gray-800">
          {items.map((c) => (
            <li key={c.oid}>
              <button onClick={() => setOpen(c)}
                className="-mx-2 flex w-[calc(100%+1rem)] flex-wrap items-center gap-x-4 gap-y-2 rounded-xl px-2 py-3 text-left transition-colors hover:bg-gray-50 dark:hover:bg-gray-800/50">
                <span className="flex h-12 w-12 shrink-0 flex-col items-center justify-center rounded-xl bg-indigo-50 text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-200">
                  <span className="font-display text-base font-bold leading-none">
                    {c.credits_min ?? '–'}{c.credits_max !== null && c.credits_min !== null && c.credits_max !== c.credits_min && <span className="text-xs">–{c.credits_max}</span>}
                  </span>
                  <span className="text-[10px] leading-tight">{t('electives.creditsShort')}</span>
                </span>
                <div className="min-w-0 flex-1 basis-60">
                  <p className="line-clamp-2 font-medium text-gray-900 dark:text-gray-100" title={c.name}>{c.name}</p>
                  <p className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-gray-500 dark:text-gray-400">
                    <span className="flex items-center gap-1"><MapPin className="h-3 w-3" /> {c.organisers.slice(0, 2).join(', ') || t('electives.organiserMissing')}{c.organisers.length > 2 ? ` +${c.organisers.length - 2}` : ''}</span>
                    <span className="flex items-center gap-1"><Laptop className="h-3 w-3" /> {c.methods.map((m) => t(METHOD_LABELS[m])).join(' · ')}</span>
                  </p>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {c.source === 'moocfi' && <span className="chip bg-sky-100 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300">mooc.fi</span>}
                  {c.review && <span className={`chip ${ratingTone(c.review.difficulty)}`}><Users className="h-3 w-3" /> {formatNumber(c.review.difficulty, 1)}/5</span>}
                  {c.enrolment_open && <span className="chip bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">{c.source === 'moocfi' ? t('electives.openNow') : t('electives.enrolmentOpen')}</span>}
                </div>
              </button>
            </li>
          ))}
        </ul>

        {items.length < total && (
          <div className="mt-4 flex justify-center">
            <button onClick={() => load(page + 1, true)} disabled={loading} className="btn btn-secondary">
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
              {t('electives.showMoreLeft', { n: total - items.length })}
            </button>
          </div>
        )}
      </section>

      <Modal isOpen={open !== null} onClose={() => setOpen(null)} title={open?.name ?? t('reviews.course')} size="xl">
        {open && <ElectiveDetailsView key={open.oid} course={open} />}
      </Modal>
    </div>
  );
};

export default ElectivesFinder;
