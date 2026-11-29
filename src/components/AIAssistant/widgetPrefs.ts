// When the floating chat opens by itself, and how a dismissal is remembered.

const DISMISSED_KEY = 'chat-widget-dismissed';

export function wasDismissed(): boolean {
  try {
    return localStorage.getItem(DISMISSED_KEY) === '1';
  } catch {
    return false; // storage blocked by the browser
  }
}

export function rememberDismissed(): void {
  try {
    localStorage.setItem(DISMISSED_KEY, '1');
  } catch {
    // Without storage the choice lasts only until the next page load
  }
}

export function shouldAutoOpen(dismissed: boolean, viewportWidth: number): boolean {
  // TODO(human): decide whether the chat may open by itself
  void [dismissed, viewportWidth]; // remove this line when you write the logic
  return false;
}
