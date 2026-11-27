import React, { useEffect, useState } from 'react';
import { Target } from 'lucide-react';
import { formatMoney } from '../../services/budgetApi';

interface DailyGoalEditorProps {
  goal: string | null;
  onSave: (goal: string | null) => Promise<void>;
}

const DailyGoalEditor: React.FC<DailyGoalEditorProps> = ({ goal, onSave }) => {
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState(goal ?? '');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => setValue(goal ?? ''), [goal]);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      // Empty field removes the goal
      await onSave(value === '' ? null : Number(value).toFixed(2));
      setEditing(false);
    } catch {
      setError('Could not save');
    }
  };

  if (!editing) {
    return (
      <button onClick={() => setEditing(true)}
        className="flex items-center gap-2 text-sm text-indigo-600 hover:text-indigo-500 dark:text-indigo-400">
        <Target className="w-4 h-4" />
        {goal === null ? 'Set daily goal' : `Goal ${formatMoney(goal)} / day`}
      </button>
    );
  }

  return (
    <form onSubmit={save} className="flex items-center gap-2 text-sm">
      <label htmlFor="daily-goal">Daily goal (€)</label>
      <input id="daily-goal" type="number" min="0" step="0.01" autoFocus value={value}
        onChange={(e) => setValue(e.target.value)} placeholder="e.g. 10"
        className="w-24 px-2 py-1 border rounded-md dark:bg-gray-700 dark:border-gray-600 dark:text-gray-100" />
      <button type="submit" className="px-3 py-1 text-white bg-indigo-600 rounded-md hover:bg-indigo-700">Save</button>
      <button type="button" onClick={() => { setEditing(false); setValue(goal ?? ''); }}
        className="px-2 py-1 text-gray-500 hover:text-gray-700 dark:text-gray-400">Cancel</button>
      {error && <span className="text-red-600 dark:text-red-400">{error}</span>}
    </form>
  );
};

export default DailyGoalEditor;
