import React, { useEffect, useState } from 'react';
import { Target } from 'lucide-react';
import { formatMoney } from '../../services/budgetApi';
import { useT } from '../../i18n';

interface DailyGoalEditorProps {
  goal: string | null;
  onSave: (goal: string | null) => Promise<void>;
}

const DailyGoalEditor: React.FC<DailyGoalEditorProps> = ({ goal, onSave }) => {
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState(goal ?? '');
  const [error, setError] = useState<string | null>(null);
  const { t } = useT();

  useEffect(() => setValue(goal ?? ''), [goal]);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      // Empty field removes the goal
      await onSave(value === '' ? null : Number(value).toFixed(2));
      setEditing(false);
    } catch {
      setError(t('budget.goal.saveFailed'));
    }
  };

  if (!editing) {
    return (
      <button onClick={() => setEditing(true)}
        className="btn btn-soft px-3 py-1.5">
        <Target className="w-4 h-4" />
        {goal === null ? t('budget.goal.set') : t('budget.goal.current', { amount: formatMoney(goal) })}
      </button>
    );
  }

  return (
    <form onSubmit={save} className="flex items-center gap-2 text-sm">
      <label htmlFor="daily-goal">{t('budget.goal.label')}</label>
      <input id="daily-goal" type="number" min="0" step="0.01" autoFocus value={value}
        onChange={(e) => setValue(e.target.value)} placeholder={t('budget.goal.placeholder')}
        className="input w-24 px-2.5 py-1.5" />
      <button type="submit" className="btn btn-primary px-3 py-1.5">{t('common.save')}</button>
      <button type="button" onClick={() => { setEditing(false); setValue(goal ?? ''); }}
        className="btn btn-ghost px-3 py-1.5">{t('common.cancel')}</button>
      {error && <span className="text-red-600 dark:text-red-400">{error}</span>}
    </form>
  );
};

export default DailyGoalEditor;
