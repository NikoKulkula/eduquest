import { Link } from 'react-router-dom';
import { ArrowRight, CalendarClock, Shield, Sparkles, Wallet, GraduationCap, Bot, ScanLine } from 'lucide-react';
import { useT } from '../i18n';
import { formatMoney } from '../services/budgetApi';

/** Illustrative character card: shows what the app does without a stock photo. */
const PreviewCard = () => {
  const { t } = useT();
  return (
  <div className="relative mx-auto w-full max-w-md sm:pb-14" aria-hidden="true">
    <div className="absolute -inset-6 rounded-[2rem] bg-gradient-to-br from-indigo-500/25 via-violet-500/15 to-amber-400/20 blur-2xl" />

    <div className="relative rounded-3xl border border-white/60 bg-white/80 p-6 shadow-lift backdrop-blur-xl dark:border-gray-700/60 dark:bg-gray-900/80">
      <div className="flex items-center gap-4">
        <div className="relative">
          <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-500 to-violet-600 text-white shadow-glow">
            <Shield className="h-8 w-8" />
          </div>
          <span className="absolute -bottom-2 -right-2 flex h-7 w-7 items-center justify-center rounded-full bg-amber-400 text-xs font-bold text-amber-950 ring-4 ring-white dark:ring-gray-900">
            5
          </span>
        </div>
        <div>
          <p className="font-display text-lg font-semibold text-gray-900 dark:text-white">Aino Virtanen</p>
          <p className="text-sm text-gray-500 dark:text-gray-400">{t('home.preview.level')}</p>
        </div>
      </div>

      <div className="mt-5">
        <div className="mb-1.5 flex justify-between text-xs font-medium text-gray-500 dark:text-gray-400">
          <span>328 XP</span>
          <span>{t('home.preview.xpToLevel')}</span>
        </div>
        <div className="h-2.5 overflow-hidden rounded-full bg-gray-100 dark:bg-gray-800">
          <div className="h-full w-[65%] rounded-full bg-gradient-to-r from-amber-400 to-orange-500" />
        </div>
      </div>

      <div className="mt-5 grid grid-cols-2 gap-3">
        <div className="card-muted !p-3">
          <p className="flex items-center gap-1.5 text-xs text-gray-500 dark:text-gray-400">
            <GraduationCap className="h-3.5 w-3.5" /> {t('home.preview.credits')}
          </p>
          <p className="mt-1 font-display text-xl font-bold text-gray-900 dark:text-white">{t('common.ects', { n: 57 })}</p>
        </div>
        <div className="card-muted !p-3">
          <p className="flex items-center gap-1.5 text-xs text-gray-500 dark:text-gray-400">
            <Wallet className="h-3.5 w-3.5" /> {t('home.preview.today')}
          </p>
          <p className="mt-1 font-display text-xl font-bold text-gray-900 dark:text-white">
            {formatMoney(6.4)} <span className="text-sm font-medium text-gray-400">/ {formatMoney(10).replace(/[.,]00/, '')}</span>
          </p>
        </div>
      </div>

      <div className="mt-3 flex items-center gap-3 rounded-xl border border-red-200/70 bg-red-50/70 p-3 dark:border-red-500/20 dark:bg-red-500/10">
        <CalendarClock className="h-5 w-5 shrink-0 text-red-500" />
        <div className="min-w-0 text-sm">
          <p className="font-medium text-gray-900 dark:text-gray-100">{t('home.preview.exam')}</p>
          <p className="text-xs text-gray-500 dark:text-gray-400">{t('home.preview.examWhen')}</p>
        </div>
      </div>
    </div>

    <div className="absolute bottom-0 -left-4 hidden max-w-[15rem] items-start gap-2 rounded-2xl border border-gray-200 bg-white p-3 text-sm shadow-lift dark:border-gray-700 dark:bg-gray-900 sm:flex">
      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-violet-100 text-violet-600 dark:bg-violet-500/20 dark:text-violet-300">
        <Bot className="h-4 w-4" />
      </span>
      <p className="text-gray-700 dark:text-gray-300">{t('home.preview.assistantTip')}</p>
    </div>
  </div>
  );
};

const Hero = () => {
  const { t } = useT();
  return (
  <section className="relative overflow-hidden">
    <div className="absolute inset-0 bg-grid [mask-image:radial-gradient(ellipse_at_top,black_30%,transparent_75%)]" aria-hidden="true" />

    <div className="relative mx-auto grid max-w-7xl items-center gap-16 px-4 pb-20 pt-16 sm:px-6 sm:pt-20 lg:grid-cols-2 lg:px-8 lg:pb-28 lg:pt-24">
      <div className="animate-fade-up text-center lg:text-left">
        <span className="chip border border-indigo-200 bg-indigo-50 px-3 py-1 text-indigo-700 dark:border-indigo-500/30 dark:bg-indigo-500/10 dark:text-indigo-200">
          <Sparkles className="h-3.5 w-3.5" /> {t('home.hero.chip')}
        </span>

        <h1 className="mt-6 text-4xl font-extrabold leading-[1.05] text-gray-900 dark:text-white sm:text-5xl lg:text-6xl">
          {t('home.hero.titleStart')} <span className="text-gradient">{t('home.hero.titleHighlight')}</span>
        </h1>

        <p className="mx-auto mt-6 max-w-xl text-lg text-gray-600 dark:text-gray-400 lg:mx-0">
          {t('home.hero.text')}
        </p>

        <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row lg:justify-start">
          <Link to="/auth" className="btn btn-primary px-6 py-3 text-base">
            {t('home.hero.start')} <ArrowRight className="h-5 w-5" />
          </Link>
          <Link to="/auth?mode=login" className="btn btn-secondary px-6 py-3 text-base">
            {t('home.hero.haveAccount')}
          </Link>
        </div>

        <ul className="mt-10 flex flex-wrap justify-center gap-x-6 gap-y-2 text-sm text-gray-500 dark:text-gray-400 lg:justify-start">
          <li className="flex items-center gap-2"><GraduationCap className="h-4 w-4 text-indigo-500" /> {t('home.hero.koski')}</li>
          <li className="flex items-center gap-2"><ScanLine className="h-4 w-4 text-indigo-500" /> {t('home.hero.receipts')}</li>
          <li className="flex items-center gap-2"><Bot className="h-4 w-4 text-indigo-500" /> {t('home.hero.localAi')}</li>
        </ul>
      </div>

      <PreviewCard />
    </div>
  </section>
  );
};

export default Hero;
