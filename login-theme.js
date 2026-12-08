/* Anonymous-screen appearance only. Account preferences take over after authentication. */
(()=>{
 const key='magic:login-theme',body=document.body,button=document.getElementById('loginThemeToggle');if(!button)return;
 let mode;try{mode=localStorage.getItem(key);}catch{}
 if(!['dark','light'].includes(mode))mode=matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light';
 function apply(){if(!body.classList.contains('cloud-locked'))return;const dark=mode==='dark';body.dataset.loginTheme=mode;body.classList.toggle('dark-theme',dark);button.setAttribute('aria-label',dark?'Ativar modo claro':'Ativar modo noturno');button.title=dark?'Modo claro':'Modo noturno';button.setAttribute('aria-pressed',String(dark));button.innerHTML=dark?'<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"/></svg>':'<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M20.5 13.2A8.7 8.7 0 0 1 10.8 3.5a8.8 8.8 0 1 0 9.7 9.7Z"/></svg>';document.documentElement.style.setProperty('--scroll-thumb','#FFD35C');document.documentElement.style.setProperty('--scroll-track',dark?'#252116':'#FFF7DD');}
 button.onclick=()=>{mode=mode==='dark'?'light':'dark';try{localStorage.setItem(key,mode);}catch{}apply();};
 let locked=body.classList.contains('cloud-locked');apply();new MutationObserver(()=>{const next=body.classList.contains('cloud-locked');if(next!==locked){locked=next;if(locked)apply();}}).observe(body,{attributes:true,attributeFilter:['class']});
})();
