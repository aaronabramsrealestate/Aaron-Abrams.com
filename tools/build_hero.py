#!/usr/bin/env python3
"""Put the drone footage into the hero at the top of every page.

    python3 tools/build_hero.py

Each page gets one looping clip from images/hero, chosen in CLIPS below. The clip's still
frame is written into the HTML as a normal image, so it shows right away, and js/hero.js
swaps in the video once the page has loaded. Phones get the tall version of a clip when
there is one. Safe to run again after changing a page's clip: it rewrites the hero media
in place.

Clips in images/hero (name.mp4 and name.webp, plus name-tall.mp4 and name-tall.webp for phones):
  coast          coastline, lagoon and beachfront homes at golden hour
  lagoon         lagoon, train bridge and ocean
  surf           surf line along beachfront homes
  lagoon-homes   homes along the lagoon
  seawall        homes along the seawall, flying out over the waves
  overhead       looking straight down on beachfront homes and surf
  village        town center from above
  neighborhood   neighborhood streets from above

The tall versions of overhead, village and neighborhood are cropped from the middle of the wide
clip (the drone shoot had no vertical take of those).
"""
import glob
import os
import re

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
HERO = os.path.join(ROOT, 'images', 'hero')

COAST_ROTATION = ['coast', 'surf', 'seawall', 'lagoon', 'overhead', 'lagoon-homes']
TOWN_ROTATION = ['village', 'neighborhood']

CLIPS = {
    'index': 'coast', 'about': 'lagoon', 'contact': 'lagoon', 'thank-you': 'lagoon', '404': 'lagoon',
    'sell': 'seawall', 'home-value': 'lagoon-homes', 'services': 'surf', 'buy': 'lagoon-homes',
    'investment': 'neighborhood', 'properties': 'overhead', 'sales': 'overhead', 'reviews': 'coast',
    'faq': 'village', 'resources': 'village', 'neighborhoods': 'village',
    'del-mar': 'coast', 'solana-beach': 'lagoon', 'carlsbad': 'lagoon-homes', 'oceanside': 'seawall',
}
COASTAL = ['carlsbad', 'encinitas', 'oceanside', 'la-jolla', 'pacific-beach', 'mission-beach',
           'ocean-beach', 'point-loma', 'coronado', 'carmel-valley']
for i, p in enumerate(COASTAL):
    CLIPS.setdefault(p, COAST_ROTATION[i % len(COAST_ROTATION)])

# The homepage plays every clip in turn, starting with its own, instead of looping one
HOME_PLAYLIST = ['coast', 'lagoon', 'surf', 'lagoon-homes', 'overhead', 'seawall', 'village', 'neighborhood']
# Phones held upright play a shorter set, so a visitor staying on the page downloads less
HOME_PLAYLIST_TALL = ['coast', 'lagoon', 'surf', 'seawall']

START = '<div class="scene-sky">'
OLD_END = '<canvas class="fx-canvas" data-particles="spray" aria-hidden="true"></canvas>'
NEW_RE = re.compile(r'<div class="scene-media layer".*?<div class="scene-shade"></div>', re.S)
OLD_SCRIPTS = re.compile(r'<script src="js/scenes\.js[^"]*" defer></script>\n<script src="js/life\.js[^"]*" defer></script>')
NEW_SCRIPT = '<script src="js/hero.js?v=4" defer></script>'


def media(clip, root='', playlist=None):
    tall = os.path.exists(os.path.join(HERO, clip + '-tall.mp4'))
    src = root + 'images/hero/' + clip
    pic = '<picture>'
    if tall:
        pic += '<source media="(max-aspect-ratio: 3/4)" srcset="%s-tall.webp">' % src
    # The still is the largest thing on screen when the page opens, so it loads first
    pic += '<img src="%s.webp" alt="" width="1280" height="720" fetchpriority="high"></picture>' % src
    extra = (' data-src-tall="%s-tall.mp4"' % src) if tall else ''
    if playlist:
        # js/hero.js builds each clip's address as data-base + name + .mp4 (or -tall.mp4)
        extra += ' data-base="%simages/hero/" data-playlist="%s" data-playlist-tall="%s"' % (
            root, ','.join(playlist), ','.join(HOME_PLAYLIST_TALL))
    vid = '<video class="scene-video" muted playsinline %spreload="none" aria-hidden="true" data-src="%s.mp4"%s></video>' % (
        '' if playlist else 'loop ', src, extra)
    return ('<div class="scene-media layer" data-depth="0.04" data-clip="%s"><div class="layer-inner">%s%s</div></div>'
            '<div class="scene-shade"></div>') % (clip, pic, vid)


def main():
    town = 0
    for path in sorted(glob.glob(os.path.join(ROOT, '*.html'))):
        name = os.path.basename(path)[:-5]
        s = open(path, encoding='utf-8').read()
        if '<section class="scene' not in s:
            continue
        # The 404 page can be served at any address, so its paths start from the site root
        root = '/' if name == '404' else ''
        clip = CLIPS.get(name)
        if not clip:
            # Inland and city pages alternate between the two town clips
            clip = TOWN_ROTATION[town % len(TOWN_ROTATION)]
            town += 1
        if START in s:
            a = s.index(START)
            b = s.index(OLD_END, a) + len(OLD_END)
            s = s[:a] + media(clip, root, HOME_PLAYLIST if name == 'index' else None) + s[b:]
        else:
            s, n = NEW_RE.subn(lambda m: media(clip, root, HOME_PLAYLIST if name == 'index' else None), s, count=1)
            if not n:
                raise SystemExit('No hero found in ' + name)
        s = re.sub(r'(<section class="scene[^"]*")\s+data-scene-pick="[^"]*"', r'\1', s)
        s = OLD_SCRIPTS.sub(NEW_SCRIPT, s)
        open(path, 'w', encoding='utf-8').write(s)
        print('%-24s %s' % (name, clip))


if __name__ == '__main__':
    main()
