import { describe, expect, it } from 'vitest';
import { AxiosError, AxiosHeaders } from 'axios';
import { format, translate, useLanguageStore } from '.';
import { apiErrorText, translateServerMessage } from './apiErrors';

const axiosError = (status?: number, detail?: unknown) =>
  new AxiosError('Request failed', 'ERR', undefined, undefined, status === undefined ? undefined : {
    status, statusText: '', headers: {}, config: { headers: new AxiosHeaders() }, data: detail === undefined ? {} : { detail },
  });

describe('format', () => {
  it('fills in variables', () => {
    expect(format('en', 'auth.passwordPlaceholder', { n: 8 })).toBe('At least 8 characters');
    expect(format('fi', 'auth.passwordPlaceholder', { n: 8 })).toBe('Vähintään 8 merkkiä');
  });

  it('formats numbers for the language', () => {
    expect(format('en', 'common.credits', { n: 2.5 })).toBe('2.5 cr');
    expect(format('fi', 'common.credits', { n: 2.5 })).toBe('2,5 op');
    expect(format('fi', 'common.credits', { n: 3.25 })).toBe('3,3 op');   // one decimal at most
  });

  it('leaves a missing variable visible instead of printing "undefined"', () => {
    expect(format('en', 'auth.passwordPlaceholder')).toBe('At least {n} characters');
  });

  it('follows the chosen language outside components', () => {
    useLanguageStore.setState({ lang: 'fi' });
    expect(translate('nav.home')).toBe('Etusivu');
    useLanguageStore.setState({ lang: 'en' });
    expect(translate('nav.home')).toBe('Home');
  });
});

describe('API error messages', () => {
  it("translates the API's own messages", () => {
    useLanguageStore.setState({ lang: 'fi' });
    expect(apiErrorText(axiosError(422, 'Invalid Opintopolku share link'))).toBe('Virheellinen Opintopolun jakolinkki');
    expect(translateServerMessage('Could not find products or a total. Fill in the details from the text.'))
      .toBe('Tuotteita tai loppusummaa ei löytynyt. Täytä tiedot tunnistetusta tekstistä.');
  });

  it('shows unknown API messages as they are', () => {
    useLanguageStore.setState({ lang: 'fi' });
    expect(apiErrorText(axiosError(400, 'Something new from the API'))).toBe('Something new from the API');
  });

  it('explains a missing connection and rate limits', () => {
    expect(apiErrorText(axiosError())).toBe(translate('errors.offline'));
    expect(apiErrorText(axiosError(429))).toBe(translate('errors.tooManyRequests'));
  });

  it('uses the fallback for errors without a message', () => {
    expect(apiErrorText(axiosError(500), 'progress.loadFailed')).toBe('Could not load your progress.');
    expect(apiErrorText(axiosError(500, [{ msg: 'field required' }]), 'progress.loadFailed')).toBe('Could not load your progress.');
    expect(apiErrorText('not an error')).toBe(translate('common.genericError'));
  });

  it("translates the texts api.ts throws for logins", () => {
    useLanguageStore.setState({ lang: 'fi' });
    expect(apiErrorText(new Error('Invalid email or password'))).toBe('Väärä sähköposti tai salasana');
  });
});
