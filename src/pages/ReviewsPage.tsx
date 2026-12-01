import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Link } from 'react-router-dom';
import {
  ArrowDownUp, CheckCircle2, ChevronRight, Compass, MessageSquareQuote, PenLine, Search, Sparkles, Users,
} from 'lucide-react';
import PageHeader from '../components/PageHeader';
import Modal from '../components/Modal';
import ReviewForm from '../components/Reviews/ReviewForm';
import CourseReviews from '../components/Reviews/CourseReviews';
import ElectivesFinder from '../components/Reviews/ElectivesFinder';
import { useReviews } from '../hooks/useReviews';
import { useCompletedCourses } from '../hooks/useCompletedCourses';
import { useAuthStore } from '../store/authStore';
import { CourseSummary, courseKey, ratingTone } from '../services/reviewsApi';
import { MessageKey, useT } from '../i18n';

type SortKey = 'popular' | 'easiest' | 'hardest' | 'lightest' | 'heaviest' | 'name';

const SORTS: { key: SortKey; label: MessageKey; compare: (a: CourseSummary, b: CourseSummary) => number }[] = [
  { key: 'popular', label: 'reviews.sort.popular', compare: (a, b) => b.count - a.count },
  { key: 'easiest', label: 'reviews.sort.easiest', compare: (a, b) => a.difficulty - b.difficulty },
  { key: 'hardest', label: 'reviews.sort.hardest', compare: (a, b) => b.difficulty - a.difficulty },
  { key: 'lightest', label: 'reviews.sort.lightest', compare: (a, b) => a.workload - b.workload },
  { key: 'heaviest', label: 'reviews.sort.heaviest', compare: (a, b) => b.workload - a.workload },
  { key: 'name', label: 'reviews.sort.name', compare: (a, b) => a.course_name.localeCompare(b.course_name, 'fi') },
];

/** Small labelled 1-5 bar used in the course list. */
const MiniMeter = ({ label, value }: { label: string; value: number }) => {
  const { formatNumber } = useT();
  return (
  <div className="w-24">
    <div className="flex items-baseline justify-between text-[11px] text-gray-500 dark:text-gray-400">
      <span>{label}</span>
      <span className="font-semibold tabular-nums text-gray-900 dark:text-gray-100">{formatNumber(value, 1)}</span>
    </div>
    <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-gray-200 dark:bg-gray-700" aria-hidden="true">
      <div className="h-full rounded-full bg-indigo-500" style={{ width: `${(value / 5) * 100}%` }} />
    </div>
  </div>
  );
};

const ReviewsPage = () => {
  const { user } = useAuthStore();
  const { t, tn } = useT();
  const { mine, summaries, updateMine } = useReviews();
  const { completedCourses, loading: completedLoading } = useCompletedCourses();

  // The tab lives in the URL (?tab=electives), so it survives a reload and can be linked to
  const [searchParams, setSearchParams] = useSearchParams();
  const tab = searchParams.get('tab') === 'electives' ? 'electives' : 'reviews';
  const setTab = (next: 'reviews' | 'electives') =>
    setSearchParams(next === 'electives' ? { tab: 'electives' } : {}, { replace: true });

  const [query, setQuery] = useState('');
  const [sort, setSort] = useState<SortKey>('popular');
  // Either the rating form (for one of the user's courses) or a course's reviews
  const [reviewing, setReviewing] = useState<string | null>(null);
  const [viewing, setViewing] = useState<string | null>(null);

  // Completed courses, one per course (Koski can list a course twice, e.g. after a retake)
  const completed = useMemo(() => {
    const byKey = new Map<string, { name: string; credits: number }>();
    completedCourses.forEach((c) => {
      const key = courseKey(c.course_name);
      if (!byKey.has(key)) byKey.set(key, { name: c.course_name, credits: c.credits });
    });
    return byKey;
  }, [completedCourses]);

  const waiting = useMemo(
    () => [...completed.entries()].filter(([key]) => !mine[key]).map(([, c]) => c),
    [completed, mine],
  );

  const myReviews = useMemo(
    () => Object.values(mine).sort((a, b) => b.updated_at.localeCompare(a.updated_at)),
    [mine],
  );

  const courses = useMemo(() => {
    const needle = query.trim().toLowerCase();
    const compare = SORTS.find((s) => s.key === sort)!.compare;
    return Object.values(summaries)
      .filter((s) => !needle || s.course_name.toLowerCase().includes(needle))
      .sort((a, b) => compare(a, b) || a.course_name.localeCompare(b.course_name, 'fi'));
  }, [summaries, query, sort]);

  const totalReviews = Object.values(summaries).reduce((sum, s) => sum + s.count, 0);

  return (
    <div className="page">
      <PageHeader
        icon={MessageSquareQuote}
        title={t('reviews.title')}
        description={tab === 'electives' ? t('reviews.electivesDescription') : t('reviews.description')}
      />

      <div className="mb-6 inline-flex rounded-xl border border-gray-200 bg-white p-1 dark:border-gray-800 dark:bg-gray-900" role="tablist" aria-label={t('reviews.sections')}>
        {([['reviews', 'reviews.tabReviews', MessageSquareQuote], ['electives', 'reviews.tabElectives', Compass]] as const).map(([key, label, Icon]) => (
          <button
            key={key}
            role="tab"
            aria-selected={tab === key}
            onClick={() => setTab(key)}
            className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition-colors ${tab === key
              ? 'bg-indigo-600 text-white shadow-sm dark:bg-indigo-500'
              : 'text-gray-600 hover:bg-gray-100 dark:text-gray-400 dark:hover:bg-gray-800'}`}
          >
            <Icon className="h-4 w-4" /> {t(label)}
          </button>
        ))}
      </div>

      {tab === 'electives' ? <ElectivesFinder /> : (
      <div className="grid gap-6 lg:grid-cols-3">
        {/* Side column first in the markup so phones show "waiting for your review" at the top */}
        <aside className="space-y-6 lg:order-2">
          {!completedLoading && !user?.courseLink && (
            <section className="card">
              <h2 className="card-title">{t('reviews.reviewYours')}</h2>
              <p className="mt-1 text-sm text-gray-600 dark:text-gray-400">
                {t('reviews.addLink')}
              </p>
              <Link to="/profile" className="btn btn-soft mt-4">{t('reviews.goToProfile')}</Link>
            </section>
          )}

          {waiting.length > 0 && (
            <section className="card">
              <div className="flex items-baseline justify-between gap-2">
                <h2 className="card-title">{t('reviews.waiting')}</h2>
                <span className="chip bg-indigo-100 text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-200">{waiting.length}</span>
              </div>
              <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">{t('reviews.waitingText')}</p>
              <ul className="mt-4 max-h-[22rem] space-y-1.5 overflow-y-auto pr-1">
                {waiting.map((c) => (
                  <li key={c.name} className="flex items-center gap-3 rounded-xl border border-gray-100 p-2.5 dark:border-gray-800">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-gray-900 dark:text-gray-100" title={c.name}>{c.name}</p>
                      <p className="text-xs text-gray-500 dark:text-gray-400">{t('common.ects', { n: c.credits })}</p>
                    </div>
                    <button onClick={() => setReviewing(c.name)} className="btn btn-primary shrink-0 px-3 py-1.5 text-xs">
                      <PenLine className="h-3.5 w-3.5" /> {t('reviews.rate')}
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {completed.size > 0 && waiting.length === 0 && (
            <section className="card flex items-center gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-100 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300">
                <Sparkles className="h-5 w-5" />
              </span>
              <p className="text-sm text-gray-700 dark:text-gray-300">{t('reviews.allDone')}</p>
            </section>
          )}

          {myReviews.length > 0 && (
            <section className="card">
              <h2 className="card-title">{t('reviews.yours')}</h2>
              <ul className="mt-4 space-y-2">
                {myReviews.map((r) => (
                  <li key={r.id}>
                    <button
                      onClick={() => setReviewing(r.course_name)}
                      className="w-full rounded-xl border border-gray-100 p-3 text-left transition-colors hover:border-indigo-200 hover:bg-gray-50 dark:border-gray-800 dark:hover:border-indigo-500/40 dark:hover:bg-gray-800/60"
                    >
                      <p className="flex items-center justify-between gap-2 text-sm font-medium text-gray-900 dark:text-gray-100">
                        <span className="truncate">{r.course_name}</span>
                        <PenLine className="h-3.5 w-3.5 shrink-0 text-gray-400" aria-label={t('common.edit')} />
                      </p>
                      <div className="mt-1.5 flex flex-wrap gap-1.5">
                        <span className={`chip ${ratingTone(r.difficulty)}`}>{t('reviews.difficultyN', { n: r.difficulty })}</span>
                        <span className={`chip ${ratingTone(r.workload)}`}>{t('reviews.workloadN', { n: r.workload })}</span>
                      </div>
                      {r.tip && <p className="mt-1.5 line-clamp-2 text-xs text-gray-500 dark:text-gray-400">“{r.tip}”</p>}
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </aside>

        {/* All reviewed courses */}
        <section className="card min-w-0 lg:order-1 lg:col-span-2 lg:self-start">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="card-title">{t('reviews.reviewedCourses')}</h2>
            <p className="text-xs text-gray-500 dark:text-gray-400">
              {t('reviews.counts', { courses: tn('common.courses', Object.keys(summaries).length), reviews: tn('reviews.reviewCount', totalReviews) })}
            </p>
          </div>

          <div className="mt-4 flex flex-col gap-2 sm:flex-row">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={t('reviews.searchCourses')}
                aria-label={t('reviews.searchCourses')}
                className="input pl-10"
              />
            </div>
            <div className="relative sm:w-48">
              <ArrowDownUp className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
              <select value={sort} onChange={(e) => setSort(e.target.value as SortKey)} aria-label={t('reviews.sortCourses')} className="input appearance-none pl-10">
                {SORTS.map((s) => <option key={s.key} value={s.key}>{t(s.label)}</option>)}
              </select>
            </div>
          </div>

          {courses.length === 0 ? (
            <div className="mt-4 rounded-xl border border-dashed border-gray-300 px-4 py-12 text-center dark:border-gray-700">
              <MessageSquareQuote className="mx-auto h-8 w-8 text-gray-300 dark:text-gray-600" />
              <p className="mt-3 font-medium text-gray-900 dark:text-gray-100">
                {query ? t('reviews.noMatch') : t('reviews.noneYet')}
              </p>
              <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
                {query ? t('reviews.shorterSearch') : t('reviews.getStarted')}
              </p>
            </div>
          ) : (
            <ul className="mt-4 divide-y divide-gray-100 dark:divide-gray-800">
              {courses.map((s) => {
                const isCompleted = completed.has(s.course_key);
                const isMine = Boolean(mine[s.course_key]);
                return (
                  <li key={s.course_key}>
                    <button
                      onClick={() => setViewing(s.course_name)}
                      className="group -mx-2 flex w-[calc(100%+1rem)] flex-wrap items-center gap-x-5 gap-y-2 rounded-xl px-2 py-3 text-left transition-colors hover:bg-gray-50 dark:hover:bg-gray-800/50"
                    >
                      <div className="min-w-0 flex-1 basis-56">
                        <p className="truncate font-medium text-gray-900 dark:text-gray-100" title={s.course_name}>{s.course_name}</p>
                        <p className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-gray-500 dark:text-gray-400">
                          <span className="flex items-center gap-1"><Users className="h-3.5 w-3.5" /> {tn('reviews.reviewCount', s.count)}</span>
                          {isMine ? (
                            <span className="flex items-center gap-1 text-indigo-600 dark:text-indigo-300"><PenLine className="h-3 w-3" /> {t('reviews.youRated')}</span>
                          ) : isCompleted && (
                            <span className="flex items-center gap-1 text-emerald-600 dark:text-emerald-400"><CheckCircle2 className="h-3 w-3" /> {t('reviews.youCompleted')}</span>
                          )}
                        </p>
                      </div>
                      <MiniMeter label={t('reviews.difficulty')} value={s.difficulty} />
                      <MiniMeter label={t('reviews.workload')} value={s.workload} />
                      <ChevronRight className="h-4 w-4 shrink-0 text-gray-300 transition-transform group-hover:translate-x-0.5 group-hover:text-indigo-500 dark:text-gray-600" />
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>
      )}

      <Modal isOpen={reviewing !== null} onClose={() => setReviewing(null)} title={reviewing ? t('reviews.reviewTitle', { name: reviewing }) : t('reviews.review')}>
        {reviewing && (
          <ReviewForm
            courseName={reviewing}
            existing={mine[courseKey(reviewing)]}
            onCancel={() => setReviewing(null)}
            onSaved={(saved) => { updateMine(reviewing, saved); setReviewing(null); }}
          />
        )}
      </Modal>

      <Modal isOpen={viewing !== null} onClose={() => setViewing(null)} title={viewing ?? t('reviews.course')}>
        {viewing && (
          <CourseReviews
            key={viewing}
            courseName={viewing}
            canReview={completed.has(courseKey(viewing))}
            myReview={mine[courseKey(viewing)]}
            onMyReviewChange={(review) => updateMine(viewing, review)}
          />
        )}
      </Modal>
    </div>
  );
};

export default ReviewsPage;
