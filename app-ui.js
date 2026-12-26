if('serviceWorker' in navigator&&location.protocol==='https:')navigator.serviceWorker.register('sw.js');


(()=>{const splash=document.getElementById('intro-splash');if(!splash)return;
  const delay=window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches?900:3000;
  window.setTimeout(()=>{splash.classList.add('is-leaving');document.body.classList.remove('splash-active');
    window.setTimeout(()=>{splash.remove();document.dispatchEvent(new Event('samt-splash-done'));},950);
  },delay);
})();
