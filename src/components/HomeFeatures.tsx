import React from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight, ArrowUpRight, Brain, Calendar, GraduationCap, Link2, MessageSquareQuote, Receipt, Rocket, Sparkles,
  Star, Trophy, Bot, Check,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { MessageKey, useT } from '../i18n';

/* ---------------------------------------------------------------------------
 * Small decorative previews, one per feature. Plain markup, no data: they show
 * what each part of the app looks like. Hidden from screen readers.
 * ------------------------------------------------------------------------ */

const CharacterPreview = () => {
  const { t } = useT();
  return (
  <div className="flex h-full items-center gap-5">
  <div className="flex min-w-0 flex-1 flex-col justify-center gap-4">
    <div className="flex items-center gap-3">
      <div className="relative">
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-500 to-violet-600 text-white shadow-glow">
          <GraduationCap className="h-6 w-6" />
        </div>
        <span className="absolute -bottom-1.5 -right-1.5 flex h-6 w-6 items-center justify-center rounded-full bg-amber-400 text-[11px] font-bold text-amber-950 ring-2 ring-white dark:ring-gray-900">5</span>
      </div>
      <div className="flex-1">
        <div className="mb-1.5 flex justify-between text-xs font-medium text-gray-500 dark:text-gray-400">
          <span>{t('home.features.junior')}</span><span>328 / 506 XP</span>
        </div>
        <div className="h-2.5 overflow-hidden rounded-full bg-white/80 dark:bg-gray-800">
          <div className="h-full w-[65%] rounded-full bg-gradient-to-r from-amber-400 to-orange-500 transition-all duration-700 group-hover:w-[80%]" />
        </div>
      </div>
    </div>
    <div className="flex flex-wrap gap-2">
      {([['home.features.firstSteps', Star], ['home.features.knowledgeSeeker', Trophy]] as [MessageKey, LucideIcon][]).map(([label, I]) => (
        <span key={label} className="chip bg-amber-100 px-2.5 py-1 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300">
          <I className="h-3 w-3" /> {t(label)}
        </span>
      ))}
      <span className="chip bg-white/70 px-2.5 py-1 text-gray-400 dark:bg-gray-800 dark:text-gray-500">{t('home.features.locked')}</span>
    </div>
  </div>
  {/* Extra stats only where the wide card has room */}
  <div className="hidden shrink-0 flex-col gap-2 sm:flex">
    {[['57', t('home.features.ects')], ['12', t('home.features.courses')]].map(([value, label]) => (
      <div key={label} className="w-24 rounded-xl bg-white/80 px-3 py-2 dark:bg-gray-800">
        <p className="font-display text-xl font-bold leading-tight text-gray-900 dark:text-white">{value}</p>
        <p className="text-[11px] text-gray-500 dark:text-gray-400">{label}</p>
      </div>
    ))}
  </div>
  </div>
  );
};

const AssistantPreview = () => {
  const { t } = useT();
  return (
  <div className="flex h-full flex-col justify-center gap-2 text-xs">
    <div className="ml-auto max-w-[85%] rounded-2xl rounded-br-md bg-indigo-600 px-3 py-2 text-white">
      {t('home.features.chatQuestion')}
    </div>
    <div className="flex items-end gap-2">
      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-violet-100 text-violet-600 dark:bg-violet-500/20 dark:text-violet-300">
        <Bot className="h-3.5 w-3.5" />
      </span>
      <div className="max-w-[85%] rounded-2xl rounded-bl-md bg-white px-3 py-2 text-gray-700 shadow-sm dark:bg-gray-800 dark:text-gray-200">
        {t('home.features.chatAnswer')}
      </div>
    </div>
  </div>
  );
};

const CalendarPreview = () => {
  const { t } = useT();
  const names = t('home.features.weekdays').split(',');
  const dots = ['', 'bg-sky-500', '', 'bg-amber-500', 'bg-red-500', '', 'bg-violet-500'];
  const days = names.map((name, i) => [name, 24 + i, dots[i]] as const);
  return (
    <div className="flex h-full flex-col justify-center gap-3">
      <div className="grid grid-cols-7 gap-1.5">
        {days.map(([name, date, dot]) => (
          <div
            key={name}
            className={`flex flex-col items-center gap-1 rounded-lg py-1.5 text-[10px] ${date === 28
              ? 'bg-indigo-600 text-white'
              : 'bg-white/80 text-gray-600 dark:bg-gray-800 dark:text-gray-300'}`}
          >
            <span className="opacity-70">{name}</span>
            <span className="text-xs font-semibold">{date}</span>
            <span className={`h-1 w-1 rounded-full ${dot || 'bg-transparent'} ${date === 28 ? '!bg-white' : ''}`} />
          </div>
        ))}
      </div>
      <div className="flex items-center gap-2 rounded-lg bg-white/80 px-2.5 py-1.5 text-xs dark:bg-gray-800">
        <span className="h-6 w-1 rounded-full bg-red-500" />
        <span className="flex-1 font-medium text-gray-800 dark:text-gray-100">{t('home.preview.exam')}</span>
        <span className="text-gray-400">{t('home.features.fri')}</span>
      </div>
    </div>
  );
};

const BudgetPreview = () => {
  const { t, formatNumber } = useT();
  // Heights in %, the goal line sits at 60%
  const bars = [35, 52, 20, 70, 45, 30, 88, 40, 55, 25];
  return (
    <div className="flex h-full flex-col justify-center">
      <div className="mb-2 flex items-baseline justify-between text-xs">
        <span className="font-display text-lg font-bold text-gray-900 dark:text-white">{formatNumber(6.4, 2)} €</span>
        <span className="text-gray-500 dark:text-gray-400">{t('home.features.todayGoal')}</span>
      </div>
      <div className="relative flex h-16 items-end gap-1.5">
        <div className="absolute inset-x-0 bottom-[60%] border-t-2 border-dashed border-red-400/70" />
        {bars.map((h, i) => (
          <div
            key={i}
            className={`flex-1 rounded-t-[3px] transition-all duration-500 group-hover:opacity-100 ${h > 60 ? 'bg-red-500' : 'bg-indigo-500 opacity-80'}`}
            style={{ height: `${h}%`, transitionDelay: `${i * 30}ms` }}
          />
        ))}
      </div>
    </div>
  );
};

const CurriculumPreview = () => (
  <div className="flex h-full items-center justify-center gap-3">
    {[[true, true], [true, false], [false, false]].map((col, c) => (
      <div key={c} className="flex flex-1 flex-col gap-2">
        <span className="h-1.5 w-8 rounded-full bg-indigo-400/60" />
        {col.map((done, r) => (
          <div
            key={r}
            className={`flex h-8 items-center justify-between rounded-lg border px-2 ${done
              ? 'border-emerald-300 bg-emerald-50 dark:border-emerald-500/40 dark:bg-emerald-950'
              : 'border-gray-200 bg-white dark:border-gray-700 dark:bg-gray-800'}`}
          >
            <span className="h-1.5 w-8 rounded-full bg-gray-300 dark:bg-gray-600" />
            {done && <Check className="h-3 w-3 text-emerald-500" />}
          </div>
        ))}
      </div>
    ))}
  </div>
);

const ReviewsPreview = () => {
  const { t, formatNumber } = useT();
  return (
  <div className="flex h-full items-center gap-3">
    <div className="grid shrink-0 grid-cols-1 gap-2">
      {[[t('home.features.difficulty'), formatNumber(3.4), 'w-[68%]'], [t('home.features.workload'), formatNumber(4.1), 'w-[82%]']].map(([label, value, width]) => (
        <div key={label} className="w-32 rounded-lg bg-white/80 px-2.5 py-1.5 dark:bg-gray-800">
          <div className="flex items-baseline justify-between text-[10px] text-gray-500 dark:text-gray-400">
            <span>{label}</span><span className="font-display text-sm font-bold text-gray-900 dark:text-white">{value}</span>
          </div>
          <div className="mt-1 h-1 overflow-hidden rounded-full bg-gray-200 dark:bg-gray-700">
            <div className={`h-full rounded-full bg-indigo-500 ${width}`} />
          </div>
        </div>
      ))}
    </div>
    <div className="min-w-0 flex-1 rounded-xl rounded-bl-sm bg-white px-3 py-2 text-xs text-gray-700 shadow-sm dark:bg-gray-800 dark:text-gray-200">
      {t('home.features.tipQuote')}
      <span className="mt-1 block text-[10px] text-gray-400">{t('home.features.tipAuthor')}</span>
    </div>
  </div>
  );
};

/* ---------------------------------------------------------------------------
 * Cards
 * ------------------------------------------------------------------------ */

interface BentoCardProps {
  icon: LucideIcon;
  title: string;
  description: string;
  link: string;
  /** Icon badge colours */
  tone: string;
  /** Background of the preview panel */
  panel: string;
  preview: React.ReactNode;
  badge?: string;
  className?: string;
}

const BentoCard: React.FC<BentoCardProps> = ({ icon: Icon, title, description, link, tone, panel, preview, badge, className = '' }) => (
  <Link
    to={link}
    className={`group card flex flex-col gap-5 !p-5 transition-all duration-200 hover:-translate-y-1 hover:border-indigo-200 hover:shadow-lift dark:hover:border-indigo-500/40 ${className}`}
  >
    <div className={`relative h-40 overflow-hidden rounded-xl p-4 ${panel}`} aria-hidden="true">
      <div className="absolute inset-0 bg-grid opacity-40 [mask-image:radial-gradient(ellipse_at_center,black,transparent_75%)]" />
      <div className="relative h-full transition-transform duration-300 group-hover:scale-[1.03]">{preview}</div>
    </div>
    <div className="flex items-start gap-3 px-1">
      <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${tone}`}>
        <Icon className="h-5 w-5" aria-hidden="true" />
      </span>
      <div className="min-w-0 flex-1">
        <h3 className="flex items-center gap-2 text-lg font-semibold text-gray-900 dark:text-gray-50">
          {title}
          {badge && <span className="chip bg-emerald-100 font-sans text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300">{badge}</span>}
        </h3>
        <p className="mt-1 text-sm leading-relaxed text-gray-600 dark:text-gray-400">{description}</p>
      </div>
      <ArrowUpRight className="h-5 w-5 shrink-0 text-gray-300 transition-all group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-indigo-500 dark:text-gray-600" />
    </div>
  </Link>
);

const steps: { icon: LucideIcon; title: MessageKey; text: MessageKey }[] = [
  { icon: Link2, title: 'home.steps.connect', text: 'home.steps.connectText' },
  { icon: Trophy, title: 'home.steps.earn', text: 'home.steps.earnText' },
  { icon: Rocket, title: 'home.steps.plan', text: 'home.steps.planText' },
];

/** Call-to-action tile for visitors: the three steps plus a sign-up button. */
const GetStartedCard = () => {
  const { t } = useT();
  return (
  <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-indigo-600 via-violet-600 to-fuchsia-600 p-6 text-white shadow-lift sm:p-8 lg:col-span-2">
    <div className="absolute inset-0 bg-grid opacity-20 [mask-image:linear-gradient(to_left,black,transparent)]" aria-hidden="true" />
    <div className="absolute -bottom-20 -right-16 h-64 w-64 rounded-full bg-amber-300/30 blur-3xl" aria-hidden="true" />
    <div className="relative flex h-full flex-col gap-6">
      <div>
        <p className="text-sm font-medium text-indigo-100">{t('home.steps.label')}</p>
        <h3 className="mt-1 text-2xl font-bold sm:text-3xl">{t('home.steps.title')}</h3>
      </div>
      <ol className="grid gap-4 sm:grid-cols-3">
        {steps.map((step, i) => (
          <li key={step.title} className="rounded-xl bg-white/10 p-4 ring-1 ring-inset ring-white/20 backdrop-blur-sm">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-white font-display text-sm font-bold text-indigo-700">
              {i + 1}
            </span>
            <p className="mt-3 flex items-center gap-1.5 font-semibold">
              <step.icon className="h-4 w-4 text-indigo-200" aria-hidden="true" /> {t(step.title)}
            </p>
            <p className="mt-1 text-sm text-indigo-100">{t(step.text)}</p>
          </li>
        ))}
      </ol>
      <div className="mt-auto">
        <Link to="/auth" className="btn bg-white px-5 py-2.5 text-indigo-700 shadow-sm hover:bg-indigo-50">
          {t('home.steps.create')} <ArrowRight className="h-4 w-4" />
        </Link>
      </div>
    </div>
  </div>
  );
};

const HomeFeatures = ({ isAuthenticated }: { isAuthenticated: boolean }) => {
  const { t } = useT();
  return (
  <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
    <BentoCard
      className="md:col-span-2"
      icon={GraduationCap}
      title={t('home.features.character.title')}
      description={t('home.features.character.text')}
      link="/character"
      tone="bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300"
      panel="bg-gradient-to-br from-amber-50 to-orange-50 dark:from-amber-500/10 dark:to-orange-500/5"
      preview={<CharacterPreview />}
    />
    <BentoCard
      icon={Sparkles}
      title={t('home.features.assistant.title')}
      description={t('home.features.assistant.text')}
      link="/ai-assistant"
      tone="bg-violet-100 text-violet-600 dark:bg-violet-500/15 dark:text-violet-300"
      panel="bg-gradient-to-br from-violet-50 to-indigo-50 dark:from-violet-500/10 dark:to-indigo-500/5"
      preview={<AssistantPreview />}
    />
    <BentoCard
      icon={Calendar}
      title={t('home.features.calendar.title')}
      description={t('home.features.calendar.text')}
      link="/calendar"
      tone="bg-rose-100 text-rose-600 dark:bg-rose-500/15 dark:text-rose-300"
      panel="bg-gradient-to-br from-rose-50 to-pink-50 dark:from-rose-500/10 dark:to-pink-500/5"
      preview={<CalendarPreview />}
    />
    <BentoCard
      icon={Receipt}
      title={t('home.features.budget.title')}
      description={t('home.features.budget.text')}
      link="/budget"
      tone="bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300"
      panel="bg-gradient-to-br from-emerald-50 to-teal-50 dark:from-emerald-500/10 dark:to-teal-500/5"
      preview={<BudgetPreview />}
    />
    <BentoCard
      icon={Brain}
      title={t('home.features.curriculum.title')}
      description={t('home.features.curriculum.text')}
      link="/curriculum"
      badge={t('home.features.new')}
      tone="bg-sky-100 text-sky-600 dark:bg-sky-500/15 dark:text-sky-300"
      panel="bg-gradient-to-br from-sky-50 to-cyan-50 dark:from-sky-500/10 dark:to-cyan-500/5"
      preview={<CurriculumPreview />}
    />
    <BentoCard
      className={isAuthenticated ? 'md:col-span-2 lg:col-span-3' : ''}
      icon={MessageSquareQuote}
      title={t('home.features.reviews.title')}
      description={t('home.features.reviews.text')}
      link="/reviews"
      tone="bg-indigo-100 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-300"
      panel="bg-gradient-to-br from-indigo-50 to-slate-50 dark:from-indigo-500/10 dark:to-slate-500/5"
      preview={<ReviewsPreview />}
    />
    {!isAuthenticated && <GetStartedCard />}
  </div>
  );
};

export default HomeFeatures;
