import React, { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { BookOpen, CheckCircle2, ExternalLink, Loader2, Upload } from 'lucide-react';
import api from '../services/api';
import { useT } from '../i18n';
import { apiErrorText } from '../i18n/apiErrors';

interface ImportResult {
  class_id: string;
  courses: number;
  total_credits: number | null;
  start: string | null;
}

const STUDY_GUIDE = 'https://opinto-opas.kamk.fi/';

/**
 * Imports the class's curriculum from a study guide page the student saved in their browser.
 * EduQuest doesn't fetch the study guide itself: it shows a browser check to automated clients.
 */
const CurriculumImport: React.FC<{ classId: string }> = ({ classId }) => {
  const { t, tn } = useT();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<ImportResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  const upload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';   // the same file can be chosen again
    if (!file) return;
    setBusy(true);
    setError(null);
    setResult(null);
    try {
      const form = new FormData();
      form.append('file', file);
      const response = await api.post<ImportResult>('/curriculum/import', form, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setResult(response.data);
    } catch (err) {
      setError(apiErrorText(err, 'profile.curriculum.failed'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="card mt-6" aria-labelledby="curriculum-import-title">
      <h2 id="curriculum-import-title" className="card-title flex items-center gap-2">
        <BookOpen className="h-5 w-5 text-indigo-500" aria-hidden="true" /> {t('profile.curriculum.title')}
      </h2>
      <p className="mt-1 text-sm text-gray-600 dark:text-gray-400">{t('profile.curriculum.intro')}</p>

      <ol className="mt-4 list-decimal space-y-1.5 pl-5 text-sm text-gray-700 dark:text-gray-300">
        <li>
          {t('profile.curriculum.step1', { classId })}{' '}
          <a href={STUDY_GUIDE} target="_blank" rel="noreferrer"
            className="inline-flex items-center gap-1 font-medium text-indigo-600 hover:text-indigo-500 dark:text-indigo-400">
            {t('profile.curriculum.openGuide')} <ExternalLink className="h-3 w-3" />
          </a>
        </li>
        <li>{t('profile.curriculum.step2')}</li>
        <li>{t('profile.curriculum.step3')}</li>
      </ol>

      <input ref={input} type="file" accept=".html,.htm,text/html" className="hidden" onChange={upload} />
      <button type="button" onClick={() => input.current?.click()} disabled={busy} className="btn btn-primary mt-4">
        {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
        {busy ? t('profile.curriculum.uploading') : t('profile.curriculum.choose')}
      </button>

      {error && <p className="alert-error mt-4" role="alert">{error}</p>}
      {result && (
        <div className="alert-success mt-4 flex flex-wrap items-center justify-between gap-3" role="status">
          <p className="flex items-start gap-2">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
            {result.total_credits
              ? t('profile.curriculum.done', { classId: result.class_id, courses: tn('common.courses', result.courses), credits: result.total_credits })
              : t('profile.curriculum.doneNoCredits', { classId: result.class_id, courses: tn('common.courses', result.courses) })}
          </p>
          <Link to="/curriculum" className="btn btn-secondary">{t('profile.curriculum.view')}</Link>
        </div>
      )}
    </section>
  );
};

export default CurriculumImport;
