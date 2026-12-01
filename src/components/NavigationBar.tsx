import React from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { Menu, X, MessageSquareQuote, GraduationCap, Brain, Receipt, Sparkles, Calendar, Home, Swords } from 'lucide-react';
import { useAuthStore } from '../store/authStore';
import SettingsMenu from './Settings/SettingsMenu';
import { MessageKey, useT } from '../i18n';

const navigation: { name: MessageKey; href: string; icon: typeof Home }[] = [
  { name: 'nav.home', href: '/', icon: Home },
  { name: 'nav.calendar', href: '/calendar', icon: Calendar },
  { name: 'nav.curriculum', href: '/curriculum', icon: Brain },
  { name: 'nav.reviews', href: '/reviews', icon: MessageSquareQuote },
  { name: 'nav.character', href: '/character', icon: GraduationCap },
  { name: 'nav.assistant', href: '/ai-assistant', icon: Sparkles },
  { name: 'nav.budget', href: '/budget', icon: Receipt },
];

export const Logo = () => {
  const { t } = useT();
  return (
  <Link to="/" className="group flex items-center gap-2.5" aria-label={t('nav.logoLabel')}>
    <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 via-violet-500 to-amber-400 text-white shadow-glow transition-transform group-hover:rotate-6">
      <Swords className="h-5 w-5" aria-hidden="true" />
    </span>
    <span className="font-display text-xl font-bold tracking-tight text-gray-900 dark:text-white">
      Edu<span className="text-indigo-600 dark:text-indigo-400">Quest</span>
    </span>
  </Link>
  );
};

const NavigationBar = () => {
  const [isOpen, setIsOpen] = React.useState(false);
  const { isAuthenticated } = useAuthStore();
  const location = useLocation();
  const { t } = useT();

  // Close the phone menu whenever the page changes
  React.useEffect(() => setIsOpen(false), [location.pathname]);

  // Signed out there is only Home, which the logo already covers
  const items = isAuthenticated ? navigation : [];

  const desktopClass = ({ isActive }: { isActive: boolean }) =>
    `inline-flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium transition-colors ${
      isActive
        ? 'bg-indigo-50 text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-200'
        : 'text-gray-600 hover:bg-gray-100 hover:text-gray-900 dark:text-gray-400 dark:hover:bg-gray-800 dark:hover:text-gray-100'
    }`;

  const mobileClass = ({ isActive }: { isActive: boolean }) =>
    `flex items-center gap-3 rounded-xl px-3 py-2.5 text-base font-medium ${
      isActive
        ? 'bg-indigo-50 text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-200'
        : 'text-gray-700 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-gray-800'
    }`;

  return (
    <nav className="sticky top-0 z-40 border-b border-gray-200/70 bg-white/75 backdrop-blur-xl dark:border-gray-800/80 dark:bg-gray-950/70">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <Logo />

        <div className="hidden lg:flex lg:items-center lg:gap-1">
          {items.map((item) => (
            <NavLink key={item.name} to={item.href} end={item.href === '/'} className={desktopClass}>
              <item.icon className="h-4 w-4" aria-hidden="true" />
              {t(item.name)}
            </NavLink>
          ))}
        </div>

        <div className="flex items-center gap-1">
          {!isAuthenticated && (
            <Link to="/auth?mode=login" className="btn btn-primary">
              {t('nav.signIn')}
            </Link>
          )}
          <SettingsMenu />
          <button
            onClick={() => setIsOpen(!isOpen)}
            className={`btn-icon lg:hidden ${isAuthenticated ? '' : '!hidden'}`}
            aria-label={isOpen ? t('nav.closeMenu') : t('nav.openMenu')}
            aria-expanded={isOpen}
          >
            {isOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {isOpen && (
        <div className="border-t border-gray-200/70 px-4 pb-4 pt-2 dark:border-gray-800 lg:hidden">
          <div className="space-y-1">
            {items.map((item) => (
              <NavLink key={item.name} to={item.href} end={item.href === '/'} className={mobileClass}>
                <item.icon className="h-5 w-5" aria-hidden="true" />
                {t(item.name)}
              </NavLink>
            ))}
          </div>
        </div>
      )}
    </nav>
  );
};

export default NavigationBar;
