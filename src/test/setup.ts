// Runs before every frontend test file (see vite.config.ts)
import '@testing-library/jest-dom/vitest';
import { afterEach } from 'vitest';
import { cleanup } from '@testing-library/react';
import { useLanguageStore } from '../i18n';

afterEach(() => {
  cleanup();
  // Tests that switch the language don't leak it into the next test
  useLanguageStore.setState({ lang: 'en' });
  localStorage.clear();
  sessionStorage.clear();
});

useLanguageStore.setState({ lang: 'en' });
