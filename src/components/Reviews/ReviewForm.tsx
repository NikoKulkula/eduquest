import React, { useState } from 'react';
import axios from 'axios';
import { Loader2, Trash2 } from 'lucide-react';
import { DIFFICULTY_LABELS, MyReview, WORKLOAD_LABELS, reviewsApi } from '../../services/reviewsApi';

interface RatingInputProps {
  id: string;
  label: string;
  value: number;
  labels: string[];
  onChange: (value: number) => void;
}

/** Five buttons, 1 to 5, with the chosen level spelled out. */
const RatingInput: React.FC<RatingInputProps> = ({ id, label, value, labels, onChange }) => (
  <fieldset>
    <legend id={id} className="label flex w-full items-center justify-between">
      <span>{label}</span>
      <span className="text-xs font-normal text-gray-500 dark:text-gray-400">{value ? labels[value] : 'Pick 1–5'}</span>
    </legend>
    <div className="grid grid-cols-5 gap-2" role="radiogroup" aria-labelledby={id}>
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          key={n}
          type="button"
          role="radio"
          aria-checked={value === n}
          aria-label={`${n}: ${labels[n]}`}
          onClick={() => onChange(n)}
          className={`h-11 rounded-xl border text-sm font-semibold transition-colors ${
            value === n
              ? 'border-indigo-600 bg-indigo-600 text-white dark:border-indigo-500 dark:bg-indigo-500'
              : n <= value
                ? 'border-indigo-200 bg-indigo-50 text-indigo-700 dark:border-indigo-500/30 dark:bg-indigo-500/10 dark:text-indigo-200'
                : 'border-gray-200 bg-white text-gray-600 hover:border-gray-300 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-300'
          }`}
        >
          {n}
        </button>
      ))}
    </div>
    <div className="mt-1 flex justify-between text-[11px] text-gray-400">
      <span>{labels[1]}</span><span>{labels[5]}</span>
    </div>
  </fieldset>
);

interface ReviewFormProps {
  courseName: string;
  existing?: MyReview;
  onSaved: (review: MyReview | null) => void; // null after delete
  onCancel: () => void;
}

const TIP_MAX = 500;

const ReviewForm: React.FC<ReviewFormProps> = ({ courseName, existing, onSaved, onCancel }) => {
  const [difficulty, setDifficulty] = useState(existing?.difficulty ?? 0);
  const [workload, setWorkload] = useState(existing?.workload ?? 0);
  const [tip, setTip] = useState(existing?.tip ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const message = (err: unknown) => {
    const detail = axios.isAxiosError(err) ? err.response?.data?.detail : undefined;
    return typeof detail === 'string' ? detail : 'Could not save the review, please try again.';
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!difficulty || !workload) {
      setError('Pick both a difficulty and a workload.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      onSaved(await reviewsApi.save({ course_name: courseName, difficulty, workload, tip: tip.trim() || null }));
    } catch (err) {
      setError(message(err));
      setBusy(false);
    }
  };

  const handleDelete = async () => {
    if (!existing || !window.confirm('Delete your review of this course?')) return;
    setBusy(true);
    try {
      await reviewsApi.remove(existing.id);
      onSaved(null);
    } catch (err) {
      setError(message(err));
      setBusy(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <p className="text-sm text-gray-600 dark:text-gray-400">
        Your rating helps other students plan. Reviews are anonymous: others see your ratings and tip, never your name.
      </p>

      <RatingInput id="difficulty" label="How difficult was it?" value={difficulty} labels={DIFFICULTY_LABELS} onChange={setDifficulty} />
      <RatingInput id="workload" label="How much work was it?" value={workload} labels={WORKLOAD_LABELS} onChange={setWorkload} />

      <div>
        <label htmlFor="tip" className="label flex justify-between">
          <span>Tip for future students <span className="font-normal text-gray-400">(optional)</span></span>
          <span className={`text-xs font-normal ${tip.length > TIP_MAX - 50 ? 'text-amber-600' : 'text-gray-400'}`}>{tip.length}/{TIP_MAX}</span>
        </label>
        <textarea
          id="tip"
          rows={3}
          maxLength={TIP_MAX}
          value={tip}
          onChange={(e) => setTip(e.target.value)}
          placeholder="e.g. Start the project early, the last week is busy."
          className="input resize-none"
        />
        <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">Keep it about the course. Tips can be reported by other students.</p>
      </div>

      {error && <p className="alert-error">{error}</p>}

      <div className="flex items-center justify-between gap-2 border-t border-gray-100 pt-4 dark:border-gray-800">
        {existing ? (
          <button type="button" onClick={handleDelete} disabled={busy} className="btn btn-danger">
            <Trash2 className="h-4 w-4" /> Delete
          </button>
        ) : <span />}
        <div className="flex gap-2">
          <button type="button" onClick={onCancel} className="btn btn-secondary">Cancel</button>
          <button type="submit" disabled={busy} className="btn btn-primary">
            {busy && <Loader2 className="h-4 w-4 animate-spin" />}
            {existing ? 'Update review' : 'Save review'}
          </button>
        </div>
      </div>
    </form>
  );
};

export default ReviewForm;
