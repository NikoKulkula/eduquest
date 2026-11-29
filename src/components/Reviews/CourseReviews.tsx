import React, { useCallback, useEffect, useState } from 'react';
import { ExternalLink, Flag, MessageSquareQuote, PenLine, Users } from 'lucide-react';
import {
  CourseSummary, DIFFICULTY_LABELS, MyReview, PublicReview, WORKLOAD_LABELS, ratingTone, reviewsApi,
} from '../../services/reviewsApi';
import ReviewForm from './ReviewForm';

interface CourseReviewsProps {
  courseName: string;
  href?: string;
  /** The viewer completed this course and may review it */
  canReview: boolean;
  myReview?: MyReview;
  onMyReviewChange: (review: MyReview | null) => void;
}

const Meter: React.FC<{ label: string; value: number; words: string[] }> = ({ label, value, words }) => (
  <div className="card-muted">
    <p className="stat-label">{label}</p>
    <p className="mt-1 flex items-baseline gap-1.5">
      <span className="font-display text-2xl font-bold text-gray-900 dark:text-white">{value.toFixed(1)}</span>
      <span className="text-sm text-gray-500 dark:text-gray-400">/ 5</span>
    </p>
    <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-gray-200 dark:bg-gray-700" aria-hidden="true">
      <div className="h-full rounded-full bg-indigo-500" style={{ width: `${(value / 5) * 100}%` }} />
    </div>
    <p className="mt-1.5 text-xs text-gray-500 dark:text-gray-400">{words[Math.round(value)]}</p>
  </div>
);

/** Course details: average ratings, students' tips, and the viewer's own review. */
const CourseReviews: React.FC<CourseReviewsProps> = ({ courseName, href, canReview, myReview, onMyReviewChange }) => {
  const [summary, setSummary] = useState<CourseSummary | null>(null);
  const [reviews, setReviews] = useState<PublicReview[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);

  const load = useCallback(async () => {
    try {
      const data = await reviewsApi.forCourse(courseName);
      setSummary(data.summary);
      setReviews(data.reviews);
      setError(null);
    } catch {
      setError('Could not load reviews.');
    } finally {
      setLoading(false);
    }
  }, [courseName]);

  useEffect(() => { load(); }, [load]);

  const report = async (review: PublicReview) => {
    if (!window.confirm('Report this tip as inappropriate or off-topic?')) return;
    try {
      await reviewsApi.report(review.id);
      setReviews((list) => list.map((r) => (r.id === review.id ? { ...r, reported: true } : r)));
    } catch {
      setError('Could not send the report.');
    }
  };

  if (editing) {
    return (
      <ReviewForm
        courseName={courseName}
        existing={myReview}
        onCancel={() => setEditing(false)}
        onSaved={(saved) => { onMyReviewChange(saved); setEditing(false); setLoading(true); load(); }}
      />
    );
  }

  const tips = reviews.filter((r) => r.tip);

  return (
    <div className="space-y-5">
      {href && (
        <a href={href} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 text-sm font-medium text-indigo-600 hover:text-indigo-500 dark:text-indigo-400">
          Course page <ExternalLink className="h-3.5 w-3.5" />
        </a>
      )}

      {error && <p className="alert-error">{error}</p>}

      {loading ? (
        <p className="text-sm text-gray-500 dark:text-gray-400">Loading reviews...</p>
      ) : summary ? (
        <>
          <div className="grid grid-cols-2 gap-3">
            <Meter label="Difficulty" value={summary.difficulty} words={DIFFICULTY_LABELS} />
            <Meter label="Workload" value={summary.workload} words={WORKLOAD_LABELS} />
          </div>
          <p className="flex items-center gap-1.5 text-xs text-gray-500 dark:text-gray-400">
            <Users className="h-3.5 w-3.5" /> Based on {summary.count} {summary.count === 1 ? 'review' : 'reviews'} by students who completed the course
          </p>

          <div>
            <h4 className="mb-2 font-semibold text-gray-900 dark:text-gray-100">Tips from students</h4>
            {tips.length === 0 ? (
              <p className="text-sm text-gray-500 dark:text-gray-400">No tips yet, only ratings.</p>
            ) : (
              <ul className="space-y-2">
                {tips.map((r) => (
                  <li key={r.id} className="card-muted !p-3">
                    <p className="flex gap-2 text-sm text-gray-800 dark:text-gray-200">
                      <MessageSquareQuote className="mt-0.5 h-4 w-4 shrink-0 text-indigo-400" aria-hidden="true" />
                      {/* Rendered as plain text: React escapes it */}
                      <span className="whitespace-pre-wrap break-words">{r.tip}</span>
                    </p>
                    <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
                      <span className={`chip ${ratingTone(r.difficulty)}`}>Difficulty {r.difficulty}</span>
                      <span className={`chip ${ratingTone(r.workload)}`}>Workload {r.workload}</span>
                      {r.mine && <span className="chip bg-indigo-100 text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-200">Your review</span>}
                      {!r.mine && (
                        <button
                          type="button"
                          onClick={() => report(r)}
                          disabled={r.reported}
                          className="ml-auto inline-flex items-center gap-1 text-gray-400 hover:text-red-500 disabled:cursor-default disabled:hover:text-gray-400"
                        >
                          <Flag className="h-3 w-3" /> {r.reported ? 'Reported' : 'Report'}
                        </button>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </>
      ) : (
        <div className="rounded-xl border border-dashed border-gray-300 px-4 py-8 text-center dark:border-gray-700">
          <p className="font-medium text-gray-900 dark:text-gray-100">No reviews yet</p>
          <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
            {canReview ? 'You completed this course: be the first to rate it.' : 'Students who complete this course can rate it.'}
          </p>
        </div>
      )}

      {canReview && (
        <div className="flex justify-end border-t border-gray-100 pt-4 dark:border-gray-800">
          <button type="button" onClick={() => setEditing(true)} className="btn btn-primary">
            <PenLine className="h-4 w-4" /> {myReview ? 'Edit your review' : 'Rate this course'}
          </button>
        </div>
      )}
    </div>
  );
};

export default CourseReviews;
