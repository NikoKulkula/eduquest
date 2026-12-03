import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import Hero from '../components/Hero';
import HomeFeatures from '../components/HomeFeatures';
import HomeQuests from '../components/HomeQuests';
import { useAuthStore } from '../store/authStore';
import { useT } from '../i18n';

const WelcomeBack = ({ name }: { name?: string }) => {
  const { t } = useT();
  const first = name?.split(' ')[0];
  return (
  <section className="mx-auto max-w-7xl px-4 pt-10 sm:px-6 lg:px-8">
    <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-indigo-600 via-violet-600 to-fuchsia-600 px-6 py-10 text-white shadow-lift sm:px-10 sm:py-14 animate-fade-up">
      <div className="absolute inset-0 bg-grid opacity-20 [mask-image:linear-gradient(to_left,black,transparent)]" aria-hidden="true" />
      <div className="absolute -right-16 -top-16 h-64 w-64 rounded-full bg-amber-300/30 blur-3xl" aria-hidden="true" />
      <div className="relative flex flex-col gap-8 lg:flex-row lg:items-center lg:justify-between">
      <div className="max-w-2xl">
        <p className="text-sm font-medium text-indigo-100">{t('home.welcomeBack')}</p>
        <h1 className="mt-2 text-3xl font-extrabold sm:text-5xl">
          {first ? t('home.readyTitleNamed', { name: first }) : t('home.readyTitle')}
        </h1>
        <p className="mt-4 text-lg text-indigo-100">{t('home.readyText')}</p>
        <div className="mt-8 flex flex-wrap gap-3">
          <Link to="/curriculum" className="btn bg-white px-5 py-2.5 text-indigo-700 shadow-sm hover:bg-indigo-50">
            {t('home.checkProgress')} <ArrowRight className="h-4 w-4" />
          </Link>
          <Link to="/calendar" className="btn bg-white/15 px-5 py-2.5 text-white ring-1 ring-inset ring-white/30 hover:bg-white/25">
            {t('home.openCalendar')}
          </Link>
        </div>
      </div>
      <HomeQuests />
      </div>
    </div>
  </section>
  );
};

const HomePage = () => {
  const { user, isAuthenticated } = useAuthStore();
  const { t } = useT();

  return (
    <div>
      {isAuthenticated ? <WelcomeBack name={user?.name} /> : <Hero />}

      <section className="mx-auto max-w-7xl px-4 pb-24 pt-16 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-2xl text-center">
          <h2 className="text-3xl font-bold text-gray-900 dark:text-white sm:text-4xl">
            {isAuthenticated ? t('home.continueTitle') : t('home.everythingTitle')}
          </h2>
          <p className="mt-3 text-gray-600 dark:text-gray-400">
            {t('home.builtAround')}
          </p>
        </div>
        <div className="mt-12">
          <HomeFeatures isAuthenticated={isAuthenticated} />
        </div>
      </section>

      <footer className="border-t border-gray-200/70 py-8 text-center text-sm text-gray-500 dark:border-gray-800 dark:text-gray-500">
        {t('home.footer')}
      </footer>
    </div>
  );
};

export default HomePage;
