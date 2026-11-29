// The floating chat shows itself once, so that the student learns it exists.

const SEEN_KEY = 'chat-widget-seen';
const MIN_AUTO_OPEN_WIDTH = 768; // narrower screens: the window would cover the page

export function wasSeen(): boolean {
  try {
    return localStorage.getItem(SEEN_KEY) === '1';
  } catch {
    return false; // storage blocked by the browser
  }
}

export function rememberSeen(): void {
  try {
    localStorage.setItem(SEEN_KEY, '1');
  } catch {
    // Without storage the chat may show itself again after a reload
  }
}

export function shouldAutoOpen(pathname: string, seen: boolean, viewportWidth: number): boolean {
  return pathname === '/' && !seen && viewportWidth >= MIN_AUTO_OPEN_WIDTH;
}
