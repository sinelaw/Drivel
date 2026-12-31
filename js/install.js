/* Offers phones to put the game on the home screen, at most once in 30 days and never while driving.
   Android: Chrome's own install window, with no question of ours before it. Chrome lets a page open it only in answer to a tap, so the first tap in the menu does. index.html keeps Chrome's offer, which can come before this file.
   iPhone and iPad: Safari has no such window, so a small card says where to tap. node test/install.js */
(function () {
  const { $ } = Menu, DAYS = 30, ua = navigator.userAgent;
  const inApp = navigator.standalone === true || matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches;
  let asked = false; const due = () => !asked && Date.now() - loadKept('install', 0) > DAYS * 864e5, done = () => { asked = true; saveKept('install', Date.now()); };

  /* A tap on a button that starts the drive waits for the answer, so that the car does not set off behind the window */
  document.addEventListener('click', e => {
    const offer = window.installOffer, at = e.target; if (!offer || !e.isTrusted || !document.body.classList.contains('menu') || !(at instanceof Element) || at.closest('#update') || !due()) return;
    const go = at.closest('#go button'); if (go) { e.preventDefault(); e.stopPropagation(); }
    window.installOffer = null; asked = true; const on = () => { if (go instanceof HTMLElement) go.click(); };
    offer.prompt().then(done).catch(() => { }).then(on);
  }, true);

  /* Browsers inside other apps have neither Version nor CriOS in their name, and cannot add to the home screen */
  const apple = (/iPhone|iPad|iPod/.test(ua) || /Macintosh/.test(ua) && navigator.maxTouchPoints > 1) && /Version\/|CriOS\//.test(ua);
  if (apple && !inApp && window.top === window && due()) {
    const card = $('install'), shut = () => { if (!card.hidden) { card.hidden = true; done(); } };
    card.hidden = false; $('ino').onclick = shut; $('go').addEventListener('click', shut);
  }
})();
