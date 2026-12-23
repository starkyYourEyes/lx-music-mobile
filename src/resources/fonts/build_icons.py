"""Builds icomoon.ttf and selection.json from the SVG shapes below.

    uv run --with fonttools --with skia-pathops src/resources/fonts/build_icons.py

One set, one rule: 24 x 24 grid, 1.75 stroke, round caps and joins. Same shapes as the
desktop app (src/renderer/assets/svgs/ui-*.svg). Elements are applied in order:
plain ones are stroked, class="f" is filled, class="x" is cut out of what is there so far.
Keep a code once it is published: Android may cache the old font during an upgrade.
"""
import json
import re
import shutil
import xml.etree.ElementTree as ET
from pathlib import Path

from fontTools.fontBuilder import FontBuilder
from fontTools.misc.transform import Transform
from fontTools.pens.cu2quPen import Cu2QuPen
from fontTools.pens.transformPen import TransformPen
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.svgLib.path import parse_path
from fontTools.svgLib.path.shapes import PathBuilder
from pathops import LineCap, LineJoin, Path as SkPath, PathOp, op

HEART = 'M12 19.4 5 12.4a4.5 4.5 0 0 1 6.4-6.4l.6.6.6-.6a4.5 4.5 0 0 1 6.4 6.4Z'
HEART_FILL = '<path class="f" d="M12 20.2 4.4 12.8a5.2 5.2 0 0 1 7.4-7.4l.2.2.2-.2a5.2 5.2 0 0 1 7.4 7.4Z"/>'
PLAY = 'M8 5.7v12.6a.9.9 0 0 0 1.4.8l9.9-6.3a.95.95 0 0 0 0-1.6L9.4 4.9A.9.9 0 0 0 8 5.7Z'
REPEAT = '<path d="M5.2 11v-1a3 3 0 0 1 3-3h9.6M15.2 4.3 18 7l-2.8 2.7M18.8 13v1a3 3 0 0 1-3 3H6.2M8.8 14.3 6 17l2.8 2.7"/>'
SPEAKER = '<path d="M4.4 9.7v4.6h3l4.1 3.6V6.1L7.4 9.7Z"/>'
FOLDER = '<path d="M3.5 7.4a2 2 0 0 1 2-2h3.4l2 2.2h7.6a2 2 0 0 1 2 2v7.2a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2Z"/>'
DISC = '<circle cx="12" cy="12" r="8.2"/>'
BACK = '<path d="M14.5 5.5 8 12l6.5 6.5"/>'
FORWARD = '<path d="M9.5 6.5 15 12l-5.5 5.5"/>'
CLOCK = DISC + '<path d="M12 7.6V12l3 1.9"/>'
TRASH = '<path d="M5 7h14M9.4 7V5h5.2v2M6.9 7l.8 12h8.6l.8-12"/>'
SPEED = '<path d="M6.2 18.2a8.2 8.2 0 1 1 11.6 0"/><path d="m12 12.4 3.6-3.9"/><circle class="f" cx="12" cy="12.4" r="1.5"/>'
LYRIC = '<rect x="3.8" y="5.2" width="16.4" height="13.6" rx="2.4"/><path d="M7.6 10.2h8.8M9.2 14h5.6"/>'
SLASH = '<path class="x" stroke-width="4.6" d="m4 3.8 16 16.4"/><path d="m4 3.8 16 16.4"/>'
HOUSE = 'M4.8 10.7 12 4.6l7.2 6.1v6.7a1.8 1.8 0 0 1-1.8 1.8H6.6a1.8 1.8 0 0 1-1.8-1.8Z'
CHECK_BOX = '<rect x="4.6" y="4.6" width="14.8" height="14.8" rx="4"/>'
CHECK_FILL = '<rect class="f" x="3.7" y="3.7" width="16.6" height="16.6" rx="4.8"/>'
DOWNLOAD = '<path d="M12 4.6v10M7.8 10.6l4.2 4.2 4.2-4.2M5 19.2h14"/>'
POWER = '<path d="M12 4.2v7.4M7.7 7a7.2 7.2 0 1 0 8.6 0"/>'
# A stack of sleeves, the front one with its record label.
SLEEVES = '<path d="M7 4.7h10"/><rect x="4.5" y="8.1" width="15" height="11.4" rx="2.3"/>'

# name: (code, shapes). Names up to 0xe934 are the ones the app has always used.
ICONS = {
  'music_time': (0xe900, CLOCK),
  'list-loop': (0xe901, REPEAT),
  'list-random': (0xe902, '<path d="M4.4 7h1.9c1.6 0 3 .8 3.9 2.1l3.6 5.8c.9 1.3 2.3 2.1 3.9 2.1h2M4.4 17h1.9c1.6 0 3-.8 3.9-2.1M13.8 9.1C14.7 7.8 16.1 7 17.7 7h2M17.4 4.7 19.8 7l-2.4 2.3M17.4 14.7l2.4 2.3-2.4 2.3"/>'),
  'list-order': (0xe903, '<path d="M4.5 7h15M4.5 12h9M4.5 17h9M17.5 11v7M14.9 15.6l2.6 2.6 2.6-2.6"/>'),
  'single-loop': (0xe904, REPEAT + '<path d="m11 10.9 1.3-.9v4" stroke-width="1.5"/>'),
  'play': (0xe905, f'<path class="f" d="{PLAY}"/>'),
  'nextMusic': (0xe906, '<path class="f" d="M5.6 6.5v11a.8.8 0 0 0 1.2.7l8.3-5.5a.8.8 0 0 0 0-1.4L6.8 5.8a.8.8 0 0 0-1.2.7Z"/><path d="M18 6.2v11.6" stroke-width="2.1"/>'),
  'setting': (0xe907, '<path d="M12 3.3 19.5 7.6v8.8L12 20.7l-7.5-4.3V7.6Z"/><circle cx="12" cy="12" r="2.9"/>'),
  'download-2': (0xe908, DOWNLOAD),
  'love': (0xe909, f'<path d="{HEART}"/>'),
  'leaderboard': (0xe90a, '<path d="M8 4.9h8v5.2a4 4 0 0 1-8 0ZM8 6.6H5v1.2a3 3 0 0 0 3 3M16 6.6h3v1.2a3 3 0 0 1-3 3M12 14.1v3.2M8.7 19.1h6.6"/>'),
  'album': (0xe90b, DISC + '<circle cx="12" cy="12" r="2.4"/>'),
  'search-2': (0xe90c, '<circle cx="11" cy="11" r="6.5"/><path d="m16 16 4 4"/>'),
  'pause': (0xe90d, '<rect class="f" x="6.6" y="5.2" width="3.9" height="13.6" rx="1.2"/><rect class="f" x="13.5" y="5.2" width="3.9" height="13.6" rx="1.2"/>'),
  'close': (0xe90e, '<path d="m6.4 6.4 11.2 11.2M17.6 6.4 6.4 17.6"/>'),
  'chevron-left-2': (0xe90f, BACK),
  'chevron-left': (0xe910, BACK),
  'available_updates': (0xe911, '<path d="M19 9A7.5 7.5 0 0 0 5.4 9.4M5 15a7.5 7.5 0 0 0 13.6-.4"/><path d="M19.3 4.8V9h-4.2M4.7 19.2V15h4.2"/>'),
  'add_folder': (0xe912, '<path d="M4.5 6.8h15M4.5 12h8.4M4.5 17.2h6.2M17 12.6v7.2M13.4 16.2h7.2"/>'),
  'dots-vertical': (0xe913, '<circle class="f" cx="12" cy="6" r="1.6"/><circle class="f" cx="12" cy="12" r="1.6"/><circle class="f" cx="12" cy="18" r="1.6"/>'),
  'prevMusic': (0xe914, '<path class="f" d="M18.4 6.5v11a.8.8 0 0 1-1.2.7l-8.3-5.5a.8.8 0 0 1 0-1.4l8.3-5.5a.8.8 0 0 1 1.2.7Z"/><path d="M6 6.2v11.6" stroke-width="2.1"/>'),
  'add-music': (0xe916, DISC + '<path d="M12 8.3v7.4M8.3 12h7.4"/>'),
  'eraser': (0xe917, TRASH),
  'comment': (0xe918, '<path d="M4.5 7.2a2 2 0 0 1 2-2h11a2 2 0 0 1 2 2v7.6a2 2 0 0 1-2 2h-5.3L8 20v-3.2H6.5a2 2 0 0 1-2-2Z"/>'),
  'single': (0xe919, '<path d="M4.5 12h12.2M12.4 7.6l4.4 4.4-4.4 4.4M19.6 6.4v11.2"/>'),
  'playback-rate': (0xe91a, SPEED),
  'thumbs-up': (0xe91b, '<path d="M7.5 10.5v9H5a1 1 0 0 1-1-1v-7a1 1 0 0 1 1-1zM7.5 10.5l3.6-6.1a1.9 1.9 0 0 1 3.4 1.4l-.8 3.7h4.4a2 2 0 0 1 2 2.4l-1.2 6a2 2 0 0 1-2 1.6H7.5"/>'),
  'back-2': (0xe91c, BACK),
  'chevron-right-2': (0xe91d, FORWARD),
  'exit': (0xe91e, POWER),
  'exit2': (0xe91f, POWER),
  'menu': (0xe920, '<path d="M4.5 7h15M4.5 12h15M4.5 17h15"/>'),
  'play-outline': (0xe921, DISC + '<path class="f" d="M10.1 9v6a.5.5 0 0 0 .8.4l4.5-3a.5.5 0 0 0 0-.8l-4.5-3a.5.5 0 0 0-.8.4Z"/>'),
  'volume-mute': (0xe922, SPEAKER + '<path d="m15.6 9.9 4.2 4.2M19.8 9.9l-4.2 4.2"/>'),
  'volume-off': (0xe923, SPEAKER),
  'volume-low': (0xe924, SPEAKER + '<path d="M15 9.3a4 4 0 0 1 0 5.4"/>'),
  'volume-medium': (0xe925, SPEAKER + '<path d="M15 9.3a4 4 0 0 1 0 5.4"/>'),
  'volume-higt': (0xe926, SPEAKER + '<path d="M15 9.3a4 4 0 0 1 0 5.4M17.6 6.9a7.3 7.3 0 0 1 0 10.2"/>'),
  'slider': (0xe927, '<path d="M4.5 8h8.3M17.2 8h2.3M4.5 16h2.3M11.2 16h8.3"/><circle cx="15" cy="8" r="2.2"/><circle cx="9" cy="16" r="2.2"/>'),
  'remove': (0xe928, TRASH),
  'chevron-right': (0xe929, FORWARD),
  'home': (0xe92a, f'<path d="{HOUSE}"/><path d="M9.7 19v-3.6a2.3 2.3 0 0 1 4.6 0V19"/>'),
  'checkbox-blank-outline': (0xe92b, CHECK_BOX),
  'checkbox-marked': (0xe92c, CHECK_FILL + '<path class="x" stroke-width="2" d="m7.6 12.4 3.1 3.1 5.7-6.4"/>'),
  'minus-box': (0xe92d, CHECK_FILL + '<path class="x" stroke-width="2" d="M7.8 12h8.4"/>'),
  'help': (0xe92e, DISC + '<path d="M9.7 9.7a2.4 2.4 0 1 1 3.4 2.2c-.7.3-1.1.8-1.1 1.5"/><circle class="f" cx="12" cy="16.2" r="1.05"/>'),
  'full_stop': (0xe92f, '<circle class="f" cx="12" cy="12" r="9"/>'),
  'sd-card': (0xe930, '<path d="M9.2 4h7a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H7.8a2 2 0 0 1-2-2V7.4ZM10 7.4v2.2M12.7 7.4v2.2M15.4 7.4v2.2"/>'),
  'lyric-off': (0xe931, LYRIC + SLASH),
  'lyric-on': (0xe932, LYRIC),
  'share': (0xe933, '<path d="m9 10.8 6-3.5M9 13.2l6 3.5"/><circle cx="17.2" cy="6" r="2.4"/><circle cx="6.8" cy="12" r="2.4"/><circle cx="17.2" cy="18" r="2.4"/>'),
  'love-fill': (0xe934, HEART_FILL),
  # 3.3.0
  'home-fill': (0xe940, f'<path class="f" d="{HOUSE}"/><path d="{HOUSE}"/><path class="x" stroke-width="2.6" d="M12 19.9v-3.6"/>'),
  'search-bold': (0xe941, '<circle cx="11" cy="11" r="6.5" stroke-width="2.8"/><path stroke-width="2.8" d="m16 16 4 4"/>'),
  'library': (0xe942, SLEEVES + '<circle cx="12" cy="13.8" r="2.1"/>'),
  'library-fill': (0xe943, SLEEVES + '<rect class="f" x="4.5" y="8.1" width="15" height="11.4" rx="2.3"/><circle class="x f" cx="12" cy="13.8" r="2.5"/>'),
  'chevron-down': (0xe944, '<path d="M6 9.3 12 15.2l6-5.9"/>'),
  'chevron-up': (0xe945, '<path d="M6 14.8 12 8.9l6 5.9"/>'),
  'queue': (0xe946, '<path d="M4.5 6.8h15M4.5 12h8.6M4.5 17.2h8.6"/><path class="f" d="M16 12.9v5.4a.5.5 0 0 0 .8.4l4.1-2.7a.5.5 0 0 0 0-.8l-4.1-2.7a.5.5 0 0 0-.8.4Z"/>'),
  'play-next': (0xe947, '<path d="M4.5 6.8h15M4.5 12h6.6M4.5 17.2h6.6M17 10.6v7.4M13.8 15l3.2 3.2 3.2-3.2"/>'),
  'locate': (0xe948, '<circle cx="12" cy="12" r="6"/><circle class="f" cx="12" cy="12" r="1.8"/><path d="M12 3.4V6M12 18v2.6M3.4 12H6M18 12h2.6"/>'),
  'cloud': (0xe949, '<path d="M7.4 18.5h9.4a4 4 0 0 0 .5-7.97A5.75 5.75 0 0 0 6.3 9.7a4.45 4.45 0 0 0 1.1 8.8Z"/>'),
  'user': (0xe94a, '<circle cx="12" cy="8.6" r="3.7"/><path d="M4.9 19.3c.7-3.6 3.5-5.5 7.1-5.5s6.4 1.9 7.1 5.5"/>'),
  'sort': (0xe94b, '<path d="M7.5 5v13.5M4.8 15.8l2.7 2.7 2.7-2.7M13 7h6.5M13 12h5M13 17h3.5"/>'),
  'pencil': (0xe94c, '<path d="m5 19 .8-3.7L15.9 5.2a1.9 1.9 0 0 1 2.7 0l.2.2a1.9 1.9 0 0 1 0 2.7L8.7 18.2Z"/>'),
  'check': (0xe94d, '<path d="m5.5 12.5 4.3 4.3 8.7-9.6"/>'),
  'plus': (0xe94e, '<path d="M12 5v14M5 12h14"/>'),
  'headphones': (0xe94f, '<path d="M4.6 15v-2.6a7.4 7.4 0 0 1 14.8 0V15"/><rect x="4.6" y="13.6" width="3.6" height="5.6" rx="1.4"/><rect x="15.8" y="13.6" width="3.6" height="5.6" rx="1.4"/>'),
  'music-folder': (0xe950, FOLDER + '<circle cx="10.6" cy="15" r="1.4"/><path d="M12 15v-3.9l2.6-.7"/>'),
  'moon': (0xe951, '<path d="M19.6 14.4A8.2 8.2 0 0 1 9.6 4.4a8.2 8.2 0 1 0 10 10Z"/>'),
  'palette': (0xe952, '<path d="M12 3.9a8.1 8.1 0 1 0 0 16.2c1.3 0 1.9-1 1.5-2.1-.5-1.3.3-2.5 1.7-2.5h1.6a3.3 3.3 0 0 0 3.3-3.3C20.1 7.5 16.5 3.9 12 3.9Z"/><circle class="f" cx="8" cy="11.6" r="1.15"/><circle class="f" cx="11" cy="7.9" r="1.15"/><circle class="f" cx="15.4" cy="8.9" r="1.15"/>'),
  'import': (0xe953, '<path d="M12 4.6v9.6M8.2 10.6l3.8 3.8 3.8-3.8M5 14.5v2.7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-2.7"/>'),
  'export': (0xe954, '<path d="M12 14.4V4.8M8.2 8.4 12 4.6l3.8 3.8M5 14.5v2.7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-2.7"/>'),
  'info': (0xe955, DISC + '<path d="M12 11.2v5"/><circle class="f" cx="12" cy="8.1" r="1.1"/>'),
  'grid': (0xe956, '<rect x="4.9" y="4.9" width="5.7" height="5.7" rx="1.5"/><rect x="13.4" y="4.9" width="5.7" height="5.7" rx="1.5"/><rect x="4.9" y="13.4" width="5.7" height="5.7" rx="1.5"/><rect x="13.4" y="13.4" width="5.7" height="5.7" rx="1.5"/>'),
  'list': (0xe957, '<path d="M9.2 6.8h10.3M9.2 12h10.3M9.2 17.2h10.3"/><circle class="f" cx="5.3" cy="6.8" r="1.2"/><circle class="f" cx="5.3" cy="12" r="1.2"/><circle class="f" cx="5.3" cy="17.2" r="1.2"/>'),
  'mic': (0xe958, '<rect x="9.1" y="3.9" width="5.8" height="10.2" rx="2.9"/><path d="M5.9 11.4a6.1 6.1 0 0 0 12.2 0M12 17.5v2.7"/>'),
  'ban': (0xe959, '<circle cx="12" cy="12" r="7.8"/><path d="m6.6 6.6 10.8 10.8"/>'),
  'copy': (0xe95a, '<rect x="8.5" y="8.5" width="10.5" height="10.5" rx="2"/><path d="M15.5 8.5V7a2 2 0 0 0-2-2H7a2 2 0 0 0-2 2v6.5a2 2 0 0 0 2 2h1.5"/>'),
  'link': (0xe95b, '<path d="M10.2 13.8a4 4 0 0 0 5.7 0l2.9-2.9a4 4 0 0 0-5.7-5.7l-1.3 1.3M13.8 10.2a4 4 0 0 0-5.7 0l-2.9 2.9a4 4 0 0 0 5.7 5.7l1.3-1.3"/>'),
  'move': (0xe95c, '<path d="M3.5 17V7.4a2 2 0 0 1 2-2h3.4l2 2.2h7.6a2 2 0 0 1 2 2v7.2a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-1.8Z"/><path d="M8.5 13.3h6.5M12.7 11l2.3 2.3-2.3 2.3"/>'),
  'swap': (0xe95d, '<path d="M5 9h13M15 6l3 3-3 3M19 15H6M9 12l-3 3 3 3"/>'),
  'drag': (0xe95e, '<path d="M5 9.4h14M5 14.6h14"/>'),
  'waveform': (0xe95f, '<path d="M4.5 10.5v3M8.25 7.5v9M12 4.8v14.4M15.75 8.3v7.4M19.5 10.5v3"/>'),
  'playing': (0xe960, '<path stroke-width="2.7" d="M6.3 18.2v-5.6M12 18.2V5.8M17.7 18.2V9.6"/>'),
  'note': (0xe961, '<path d="M9.8 17V6.8l8.6-2v10"/><circle cx="7.3" cy="17" r="2.5"/><circle cx="15.9" cy="14.8" r="2.5"/>'),
  'compass': (0xe962, DISC + '<path d="m15.6 8.4-2 5.2-5.2 2 2-5.2Z"/>'),
  'text-size': (0xe963, '<path d="M3.6 18.2 8.7 5.8h.6l5.1 12.4M5.4 13.9h7.2M15.6 18.2l2.5-6.4h.6l2.5 6.4M16.6 15.8h3.6"/>'),
  'warning': (0xe964, '<path d="M12 4.5 20.2 18.7H3.8Z"/><path d="M12 10v4"/><circle class="f" cx="12" cy="16.3" r="1"/>'),
  'external': (0xe965, '<path d="M10.5 5.5h-3a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h9a2 2 0 0 0 2-2v-3M13.5 5h5.5v5.5M18.7 5.3l-7.2 7.2"/>'),
  'phone': (0xe966, '<path d="M9 3.5h6a2 2 0 0 1 2 2v13a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2v-13a2 2 0 0 1 2-2ZM10.8 17.6h2.4"/>'),
  'sync': (0xe967, '<path d="M8.4 5.2 5 8.6l3.4 3.4M5.4 8.6H16a3.4 3.4 0 0 1 3.4 3.4M15.6 18.8l3.4-3.4-3.4-3.4M18.6 15.4H8A3.4 3.4 0 0 1 4.6 12"/>'),
  'folder': (0xe968, FOLDER),
  'new-folder': (0xe969, FOLDER + '<path d="M12 10.7v5M9.5 13.2h5"/>'),
  'file': (0xe96a, '<path d="M7.5 4h5.6l4.9 4.9v9.1a2 2 0 0 1-2 2H7.5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2ZM12.9 4.2v4.9h4.9"/>'),
  # Platform marks, shown in white on the brand colour.
  'logo-wy': (0xe970, '<path class="f" d="M12.23 19.46a7.23 7.23 0 0 1-7.23-7.22c0-.98.23-3.02 1.89-4.83A7.2 7.2 0 0 1 9.5 5.6a.79.79 0 1 1 .59 1.47 5.64 5.64 0 0 0-3.5 5.17 5.65 5.65 0 0 0 5.64 5.64c1.84 0 3.62-.96 4.54-2.43 1.04-1.68.77-3.93-.63-5.24a3.3 3.3 0 0 0-1.44-.78l.5 1.77c.28 1.12.1 2.18-.52 2.99a3.06 3.06 0 0 1-4.17.62 3.45 3.45 0 0 1-1.44-2.51c-.04-.47 0-.93.12-1.38a4.17 4.17 0 0 1 2.63-2.82c.26-.1.54-.19.82-.25l-.13-.5c-.37-1.38.25-2.58 1.54-3.01a2.5 2.5 0 0 1 1.03-.1c.79.09 1.47.59 1.7 1.02a.79.79 0 0 1-1.24.94 1.04 1.04 0 0 0-.89-.38.81.81 0 0 0-.63.55c-.06.19-.03.41.02.6l.22.82a5.5 5.5 0 0 1 2.97 1.3c1.97 1.84 2.35 4.88.89 7.23-1.2 1.93-3.51 3.18-5.89 3.18Z"/><path class="x f" d="M13.05 9.39c-.23.05-.45.11-.66.19-.81.31-1.45.99-1.67 1.77-.07.27-.1.54-.07.81.05.55.33 1.05.76 1.35a1.48 1.48 0 0 0 2.01-.28c.41-.53.36-1.19.24-1.64-.1-.39-.22-.82-.34-1.25l-.27-.95Z"/>'),
  'logo-tx': (0xe971, '<path class="f" transform="translate(1.3 -.5) scale(.5)" d="M29.1 10.3a2.2 2.2 0 0 1 3.4 1.8v18.7a6.9 6.9 0 1 1-3.6-6.1V16.3l-12.4 3.2v14.1a6.9 6.9 0 1 1-3.6-6.1V18a2.2 2.2 0 0 1 1.7-2.1l14.5-5.6Z"/>'),
  'logo-kg': (0xe972, '<path class="f" transform="translate(-1.6 0) scale(.5)" d="M15 10.5h6.2v10.9l10-10.9h7.7L27.6 22.4 39.5 37.5h-7.6l-8.5-11-2.2 2.3v8.7H15v-27Z"/>'),
}

UPM, ASCENT, DESCENT = 1024, 960, -64
SCALE = UPM / 24


def element_path(element) -> SkPath:
  path = SkPath()
  # Font units from the start: the curve tolerances below are in these units.
  transform = Transform(SCALE, 0, 0, -SCALE, 0, ASCENT)
  for name, args in re.findall(r'(\w+)\(([^)]*)\)', element.attrib.pop('transform', '')):
    transform = getattr(transform, name)(*map(float, args.split()))
  builder = PathBuilder()
  builder.add_path_from_element(element)
  for d in builder.paths:
    parse_path(d, TransformPen(path.getPen(allow_open_paths=True), transform))
  return path


def icon_path(svg: str) -> SkPath:
  shape = SkPath()
  for element in ET.fromstring(f'<g>{svg}</g>'):
    path = element_path(element)
    kind = element.get('class', '').split()
    if 'f' not in kind:
      path.stroke(float(element.get('stroke-width', 1.75)) * SCALE, LineCap.ROUND_CAP, LineJoin.ROUND_JOIN, 4)
    path.convertConicsToQuads()
    # The result is even-odd but no longer says so: orient it before the next step reads it.
    shape = set_winding(op(shape, path, PathOp.DIFFERENCE if 'x' in kind else PathOp.UNION, fix_winding=False))
  return shape


def set_winding(shape: SkPath) -> SkPath:
  """Fonts fill by winding: a hole has to run against the contour around it."""
  shape.convertConicsToQuads()
  contours = list(shape.contours)
  result = SkPath()
  for contour in contours:
    area = abs(contour.area)
    depth = 0
    for other in contours:
      if abs(other.area) <= area: continue
      common = op(contour, other, PathOp.INTERSECTION, fix_winding=False)
      common.convertConicsToQuads()
      depth += abs(common.area) > area / 2
    contour.clockwise = depth % 2 == 0
    contour.draw(result.getPen())
  return result


def build(out: Path, assets: Path):
  codes = [code for code, _ in ICONS.values()]
  assert len(set(codes)) == len(codes), 'duplicate code'
  glyphs, metrics, cmap = {}, {}, {}
  empty = TTGlyphPen(None).glyph()
  for name in ('.notdef', 'space'):
    glyphs[name], metrics[name] = empty, (UPM // 2, 0)
  cmap[0x20] = 'space'
  for code, svg in ICONS.values():
    glyph = f'uni{code:04X}'
    pen = TTGlyphPen(None)
    icon_path(svg).draw(Cu2QuPen(pen, max_err=0.6))
    glyphs[glyph], cmap[code] = pen.glyph(), glyph
    metrics[glyph] = (UPM, 0)
  font = FontBuilder(UPM, isTTF=True)
  font.setupGlyphOrder(list(glyphs))
  font.setupCharacterMap(cmap)
  font.setupGlyf(glyphs)
  # The left bearing has to match xMin, or Android shifts the glyph.
  table = font.font['glyf']
  font.setupHorizontalMetrics({name: (width, getattr(table[name], 'xMin', 0)) for name, (width, _) in metrics.items()})
  font.setupHorizontalHeader(ascent=ASCENT, descent=DESCENT)
  font.setupNameTable({'familyName': 'icomoon', 'styleName': 'Regular', 'uniqueFontIdentifier': 'icomoon', 'fullName': 'icomoon', 'psName': 'icomoon', 'version': 'Version 2.0'})
  font.setupOS2(sTypoAscender=ASCENT, sTypoDescender=DESCENT, sTypoLineGap=64, usWinAscent=ASCENT, usWinDescent=-DESCENT)
  font.setupPost(keepGlyphNames=False)
  font.setupHead(unitsPerEm=UPM, created=0, modified=0)
  font.font.recalcTimestamp = False
  font.save(out / 'icomoon.ttf')
  shutil.copyfile(out / 'icomoon.ttf', assets / 'icomoon.ttf')
  # Only what react-native-vector-icons reads.
  icons = [{'properties': {'name': name, 'code': code}} for name, (code, _) in ICONS.items()]
  config = {'icons': icons, 'preferences': {'fontPref': {'metadata': {'fontFamily': 'icomoon'}}}}
  (out / 'selection.json').write_text(json.dumps(config, separators=(',', ':')) + '\n', encoding='utf-8')
  print(f'{len(ICONS)} icons')


if __name__ == '__main__':
  here = Path(__file__).resolve().parent
  build(here, here.parents[2] / 'android/app/src/main/assets/fonts')
