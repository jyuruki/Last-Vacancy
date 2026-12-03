// Browser installation is optional. iOS uses Safari's Share menu; browsers
// that provide beforeinstallprompt can offer their native prompt from a tap.
// A service worker is deliberately not registered: launch uses the current
// online build and never caches a hosting sign-in page or an old game shell.
const protectedPages = new WeakSet();

function protectGameSelection(page) {
  if (protectedPages.has(page)) return;
  protectedPages.add(page);
  // Loading, status and startup elements are siblings of the game root. Listen
  // on their shared document so newly created UI gets the same protection.
  const allowsSelection = node => {
    const element = node?.nodeType === 3 ? node.parentElement : node;
    return element?.isContentEditable || !!element?.closest?.(
      'textarea, input:not([type]), input:is([type="text"],[type="search"],[type="email"],[type="tel"],[type="url"],[type="password"],[type="number"]), [data-allow-selection]'
    );
  };

  for (const name of ['selectstart', 'contextmenu', 'dragstart']) {
    page.addEventListener(name, event => {
      const path = event.composedPath?.() || [event.target];
      if (!path.some(allowsSelection)) event.preventDefault();
    }, true);
  }

  // WebKit can create a text range without first delivering a cancellable
  // selectstart. Clear only a game selection, leaving editable selections alone.
  page.addEventListener('selectionchange', () => {
    const selection = page.getSelection?.();
    if (!selection || selection.isCollapsed || !selection.rangeCount) return;
    if (allowsSelection(page.activeElement) || allowsSelection(selection.anchorNode) || allowsSelection(selection.focusNode)) return;
    selection.removeAllRanges();
  });
}

export function createAppShell(root) {
  let installPrompt = null;
  const standalone = () => window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
  protectGameSelection(root.ownerDocument || root);

  window.addEventListener('beforeinstallprompt', event => {
    event.preventDefault();
    installPrompt = event;
    root.dispatchEvent(new Event('installavailabilitychange'));
  });
  window.addEventListener('appinstalled', () => {
    installPrompt = null;
    root.dispatchEvent(new Event('installavailabilitychange'));
  });

  return {
    standalone,
    canPrompt: () => !standalone() && installPrompt !== null,
    async prompt() {
      const event = installPrompt;
      if (!event || standalone()) return 'unavailable';
      installPrompt = null; // Each browser-provided prompt is single-use.
      root.dispatchEvent(new Event('installavailabilitychange'));
      await event.prompt();
      return (await event.userChoice)?.outcome || 'dismissed';
    },
  };
}
