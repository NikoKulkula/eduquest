import { useState, useRef, useEffect } from 'react';
import { Settings, Sun, Moon, Globe, User, LogOut } from 'lucide-react';
import { useTheme } from '../../hooks/useTheme';
import { useAuthStore } from '../../store/authStore';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { LANGUAGES, useT } from '../../i18n';

const initials = (name?: string) =>
  (name ?? '')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join('') || '?';

const SettingsMenu = () => {
  const [isOpen, setIsOpen] = useState(false);
  const { isDarkMode, toggleTheme } = useTheme();
  const { isAuthenticated, user, logout } = useAuthStore();
  const navigate = useNavigate();
  const menuRef = useRef<HTMLDivElement>(null);
  const { t, lang, setLang } = useT();

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    const handleKey = (event: KeyboardEvent) => event.key === 'Escape' && setIsOpen(false);

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKey);
    };
  }, []);

  const handleLogout = () => {
    logout();
    setIsOpen(false);
    navigate('/');
  };

  const handleProfileClick = () => {
    setIsOpen(false);
    navigate('/profile');
  };

  const item = 'flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm transition-colors';

  return (
    <div className="relative" ref={menuRef}>
      <button
        onClick={() => setIsOpen(!isOpen)}
        className={isAuthenticated
          ? 'ml-1 flex h-9 w-9 items-center justify-center rounded-full bg-gradient-to-br from-indigo-500 to-violet-600 text-xs font-bold text-white ring-2 ring-white transition-transform hover:scale-105 dark:ring-gray-900'
          : 'btn-icon'}
        aria-label={isAuthenticated ? t('nav.accountAndSettings') : t('nav.settings')}
        aria-expanded={isOpen}
        aria-haspopup="menu"
      >
        {isAuthenticated ? initials(user?.name) : <Settings className="h-5 w-5" />}
      </button>

      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, y: -4, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -4, scale: 0.97 }}
            transition={{ duration: 0.12 }}
            className="absolute right-0 z-50 mt-2 w-64 origin-top-right rounded-2xl border border-gray-200 bg-white p-2 shadow-lift dark:border-gray-800 dark:bg-gray-900"
            role="menu"
          >
            {isAuthenticated && user && (
              <div className="mb-1 border-b border-gray-100 px-3 pb-3 pt-2 dark:border-gray-800">
                <p className="truncate text-sm font-semibold text-gray-900 dark:text-gray-100">{user.name}</p>
                <p className="truncate text-xs text-gray-500 dark:text-gray-400">{user.email}</p>
              </div>
            )}

            <button
              onClick={toggleTheme}
              role="menuitemcheckbox"
              aria-checked={isDarkMode}
              className={`${item} justify-between text-gray-700 hover:bg-gray-100 dark:text-gray-200 dark:hover:bg-gray-800`}
            >
              <span className="flex items-center gap-2.5">
                {isDarkMode ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
                {t('nav.darkMode')}
              </span>
              <span
                className={`relative h-5 w-9 rounded-full transition-colors ${isDarkMode ? 'bg-indigo-500' : 'bg-gray-300'}`}
                aria-hidden="true"
              >
                <span
                  className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-all ${isDarkMode ? 'left-[18px]' : 'left-0.5'}`}
                />
              </span>
            </button>

            <div className={`${item} justify-between text-gray-700 dark:text-gray-200`} role="group" aria-label={t('nav.language')}>
              <span className="flex items-center gap-2.5">
                <Globe className="h-4 w-4" />
                {t('nav.language')}
              </span>
              <span className="flex rounded-lg bg-gray-100 p-0.5 dark:bg-gray-800">
                {LANGUAGES.map((option) => (
                  <button
                    key={option.id}
                    type="button"
                    onClick={() => setLang(option.id)}
                    role="menuitemradio"
                    aria-checked={lang === option.id}
                    lang={option.id}
                    title={option.label}
                    className={`rounded-md px-2 py-0.5 text-xs font-semibold uppercase transition-colors ${lang === option.id
                      ? 'bg-white text-indigo-700 shadow-sm dark:bg-gray-700 dark:text-indigo-200'
                      : 'text-gray-500 hover:text-gray-800 dark:text-gray-400 dark:hover:text-gray-100'}`}
                  >
                    {option.id}
                  </button>
                ))}
              </span>
            </div>

            {isAuthenticated && (
              <>
                <div className="my-1 border-t border-gray-100 dark:border-gray-800" />
                <button
                  onClick={handleProfileClick}
                  role="menuitem"
                  className={`${item} text-gray-700 hover:bg-gray-100 dark:text-gray-200 dark:hover:bg-gray-800`}
                >
                  <User className="h-4 w-4" />
                  {t('nav.profile')}
                </button>
                <button
                  onClick={handleLogout}
                  role="menuitem"
                  className={`${item} text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-500/10`}
                >
                  <LogOut className="h-4 w-4" />
                  {t('nav.logOut')}
                </button>
              </>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default SettingsMenu;
