import { useCallback, useEffect, useState } from 'react';
import { CourseSummary, MyReview, courseKey, reviewsApi } from '../services/reviewsApi';

/**
 * The viewer's own reviews and everyone's average ratings, both keyed by course key.
 * Failures leave the maps empty: reviews are an extra, never a reason to break a page.
 */
export const useReviews = () => {
  const [mine, setMine] = useState<Record<string, MyReview>>({});
  const [summaries, setSummaries] = useState<Record<string, CourseSummary>>({});

  const refreshSummaries = useCallback(async () => {
    try {
      const list = await reviewsApi.summaries();
      setSummaries(Object.fromEntries(list.map((s) => [s.course_key, s])));
    } catch { /* keep what we have */ }
  }, []);

  useEffect(() => {
    reviewsApi.mine()
      .then((list) => setMine(Object.fromEntries(list.map((r) => [courseKey(r.course_name), r]))))
      .catch(() => undefined);
    refreshSummaries();
  }, [refreshSummaries]);

  /** Call after saving (review) or deleting (null) the viewer's review of a course. */
  const updateMine = useCallback((name: string, review: MyReview | null) => {
    const key = courseKey(name);
    setMine((current) => {
      const next = { ...current };
      if (review) next[key] = review; else delete next[key];
      return next;
    });
    refreshSummaries();
  }, [refreshSummaries]);

  return { mine, summaries, updateMine };
};
