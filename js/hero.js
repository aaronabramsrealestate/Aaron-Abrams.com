/* Drone footage in the hero.
 *
 * The page already shows the clip's still frame (written in by tools/build_hero.py). Once the
 * page has loaded, this swaps in the looping video, using the tall version on phones held
 * upright when there is one. The video fades in over the still once it is actually playing,
 * pauses while the hero is off screen or the tab is hidden, and is never loaded for visitors
 * who prefer reduced motion, have data saver on, or are on a slow connection.
 * A pause button sits in the corner of the hero (motion that runs longer than five seconds
 * needs a way to stop it), and a visitor's choice to pause is remembered for later pages.
 */
(function () {
  'use strict';
  var v = document.querySelector('.scene-video');
  if (!v || !v.play) return;
  var mq = function (q) { return window.matchMedia && window.matchMedia(q).matches; };
  var c = navigator.connection || {};
  if (mq('(prefers-reduced-motion: reduce)') || c.saveData || /(^|-)(2g|3g)$/.test(c.effectiveType || '')) return;

  var KEY = 'hero-video-paused';
  var store = function (val) { try { if (val) localStorage.setItem(KEY, '1'); else localStorage.removeItem(KEY); } catch (e) {} };
  var held = false;
  try { held = localStorage.getItem(KEY) === '1'; } catch (e) {}

  var scene = v.closest('.scene'), inView = true, started = false, btn = null;
  function play() { if (started && inView && !held && !document.hidden) { load(); var p = v.play(); if (p && p.catch) p.catch(function () {}); } }
  function label() {
    if (!btn) return;
    btn.setAttribute('aria-pressed', held ? 'true' : 'false');
    btn.setAttribute('aria-label', held ? 'Play background video' : 'Pause background video');
    btn.classList.toggle('is-paused', held);
  }
  function addButton() {
    if (btn || !scene) return;
    btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'scene-pause';
    btn.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path class="i-pause" d="M7 5h3.5v14H7zM13.5 5H17v14h-3.5z"/><path class="i-play" d="M8 5.5v13l11-6.5z"/></svg>';
    btn.addEventListener('click', function () {
      held = !held; store(held);
      if (held) v.pause(); else play();
      label();
    });
    scene.appendChild(btn);
    label();
  }
  // The video file is only fetched once it is going to play, so a visitor who paused it
  // keeps seeing the still on later pages without downloading anything
  function load() {
    if (v.src) return;
    var tall = v.getAttribute('data-src-tall');
    v.src = tall && mq('(max-aspect-ratio: 3/4)') ? tall : v.getAttribute('data-src');
    v.addEventListener('playing', function () { v.classList.add('is-playing'); }, { once: true });
  }
  function start() {
    if (started) return;
    started = true;
    addButton();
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
