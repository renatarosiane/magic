/* Presentation only: identify a physical phone even when it requests a desktop viewport.
 * No session, storage, financial state or application events are read or modified. */
(() => {
  const link = document.querySelector('link[data-magic-mobile]');
  if (!link) return;
  const touch = navigator.maxTouchPoints > 0;
  const uaPhone = /iPhone|iPod|Android.*Mobile/i.test(navigator.userAgent);
  const smallTouchScreen = touch && Math.min(screen.width, screen.height) <= 700;
  if (!uaPhone && !smallTouchScreen) return;
  const root = document.documentElement;
  root.dataset.magicPhone = 'true';
  link.media = 'all';
  let physicalWidth = screen.width;
  const sync = () => {
    const effectiveWidth = root.clientWidth || innerWidth;
    const scale = physicalWidth > 0 && effectiveWidth > physicalWidth * 1.35
      ? Math.min(effectiveWidth / physicalWidth, 3) : 1;
    root.style.setProperty('--magic-phone-unit', (16 * scale) + 'px');
  };
  sync();
  addEventListener('resize', sync, { passive: true });
  addEventListener('orientationchange', () => setTimeout(() => {
    physicalWidth = screen.width;
    sync();
  }, 150), { passive: true });
})();
