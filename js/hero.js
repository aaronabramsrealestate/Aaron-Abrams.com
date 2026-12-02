/* Drone footage in the hero.
 *
 * The page already shows the clip's still frame (written in by tools/build_hero.py). Once the
 * page has loaded, this swaps in the video, using the tall version on phones held upright.
 * The video fades in over the still once it is actually playing, pauses while the hero is off
 * screen or the tab is hidden, and is never loaded for visitors who prefer reduced motion,
 * have data saver on, or are on a slow connection.
 *
 * Most pages loop one clip. The homepage lists several (data-playlist, and a shorter
 * data-playlist-tall for phones held upright) and plays each once,
 * crossfading into the next and starting over after the last. The next clip downloads while
 * the current one plays, so only one clip at a time is ever being fetched.
 *
 * A pause button sits in the corner of the hero (motion that runs longer than five seconds
 * needs a way to stop it), and a visitor's choice to pause is remembered for later pages.
 */
(function () {
  'use strict';
  var first = document.querySelector('.scene-video');
  if (!first || !first.play) return;
  var mq = function (q) { return window.matchMedia && window.matchMedia(q).matches; };
  var c = navigator.connection || {};
  if (mq('(prefers-reduced-motion: reduce)') || c.saveData || /(^|-)(2g|3g)$/.test(c.effectiveType || '')) return;

  var KEY = 'hero-video-paused';
  var store = function (val) { try { if (val) localStorage.setItem(KEY, '1'); else localStorage.removeItem(KEY); } catch (e) {} };
  var held = false;
  try { held = localStorage.getItem(KEY) === '1'; } catch (e) {}

  var scene = first.closest('.scene'), inView = true, started = false, btn = null;
  var tallScreen = mq('(max-aspect-ratio: 3/4)');
  var FADE = 900; // ms, matches the opacity transition on .scene-video

  // Clip list: the homepage's playlist, or just this page's own clip
  var base = first.getAttribute('data-base') || '';
  var list = (tallScreen && first.getAttribute('data-playlist-tall')) || first.getAttribute('data-playlist') || '';
  var names = list.split(',').filter(Boolean);
  function srcFor(i) {
    if (!names.length) {
      var tall = first.getAttribute('data-src-tall');
      return tall && tallScreen ? tall : first.getAttribute('data-src');
    }
    return base + names[i] + (tallScreen ? '-tall.mp4' : '.mp4');
  }
  var cycling = names.length > 1;

  // Two stacked video elements take turns: one plays while the other loads the next clip
  var vids = [first], cur = 0, idx = 0, switching = false;
  if (cycling) {
    var second = first.cloneNode(false);
    second.removeAttribute('src');
    first.parentNode.appendChild(second);
    vids.push(second);
  }
  var active = function () { return vids[cur]; };
  var standby = function () { return vids[1 - cur]; };

  function setSrc(v, s) { if (v.getAttribute('src') !== s) { v.src = s; } }
  function run(v) { var p = v.play(); if (p && p.catch) p.catch(function () {}); }
  function play() {
    if (!started || !inView || held || document.hidden) return;
    var v = active();
    setSrc(v, srcFor(idx));
    run(v);
    if (switching) run(standby());
  }
  function pauseAll() { vids.forEach(function (v) { v.pause(); }); }

  function prepareNext() {
    if (!cycling) return;
    var n = standby(), s = srcFor((idx + 1) % names.length);
    if (n.getAttribute('src') !== s) { n.preload = 'auto'; n.src = s; n.load(); }
  }
  function advance() {
    if (switching) return;
    switching = true;
    var from = active(), to = standby();
    idx = (idx + 1) % names.length;
    setSrc(to, srcFor(idx));
    try { to.currentTime = 0; } catch (e) {}
    to.classList.add('is-front');
    from.classList.remove('is-front');
    run(to);
    var shown = false;
    function show() { if (shown) return; shown = true; to.classList.add('is-playing'); }
    if (to.readyState >= 3) show(); else to.addEventListener('playing', show, { once: true });
    setTimeout(function () {
      from.pause();
      from.classList.remove('is-playing');
      cur = 1 - cur;
      switching = false;
      prepareNext();
      // A short clip on a slow phone can finish before the fade above does; move on if so
      var now = active();
      if (now.ended || (now.duration && now.duration - now.currentTime < FADE / 1000)) advance();
    }, FADE + 100);
  }

  vids.forEach(function (v) {
    v.addEventListener('playing', function () {
      if (v === active() || switching) v.classList.add('is-playing');
      if (v === active() && !switching) prepareNext();
    });
    if (cycling) {
      // Start the crossfade just before the clip ends, and fall back to the end event
      v.addEventListener('timeupdate', function () {
        if (v === active() && !switching && v.duration && v.duration - v.currentTime < FADE / 1000) advance();
      });
      v.addEventListener('ended', function () { if (v === active() && !switching) advance(); });
    }
  });
  first.classList.add('is-front');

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
      if (held) pauseAll(); else play();
      label();
    });
    scene.appendChild(btn);
    label();
  }
  // The video is only fetched once it is going to play, so a visitor who paused it keeps
  // seeing the still on later pages without downloading anything
  function start() {
    if (started) return;
    started = true;
    addButton();
    play();
  }
  if ('IntersectionObserver' in window && scene) {
    new IntersectionObserver(function (es) {
      inView = es[0].isIntersecting;
      if (inView) play(); else if (started) pauseAll();
    }).observe(scene);
  }
  document.addEventListener('visibilitychange', function () { if (document.hidden) pauseAll(); else play(); });
  if (document.readyState === 'complete') setTimeout(start, 200);
  else window.addEventListener('load', function () { setTimeout(start, 200); });
})();
