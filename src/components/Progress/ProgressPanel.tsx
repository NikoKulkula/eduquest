import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, CalendarCheck, Flag, GraduationCap, Info, Loader2, Pencil, Sparkles, TrendingDown, TrendingUp } from 'lucide-react';
import { Progress, ScheduleStatus, progressApi } from '../../services/progressApi';
import { useT } from '../../i18n';
import { apiErrorText } from '../../i18n/apiErrors';

const VISIBLE_COURSES = 6;
const DEGREE_SIZES = [180, 210, 240, 270];

const STATUS_TONE: Record<ScheduleStatus, string> = {
  ahead: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300',
  on_track: 'bg-sky-100 text-sky-800 dark:bg-sky-500/15 dark:text-sky-300',
  behind: 'bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300',
};

const Bar: React.FC<{ percent: number; className?: string }> = ({ percent, className = 'bg-gradient-to-r from-indigo-500 to-violet-500' }) => (
  <div className="h-2.5 w-full overflow-hidden rounded-full bg-gray-200 dark:bg-gray-700" aria-hidden="true">
    <div className={`h-full rounded-full transition-all duration-700 ${className}`} style={{ width: `${Math.min(100, Math.max(0, percent))}%` }} />
  </div>
);

const Tile: React.FC<{ icon: React.ElementType; label: string; children: React.ReactNode }> = ({ icon: Icon, label, children }) => (
  <div className="card-muted flex flex-col gap-1.5">
    <p className="stat-label flex items-center gap-1.5"><Icon className="h-3.5 w-3.5" aria-hidden="true" /> {label}</p>
    {children}
  </div>
);

/** Degree size and start, for students whose class isn't in EduQuest. Saved on the server. */
const DegreeForm: React.FC<{ progress: Progress; onSaved: (p: Progress) => void; onCancel?: () => void }> = ({ progress, onSaved, onCancel }) => {
  const { t } = useT();
  const { degree } = progress;
  const [credits, setCredits] = useState(String(degree.degree_credits ?? 240));
  // <input type="month"> works with 'YYYY-MM'; the start is saved as the 1st of that month
  const [start, setStart] = useState((degree.study_start ?? degree.suggested_start).slice(0, 7));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const sizes = DEGREE_SIZES.includes(Number(credits)) ? DEGREE_SIZES : [...DEGREE_SIZES, Number(credits)].sort((a, b) => a - b);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      onSaved(await progressApi.saveSettings({ degree_credits: Number(credits), study_start: start ? `${start}-01` : null }));
    } catch (err) {
      setError(apiErrorText(err, 'progress.degree.saveFailed'));
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="card-muted mb-4 space-y-3">
      <div>
        <h3 className="font-semibold text-gray-900 dark:text-gray-100">{t('progress.degree.title')}</h3>
        {degree.source === null && (
          <>
            <p className="mt-0.5 text-sm text-gray-600 dark:text-gray-400">{t('progress.degree.intro', { classId: progress.class_id ?? '' })}</p>
            <Link to="/profile" className="mt-1 inline-block text-sm font-medium text-indigo-600 hover:text-indigo-500 dark:text-indigo-400">
              {t('progress.degree.import')} →
            </Link>
          </>
        )}
      </div>
      <div className="flex flex-wrap items-end gap-3">
        <label className="text-sm font-medium text-gray-700 dark:text-gray-300">
          {t('progress.degree.size')}
          <select value={credits} onChange={(e) => setCredits(e.target.value)} className="input mt-1 w-36">
            {sizes.map((n) => <option key={n} value={n}>{t('common.credits', { n })}</option>)}
          </select>
        </label>
        <label className="text-sm font-medium text-gray-700 dark:text-gray-300">
          {t('progress.degree.start')}
          <input type="month" required value={start} onChange={(e) => setStart(e.target.value)} className="input mt-1 w-44" />
        </label>
        <button type="submit" disabled={busy} className="btn btn-primary">
          {busy && <Loader2 className="h-4 w-4 animate-spin" />} {t('progress.degree.save')}
        </button>
        {onCancel && <button type="button" onClick={onCancel} className="btn btn-ghost">{t('common.cancel')}</button>}
      </div>
      {error && <p className="alert-error">{error}</p>}
    </form>
  );
};

/** How far along the degree the student is. Data from GET /progress (their own records only). */
const ProgressPanel: React.FC = () => {
  const { t, formatNumber, formatDate } = useT();
  const [progress, setProgress] = useState<Progress | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [showAll, setShowAll] = useState(false);
  const [editingDegree, setEditingDegree] = useState(false);

  useEffect(() => {
    progressApi.get().then(setProgress).catch((err) => setError(apiErrorText(err, 'progress.loadFailed')));
  }, []);

  if (error) return <p className="alert-error mb-6" role="alert">{error}</p>;
  if (!progress) {
    return (
      <section className="card mb-6 flex items-center gap-2 text-sm text-gray-500 dark:text-gray-400" aria-busy="true">
        <Loader2 className="h-4 w-4 animate-spin" /> {t('common.loading')}
      </section>
    );
  }

  if (progress.completed_count === 0) {
    return (
      <section className="card mb-6 flex flex-col items-start gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="flex items-center gap-2 text-sm text-gray-700 dark:text-gray-300">
          <GraduationCap className="h-5 w-5 shrink-0 text-indigo-500" /> {t('progress.noCourses')}
        </p>
        <Link to="/profile" className="btn btn-primary">{t('progress.goToProfile')}</Link>
      </section>
    );
  }

  const monthYear = (iso: string) => formatDate(iso, { month: 'long', year: 'numeric' });
  const { degree, schedule, pace, curriculum, electives } = progress;
  const remaining = curriculum?.remaining ?? [];
  const visible = showAll ? remaining : remaining.slice(0, VISIBLE_COURSES);
  const periodsText = (allPeriods: number[]) => {
    const periods = allPeriods.filter((p) => p > 0);   // [0] = not scheduled
    if (!periods.length) return t('progress.noPeriod');
    const sorted = [...new Set(periods)].sort((a, b) => a - b);
    const range = sorted.length > 1 ? `${sorted[0]}–${sorted[sorted.length - 1]}` : String(sorted[0]);
    return t('progress.periods', { periods: range });
  };

  return (
    <section className="card mb-6 animate-fade-up" aria-labelledby="progress-title">
      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="progress-title" className="card-title">{t('progress.title')}</h2>
        {degree.source === 'user' && !editingDegree && degree.degree_credits && degree.study_start && (
          <button type="button" onClick={() => setEditingDegree(true)}
            className="inline-flex items-center gap-1 text-xs text-gray-500 hover:text-indigo-600 dark:text-gray-400 dark:hover:text-indigo-300"
            title={t('progress.degree.edit')}>
            <Pencil className="h-3 w-3" />
            {t('progress.degree.own', { n: degree.degree_credits, date: monthYear(degree.study_start) })}
          </button>
        )}
      </div>

      {(degree.source === null || editingDegree) && (
        <DegreeForm
          progress={progress}
          onSaved={(p) => { setProgress(p); setEditingDegree(false); }}
          onCancel={editingDegree ? () => setEditingDegree(false) : undefined}
        />
      )}

      <div className="grid gap-3 md:grid-cols-3">
        <Tile icon={GraduationCap} label={t('progress.earned')}>
          <p className="font-display text-3xl font-bold tabular-nums text-gray-900 dark:text-white">
            {formatNumber(progress.earned_credits)}
            {progress.total_credits && (
              <span className="ml-1 text-base font-medium text-gray-500 dark:text-gray-400">
                {t('progress.ofTotal', { n: progress.total_credits })}
              </span>
            )}
          </p>
          {progress.percent !== null ? (
            <>
              <Bar percent={progress.percent} />
              <p className="text-xs text-gray-500 dark:text-gray-400">
                {t('progress.percentDone', { n: Math.floor(progress.percent) })} · {t('progress.left', { n: progress.remaining_credits ?? 0 })}
              </p>
            </>
          ) : null}
        </Tile>

        {schedule && (
          <Tile icon={CalendarCheck} label={t('progress.schedule')}>
            <p>
              <span className={`chip px-2.5 py-1 text-sm ${STATUS_TONE[schedule.status]}`}>
                {schedule.status === 'behind' ? <TrendingDown className="h-3.5 w-3.5" /> : <TrendingUp className="h-3.5 w-3.5" />}
                {t(`progress.status.${schedule.status}`)}
              </span>
            </p>
            {schedule.status !== 'on_track' && (
              <p className="font-display text-lg font-semibold tabular-nums text-gray-900 dark:text-gray-100">
                {schedule.difference > 0
                  ? t('progress.difference.ahead', { n: schedule.difference })
                  : t('progress.difference.behind', { n: -schedule.difference })}
              </p>
            )}
            <p className="text-xs text-gray-500 dark:text-gray-400">{t('progress.expected', { n: schedule.expected_by_now })}</p>
            <p className="text-xs text-gray-500 dark:text-gray-400">{t('progress.plannedEnd', { date: monthYear(schedule.planned_end) })}</p>
          </Tile>
        )}

        <Tile icon={Flag} label={t('progress.estimate')}>
          {progress.remaining_credits === 0 ? (
            <p className="font-display text-lg font-semibold text-emerald-600 dark:text-emerald-400">{t('progress.estimateDone')}</p>
          ) : pace?.estimated_end ? (
            <>
              <p className="font-display text-2xl font-bold capitalize text-gray-900 dark:text-white">{monthYear(pace.estimated_end)}</p>
              <p className="text-xs text-gray-500 dark:text-gray-400">{t('progress.estimateAtPace', { n: pace.credits_per_year })}</p>
            </>
          ) : (
            <p className="text-sm text-gray-500 dark:text-gray-400">{t('progress.estimateUnknown')}</p>
          )}
        </Tile>
      </div>

      {(curriculum || electives) && (
        <div className="mt-5 grid gap-5 lg:grid-cols-3">
          {curriculum && (
            <div className="lg:col-span-2">
              <div className="mb-2 flex items-baseline justify-between gap-3">
                <h3 className="font-semibold text-gray-900 dark:text-gray-100">{t('progress.curriculumTitle')}</h3>
                <span className="text-sm tabular-nums text-gray-500 dark:text-gray-400">
                  {t('progress.curriculumDone', { done: curriculum.done_count, total: curriculum.total_count })}
                </span>
              </div>
              <Bar percent={(curriculum.done_count / Math.max(1, curriculum.total_count)) * 100} className="bg-emerald-500" />
              {remaining.length === 0 ? (
                <p className="mt-3 text-sm text-emerald-700 dark:text-emerald-300">{t('progress.allCurriculumDone')}</p>
              ) : (
                <>
                  <ul className="mt-3 divide-y divide-gray-100 dark:divide-gray-800">
                    {visible.map((course) => (
                      <li key={course.course_id ?? course.name} className="flex items-center justify-between gap-3 py-2 text-sm">
                        <span className="min-w-0">
                          {course.href ? (
                            <a href={course.href} target="_blank" rel="noreferrer" className="font-medium text-gray-800 hover:text-indigo-600 dark:text-gray-200 dark:hover:text-indigo-300">
                              {course.name}
                            </a>
                          ) : (
                            <span className="font-medium text-gray-800 dark:text-gray-200">{course.name}</span>
                          )}
                          <span className="block text-xs text-gray-500 dark:text-gray-400">{periodsText(course.periods)}</span>
                        </span>
                        <span className="chip shrink-0 bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300">
                          {t('common.credits', { n: course.credits })}
                        </span>
                      </li>
                    ))}
                  </ul>
                  {remaining.length > VISIBLE_COURSES && (
                    <button type="button" onClick={() => setShowAll(!showAll)} className="btn btn-ghost mt-1 -ml-3 text-sm">
                      {showAll ? t('common.showLess') : `${t('common.showMore')} (${remaining.length - VISIBLE_COURSES})`}
                    </button>
                  )}
                </>
              )}
            </div>
          )}

          {electives && (
            <div className="card-muted flex flex-col gap-2 self-start">
              <h3 className="flex items-center gap-1.5 font-semibold text-gray-900 dark:text-gray-100">
                <Sparkles className="h-4 w-4 text-violet-500" aria-hidden="true" /> {t('progress.electivesTitle')}
              </h3>
              <Bar percent={(electives.earned / Math.max(1, electives.required)) * 100} className="bg-violet-500" />
              <p className="text-sm text-gray-600 dark:text-gray-400">
                {t('progress.electivesText', { earned: electives.earned, required: electives.required })}
              </p>
              {electives.remaining > 0 ? (
                <>
                  <p className="font-display text-lg font-semibold tabular-nums text-gray-900 dark:text-gray-100">
                    {t('progress.electivesRemaining', { n: electives.remaining })}
                  </p>
                  <Link to="/reviews?tab=electives" className="btn btn-primary self-start">
                    {t('progress.findElectives')} <ArrowRight className="h-4 w-4" />
                  </Link>
                </>
              ) : (
                <p className="text-sm font-medium text-emerald-700 dark:text-emerald-300">{t('progress.electivesDone')}</p>
              )}
            </div>
          )}
        </div>
      )}

      <p className="mt-5 flex items-start gap-1.5 text-xs text-gray-500 dark:text-gray-400">
        <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" /> {t('progress.estimateNote')}
      </p>
    </section>
  );
};

export default ProgressPanel;
