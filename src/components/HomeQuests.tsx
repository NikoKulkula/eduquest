import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, Circle, Flame } from 'lucide-react';
import { MessageKey, useT } from '../i18n';
import { XpOverview, xpApi } from '../services/xpApi';

/** Today's quests as a small glass card on the home banner. Loading it also counts as the daily login. */
const HomeQuests = () => {
  const { t } = useT();
  const [xp, setXp] = useState<XpOverview | null>(null);

  useEffect(() => {
    xpApi.get().then(setXp).catch((error) => console.error('Failed to load quests:', error));
  }, []);

  if (!xp) return null;
  const done = xp.quests.filter((q) => q.done).length;

  return (
    <Link
      to="/character"
      className="block w-full rounded-2xl bg-white/15 p-4 ring-1 ring-inset ring-white/25 backdrop-blur-md transition hover:bg-white/20 sm:w-72"
    >
      <div className="flex items-center justify-between text-sm font-semibold">
        <span>{t('character.today')} · {done}/{xp.quests.length}</span>
        {xp.streak > 0 && (
          <span className="inline-flex items-center gap-1 text-amber-200">
            <Flame className="h-4 w-4" /> {xp.streak}
          </span>
        )}
      </div>
      <ul className="mt-3 space-y-1.5">
        {xp.quests.map((q) => (
          // On phones only the quests still to do are shown
          <li key={q.id} className={`items-center gap-2 text-sm ${q.done ? 'hidden sm:flex text-white/60' : 'flex'}`}>
            {q.done ? <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-300" /> : <Circle className="h-4 w-4 shrink-0 text-white/70" />}
            <span className={`flex-1 truncate ${q.done ? 'line-through' : ''}`}>{t(`character.quest.${q.id}` as MessageKey)}</span>
            <span className="text-xs tabular-nums text-white/80">+{q.xp}</span>
          </li>
        ))}
      </ul>
    </Link>
  );
};

export default HomeQuests;
