import axios from 'axios';
import { en } from './messages/errors';
import { MessageKey, translate } from '.';

/** English `detail` text from the API → its translation key. Built from messages/errors.ts. */
const SERVER_MESSAGES: Record<string, MessageKey> = Object.fromEntries(
  Object.entries(en).map(([key, text]) => [text, key as MessageKey]),
);

/** A message from the API (or a thrown Error) in the user's language. Unknown texts are shown as they are. */
export const translateServerMessage = (text: string): string => {
  const key = SERVER_MESSAGES[text];
  return key ? translate(key) : text;
};

/** Text for any error: the API's `detail` when it has one, otherwise the fallback. */
export const apiErrorText = (err: unknown, fallback: MessageKey = 'common.genericError'): string => {
  if (axios.isAxiosError(err)) {
    const detail = err.response?.data?.detail;
    if (typeof detail === 'string') return translateServerMessage(detail);
    if (!err.response) return translate('errors.offline');
    if (err.response.status === 429) return translate('errors.tooManyRequests');
    return translate(fallback);
  }
  if (err instanceof Error && err.message) return translateServerMessage(err.message);
  return translate(fallback);
};
