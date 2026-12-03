import { CheckCircle2, Circle, Flame, Gift } from 'lucide-react';
import { MessageKey, useT } from '../../i18n';
import type { Quest } from '../../services/xpApi';

const BONUS_XP = 20;

interface Props {
  quests: Quest[];
  streak: number;
  bonusDone: boolean;
}

/** Today's quests (daily login first), the streak and the all-done bonus. */
const TodayCard = ({ quests, streak, bonusDone }: Props) => {
  const { t } = useT();

  return (
    <section className="card">
      <div className="mb-4 flex items-baseline justify-between gap-3">
        <h3 className="card-title">{t('character.today')}</h3>
        <span className="inline-flex items-center gap-1 text-sm font-medium text-amber-600 dark:text-amber-400">
          <Flame className="h-4 w-4" />
          {streak > 0 ? t('character.streak', { n: streak }) : t('character.streakNone')}
        </span>
      </div>
      <ul className="space-y-2">
        {quests.map((q) => (
          <li key={q.id} className={`card-muted flex items-center gap-3 ${q.done ? 'opacity-70' : ''}`}>
            {q.done
              ? <CheckCircle2 className="h-5 w-5 shrink-0 text-green-600 dark:text-green-400" />
              : <Circle className="h-5 w-5 shrink-0 text-gray-400" />}
            <span className={`flex-1 text-sm ${q.done ? 'line-through' : ''} text-gray-900 dark:text-gray-100`}>
              {t(`character.quest.${q.id}` as MessageKey)}
            </span>
            <span className="chip bg-indigo-100 text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-200">+{q.xp} XP</span>
          </li>
        ))}
      </ul>
      <p className="mt-3 flex items-center gap-1.5 text-xs text-gray-500 dark:text-gray-400">
        <Gift className="h-3.5 w-3.5" />
        {bonusDone ? t('character.bonusDone') : t('character.bonus', { xp: BONUS_XP })}
      </p>
    </section>
  );
};

export default TodayCard;
