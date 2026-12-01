// Browser installation is optional. iOS uses Safari's Share menu; browsers
// that provide beforeinstallprompt can offer their native prompt from a tap.
// A service worker is deliberately not registered: launch uses the current
// online build and never caches a hosting sign-in page or an old game shell.
export function createAppShell(root) {
  let installPrompt = null;
  const standalone = () => window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
  const editable = target => target?.isContentEditable || target?.closest?.('input, textarea, select, [data-allow-selection]');

  // CSS handles the iOS callout. These guards also cover DOM overlays/buttons
  // inserted during a run, while keeping seed entry and backup controls native.
  for (const name of ['selectstart', 'contextmenu', 'dragstart']) {
    root.addEventListener(name, event => {
      if (!editable(event.target)) event.preventDefault();
    });
  }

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
