/* Drone footage in the hero.
 *
 * The page already shows the clip's still frame (written in by tools/build_hero.py). Once the
 * page has loaded, this swaps in the looping video, using the tall version on phones held
 * upright when there is one. The video fades in over the still once it is actually playing,
 * pauses while the hero is off screen or the tab is hidden, and is never loaded for visitors
 * who prefer reduced motion or have data saver on.
 */
(function () {
  'use strict';
  var v = document.querySelector('.scene-video');
  if (!v || !v.play) return;
  var mq = function (q) { return window.matchMedia && window.matchMedia(q).matches; };
  var c = navigator.connection || {};
  if (mq('(prefers-reduced-motion: reduce)') || c.saveData || /2g/.test(c.effectiveType || '')) return;

  var scene = v.closest('.scene'), inView = true, started = false;
  function play() { if (started && inView && !document.hidden) { var p = v.play(); if (p && p.catch) p.catch(function () {}); } }
  function start() {
    if (started) return;
    started = true;
    var tall = v.getAttribute('data-src-tall');
    v.src = tall && mq('(max-aspect-ratio: 3/4)') ? tall : v.getAttribute('data-src');
    v.addEventListener('playing', function () { v.classList.add('is-playing'); }, { once: true });
    play();
  }
  if ('IntersectionObserver' in window && scene) {
    new IntersectionObserver(function (es) {
      inView = es[0].isIntersecting;
      if (inView) play(); else if (started) v.pause();
    }).observe(scene);
  }
  document.addEventListener('visibilitychange', function () { if (document.hidden) v.pause(); else play(); });
  if (document.readyState === 'complete') setTimeout(start, 200);
  else window.addEventListener('load', function () { setTimeout(start, 200); });
})();
