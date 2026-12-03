import { motion } from 'framer-motion';
import { Shield, Code, Database, Network, Lock, GraduationCap, Calendar, School, BookOpen, Star, Award, PenLine, Trophy, Sparkles } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useCharacterStore } from './characterStore';
import { useAuthStore } from '../../store/authStore';
import { useEffect, useState } from 'react';
import SkillTree from './SkillTree';
import LevelProgress from './LevelProgress';
import api from '../../services/api';
import { useReviews } from '../../hooks/useReviews';
import { courseKey } from '../../services/reviewsApi';
import { MessageKey, useT } from '../../i18n';
import { xpApi } from '../../services/xpApi';
import TodayCard from './TodayCard';

/** Store texts are English; known ones have translations (unknown ones are shown as they are) */
const known = (key: string, t: (k: MessageKey) => string, fallback: string) => {
  const text = t(key as MessageKey);
  return text === key ? fallback : text;
};

interface CompletedCourse {
  course_name: string;
  institution: string;
  credits: number;
  completion_date: string;
}

const CharacterProfile = () => {
  const { character, skills, loadXp } = useCharacterStore();
  const { user } = useAuthStore();
  const [completedCourses, setCompletedCourses] = useState<CompletedCourse[]>([]);
  const [loading, setLoading] = useState(false);
  const { mine } = useReviews();
  const { t, formatDate } = useT();

  useEffect(() => {
    const fetchCompletedCourses = async () => {
      if (!user?.id) return;

      try {
        setLoading(true);
        const response = await api.get(`/users/${user.id}/completed-courses`);
        const courses: CompletedCourse[] = response.data;
        setCompletedCourses(courses);
      } catch (error) {
        console.error('Failed to fetch completed courses:', error);
      } finally {
        setLoading(false);
      }
    };

    fetchCompletedCourses();
    // Opening the page also grants the daily login quest
    xpApi.get().then(loadXp).catch((error) => console.error('Failed to load XP:', error));
  }, [user?.id, loadXp]);

  const totalEcts = completedCourses.reduce((sum: number, course: CompletedCourse) => sum + course.credits, 0);
  const reviewedCount = completedCourses.filter((c) => mine[courseKey(c.course_name)]).length;
  const unlockedAchievements = character.achievements.filter((a) => a.done).length;

  const stats = [
    { icon: GraduationCap, label: t('character.credits'), value: t('common.ects', { n: totalEcts }) },
    { icon: BookOpen, label: t('character.courses'), value: String(completedCourses.length) },
    { icon: Star, label: t('character.level'), value: String(character.level) },
    { icon: Award, label: t('character.achievements'), value: `${unlockedAchievements} / ${character.achievements.length}` },
  ];

  return (
    <div className="space-y-6">
      {/* Character card */}
      <section className="card relative overflow-hidden">
        <div className="absolute -right-20 -top-20 h-64 w-64 rounded-full bg-gradient-to-br from-indigo-500/20 to-amber-400/20 blur-3xl" aria-hidden="true" />
        <div className="relative grid gap-8 lg:grid-cols-[1fr_auto] lg:items-center">
          <div>
            <div className="flex items-center gap-5">
              <div className="relative">
                <div className="flex h-20 w-20 items-center justify-center rounded-3xl bg-gradient-to-br from-indigo-500 to-violet-600 text-white shadow-glow">
                  <Shield className="h-10 w-10" />
                </div>
                <motion.span
                  className="absolute -bottom-2 -right-2 flex h-9 w-9 items-center justify-center rounded-full bg-amber-400 font-display text-sm font-bold text-amber-950 ring-4 ring-white dark:ring-gray-900"
                  whileHover={{ scale: 1.1 }}
                  aria-label={t('character.levelN', { n: character.level })}
                >
                  {character.level}
                </motion.span>
              </div>
              <div className="min-w-0">
                <h2 className="truncate text-2xl font-bold text-gray-900 dark:text-white">{user?.name || character.name}</h2>
                <p className="mt-0.5 font-medium text-indigo-600 dark:text-indigo-300">{known(`character.rank.${character.title}`, t, character.title)}</p>
              </div>
            </div>

            <div className="mt-6 max-w-xl">
              <LevelProgress currentXP={character.currentXP} requiredXP={character.requiredXP} level={character.level} />
            </div>
          </div>

          <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-2">
            {stats.map(({ icon: Icon, label, value }) => (
              <div key={label} className="card-muted min-w-[8.5rem]">
                <dt className="stat-label flex items-center gap-1.5"><Icon className="h-3.5 w-3.5" /> {label}</dt>
                <dd className="mt-1 font-display text-xl font-bold tabular-nums text-gray-900 dark:text-white">{value}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-5">
        {/* Completed courses */}
        <section className="card lg:col-span-2 lg:self-start">
          <div className="mb-4 flex items-baseline justify-between gap-3">
            <h3 className="card-title">{t('character.completedCourses')}</h3>
            {completedCourses.length > 0 && (
              <Link to="/reviews" className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600 hover:text-indigo-500 dark:text-indigo-400">
                <PenLine className="h-3 w-3" /> {t('character.reviewed', { done: reviewedCount, total: completedCourses.length })}
              </Link>
            )}
          </div>
          <div className="max-h-[32rem] space-y-2 overflow-y-auto pr-1">
            {loading ? (
              <p className="py-8 text-center text-sm text-gray-500 dark:text-gray-400">{t('character.loadingCourses')}</p>
            ) : completedCourses.length > 0 ? (
              completedCourses.map((course, index) => (
                <div key={index} className="card-muted transition-colors hover:border-indigo-200 dark:hover:border-indigo-500/40">
                  <div className="flex items-start justify-between gap-3">
                    <h4 className="font-medium text-gray-900 dark:text-gray-100">{course.course_name}</h4>
                    <span className="chip shrink-0 bg-indigo-100 text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-200">
                      {t('common.ects', { n: course.credits })}
                    </span>
                  </div>
                  <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-gray-500 dark:text-gray-400">
                    <span className="flex items-center gap-1"><School className="h-3.5 w-3.5" /> {course.institution}</span>
                    <span className="flex items-center gap-1"><Calendar className="h-3.5 w-3.5" /> {formatDate(course.completion_date)}</span>
                  </div>
                </div>
              ))
            ) : (
              <div className="rounded-xl border border-dashed border-gray-300 px-4 py-10 text-center dark:border-gray-700">
                <BookOpen className="mx-auto h-8 w-8 text-gray-300 dark:text-gray-600" />
                <p className="mt-3 text-sm text-gray-600 dark:text-gray-400">
                  {user?.courseLink ? t('character.noCourses') : t('character.addLink')}
                </p>
                {!user?.courseLink && (
                  <Link to="/profile" className="btn btn-soft mt-4">{t('character.goToProfile')}</Link>
                )}
              </div>
            )}
          </div>
        </section>

        {/* Skills and achievements */}
        <div className="space-y-6 lg:col-span-3">
          <TodayCard quests={character.quests} streak={character.streak} bonusDone={character.bonusDone} />

          <section className="card">
            <h3 className="card-title mb-4">{t('character.skillTrees')}</h3>
            <div className="grid gap-4 sm:grid-cols-2">
              <SkillTree skills={skills.programming} icon={<Code className="h-5 w-5" />} title={t('character.tree.programming')} totalCredits={totalEcts} />
              <SkillTree skills={skills.databases} icon={<Database className="h-5 w-5" />} title={t('character.tree.databases')} totalCredits={totalEcts} />
              <SkillTree skills={skills.networking} icon={<Network className="h-5 w-5" />} title={t('character.tree.networking')} totalCredits={totalEcts} />
              <SkillTree skills={skills.security} icon={<Lock className="h-5 w-5" />} title={t('character.tree.security')} totalCredits={totalEcts} />
            </div>
          </section>

          <section className="card">
            <h3 className="card-title mb-4">{t('character.achievements')}</h3>
            <ul className="grid gap-3 sm:grid-cols-2">
              {character.achievements.map((a) => (
                <li
                  key={a.id}
                  className={`flex items-center gap-3 rounded-xl border p-3 ${a.done
                    ? 'border-amber-200 bg-amber-50 dark:border-amber-500/30 dark:bg-amber-500/10'
                    : 'border-gray-200 opacity-60 dark:border-gray-800'}`}
                >
                  <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${a.done
                    ? 'bg-amber-400 text-amber-950'
                    : 'bg-gray-100 text-gray-400 dark:bg-gray-800'}`}>
                    {a.done ? <Trophy className="h-4 w-4" /> : <Lock className="h-4 w-4" />}
                  </span>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-gray-900 dark:text-gray-100">{t(`character.ach.${a.id}` as MessageKey)}</p>
                    <p className="text-xs text-gray-500 dark:text-gray-400">{t(`character.ach.${a.id}.desc` as MessageKey)}</p>
                  </div>
                  <span className="sr-only">{a.done ? t('character.unlocked') : t('character.locked')}</span>
                </li>
              ))}
            </ul>
          </section>

          <section className="card">
            <h3 className="card-title mb-4">{t('character.recentXp')}</h3>
            {character.recent.length > 0 ? (
              <ul className="space-y-1.5">
                {character.recent.map((r) => (
                  <li key={r.source_key} className="flex items-center justify-between gap-3 text-sm">
                    <span className="flex items-center gap-2 text-gray-700 dark:text-gray-300">
                      <Sparkles className="h-3.5 w-3.5 text-amber-500" />
                      {r.source === 'quest'
                        ? t(`character.quest.${r.source_key.split(':')[2]}` as MessageKey)
                        : t(`character.source.${r.source}` as MessageKey)}
                      <span className="text-xs text-gray-400">{formatDate(r.created_at)}</span>
                    </span>
                    <span className="font-medium tabular-nums text-indigo-600 dark:text-indigo-300">+{r.xp} XP</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-gray-500 dark:text-gray-400">{t('character.noRecentXp')}</p>
            )}
          </section>
        </div>
      </div>

    </div>
  );
};

export default CharacterProfile;
