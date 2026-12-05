/* Phone presentation flag only. Browser pinch/zoom and font scaling are left untouched. */
(() => {
  const link = document.querySelector('link[data-magic-mobile]');
  if (!link) return;
  const uaPhone = /iPhone|iPod|Android.*Mobile/i.test(navigator.userAgent);
  const smallTouchScreen = navigator.maxTouchPoints > 0 && Math.min(screen.width, screen.height) <= 700;
  if (!uaPhone && !smallTouchScreen) return;
  document.documentElement.dataset.magicPhone = 'true';
  link.media = 'all';
})();
