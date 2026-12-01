import { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { MessageCircle, X } from 'lucide-react';
import AIChat from './AIChat';
import { rememberSeen, shouldAutoOpen, wasSeen } from './widgetPrefs';
import { useT } from '../../i18n';

const AUTO_OPEN_DELAY_MS = 3000;
const OPEN_KEY = 'chat-widget-open'; // sessionStorage: stays open over a page reload

type WidgetState = 'closed' | 'opened-automatically' | 'opened-by-user';

// Floating chat in the bottom-right corner. Shares its conversation with the Assistant page.
const ChatWidget = () => {
  const { pathname } = useLocation();
  const { t } = useT();
  // A restored window does not take the cursor, same as an automatic one
  const [state, setState] = useState<WidgetState>(() =>
    sessionStorage.getItem(OPEN_KEY) ? 'opened-automatically' : 'closed',
  );
  const launcherRef = useRef<HTMLButtonElement>(null);
  const returnFocus = useRef(false);
  const onAssistantPage = pathname === '/ai-assistant';

  useEffect(() => {
    if (!shouldAutoOpen(pathname, wasSeen(), window.innerWidth)) return;
    const timer = window.setTimeout(
      () => setState((current) => (current === 'closed' ? 'opened-automatically' : current)),
      AUTO_OPEN_DELAY_MS,
    );
    return () => window.clearTimeout(timer);
  }, [pathname]);

  useEffect(() => {
    if (state === 'closed' && returnFocus.current) {
      returnFocus.current = false;
      launcherRef.current?.focus();
    }
  }, [state]);

  useEffect(() => {
    if (state === 'closed') {
      sessionStorage.removeItem(OPEN_KEY);
    } else {
      sessionStorage.setItem(OPEN_KEY, '1');
      rememberSeen(); // opened either way: no need to show itself again
    }
  }, [state]);

  const close = () => {
    returnFocus.current = true;
    setState('closed');
  };

  if (onAssistantPage) return null;

  if (state === 'closed') {
    return (
      <button
        ref={launcherRef}
        type="button"
        onClick={() => setState('opened-by-user')}
        aria-label={t('assistant.open')}
        className="fixed bottom-4 right-4 z-40 flex h-14 w-14 items-center justify-center rounded-full bg-indigo-600 text-white shadow-lg transition-colors hover:bg-indigo-700 dark:bg-indigo-500 dark:hover:bg-indigo-400"
      >
        <MessageCircle className="h-6 w-6" aria-hidden="true" />
      </button>
    );
  }

  return (
    <div
      role="dialog"
      aria-label={t('assistant.title')}
      onKeyDown={(e) => e.key === 'Escape' && close()}
      className="fixed bottom-4 right-4 z-40 h-[min(34rem,calc(100dvh-6rem))] w-[min(24rem,calc(100vw-2rem))] shadow-2xl"
    >
      <AIChat compact autoFocus={state === 'opened-by-user'} />
      <button
        type="button"
        onClick={close}
        aria-label={t('assistant.close')}
        className="absolute right-3 top-3 rounded-lg bg-white p-1.5 text-gray-500 hover:bg-gray-100 hover:text-gray-900 dark:bg-gray-900 dark:text-gray-400 dark:hover:bg-gray-800 dark:hover:text-gray-100"
      >
        <X className="h-5 w-5" aria-hidden="true" />
      </button>
    </div>
  );
};

export default ChatWidget;
