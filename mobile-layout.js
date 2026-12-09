/* Phones use the desktop canvas, fitted by the browser. Pinch zoom stays enabled. */
(()=>{
 const phone=/iPhone|iPod|Android.*Mobile/i.test(navigator.userAgent)||(navigator.maxTouchPoints>0&&Math.min(screen.width,screen.height)<=700);
 if(!phone)return;
 document.documentElement.dataset.magicDesktopPhone='true';
 const viewport=document.querySelector('meta[name="viewport"]');
 if(viewport)viewport.content='width=1440';
 // Do not force mobile reflow styles: the same desktop breakpoints apply.
 delete document.documentElement.dataset.magicPhone;
})();
