"""Offline sound design for Dead Tide. Regeneration is optional.
Run python3 mix_voices.py DIRECTORY with NumPy, SciPy and FFmpeg installed.
DIRECTORY holds Freesound's CC0 high-quality id_uploader-hq.mp3 previews.
See CREDITS.md for the individual sources. The regular build is offline.
"""
import base64
import json
import subprocess
import sys
from functools import lru_cache
from pathlib import Path

import numpy as np
from scipy import signal

RATE = 44100
ROOT = Path(__file__).resolve().parent
INPUT = Path(sys.argv[1])


@lru_cache(None)
def read(number):
    source, = INPUT.glob(f'{number}_*-hq.mp3')
    data = subprocess.check_output([
        'ffmpeg', '-v', 'error', '-i', str(source), '-ac', '1',
        '-ar', str(RATE), '-f', 'f32le', '-'])
    return np.frombuffer(data, dtype='<f4').astype(float)


def band(x, low, high):
    sos = signal.butter(2, [low, high], fs=RATE, btype='bandpass', output='sos')
    return signal.sosfilt(sos, x)


def level(x):
    # Set levels from the loudest syllables, preserving spaces between breaths.
    frames = x[:len(x) // 882 * 882].reshape(-1, 882)
    return np.percentile(np.sqrt(np.mean(frames ** 2, axis=1)), 92)


def take(number, start, stop, rate=1., db=0, offset=0., low=60, high=15800):
    raw = read(number)[round(start*RATE):round(stop*RATE)]
    x = signal.resample_poly(raw, 1000, round(rate*1000))
    x = band(x, low, high)
    x *= 10 ** (db/20) / level(x)
    return round(offset * RATE), x


def render(name, layers, duration, trim=0):
    x = np.zeros(round(duration * RATE))
    for offset, voice in layers:
        n = min(len(voice), len(x)-offset)
        t = np.arange(n) / RATE
        fade = np.clip(np.minimum(t/.009, (t[-1]-t)/min(.17, duration*.22)), 0, 1)
        x[offset:offset+n] += voice[:n] * np.sin(fade*np.pi/2)**2
    # Keep consonants and breath while taking the edge off overlapping screams.
    x -= .25 * band(x, 2350, 5100)
    x *= 10 ** ((-14+trim)/20) / level(x)
    x = .85 * np.tanh(x / .85)
    encoded = subprocess.check_output([
        'ffmpeg', '-v', 'error', '-f', 'f32le', '-ar', str(RATE),
        '-ac', '1', '-i', '-', '-map_metadata', '-1', '-c:a', 'libmp3lame',
        '-b:a', '128k', '-f', 'mp3', '-'], input=x.astype('<f4').tobytes())
    print(name, len(encoded), f'peak {max(abs(x)):.2f}')
    return base64.b64encode(encoded).decode('ascii')


# Keep a single unmistakable three-part wake call. The rasp swells under
# the first scream, then the higher witch performance breaks through.
wretch = {
    'shriek': render('shriek', [
        take(850699, .026, 2.78, .945),
        take(724988, 0, .73, .61, -9, .013),
        take(218193, .51, 3.62, .79, -7, .22, 120, 9200),
        take(537883, .03, 1.69, .64, -8, .076),
        take(850699, 3.68, 5.72, .59, -11, .16, 100, 2800)], 2.94, -1),
    'mourn1': render('mourn1', [take(449439, 4.01, 6.6, .96),
                               take(218184, 0, 2.6, .84, -14, .08, 185)], 2.82, -2),
    'mourn2': render('mourn2', [take(449439, 6.78, 9.07, .9),
                               take(427944, 1.19, 2.2, .86, -12, .22)], 2.62, -2),
    'mourn3': render('mourn3', [take(449439, .17, 2.91, 1.01),
                               take(218184, 5.76, 7.44, .89, -14, .48, 170)], 2.75, -2),
    'pursuit1': render('pursuit1', [take(850699, 3.67, 5.76, .88),
                                   take(787943, .036, 1.11, .77, -6)], 2.2),
    'pursuit2': render('pursuit2', [take(347349, 9.26, 10.2, .83),
                                   take(323819, .08, 2.1, .86, -5)], 1.76),
    'hush': render('hush', [take(449439, 13.77, 15.98, .8),
                            take(427944, .035, 1.13, .72, -5)], 1.81, -2)
}

# A short attack for each windup followed by a different impact or release.
# All creatures use real vocal takes. Effects are mixed under the lead.
recipes = {
    'moan1': (1.91, [take(559558, .2, 2.23, .91)]),
    'moan2': (2.04, [take(338059, .29, 2.65, 1.04), take(559558, 2.3, 4.7, .85, -9)]),
    'moan3': (1.82, [take(618115, 7.2, 9.36, .85), take(338059, 47.46, 49.59, 1.08, -8)]),
    'moan4': (1.63, [take(338059, 12.06, 13.9, .93)]),
    'snarl1': (.94, [take(787943, .035, 1.12, 1.09)]),
    'snarl2': (1.12, [take(338059, 45.8, 46.99, .98), take(752374, 0, .86, 1.09, -8)]),
    'snarl3': (.88, [take(323819, .044, .99, .89), take(338059, 8.83, 9.66, 1, -7)]),
    'runner': (1.06, [take(245223, .23, 1.55, 1.11), take(787943, .05, .99, 1.25, -5)]),
    'sprinter': (1.14, [take(323819, .03, 1.47, 1.16), take(338059, 12.09, 13.4, 1.2, -5)]),
    'brute': (1.97, [take(537883, .04, 1.62, .72), take(338059, 35, 36.64, .82, -4)]),
    'blister': (1.59, [take(452377, 1.19, 2.82, .78), take(338059, 13.04, 14.82, .72, -5), take(752374, 0, .86, .57, -7)]),
    'swell': (.8, [take(452377, 5.4, 6.47, 1.14), take(787943, .04, 1.09, .72, -4, .074)]),
    'skitter': (1.13, [take(787943, .03, 1.1, .97), take(323819, .03, .76, 1.2, -7)]),
    'crouch': (.36, [take(323819, .04, .52, 1.04), take(338059, 8.81, 9.38, 1.17, -3)]),
    'leap': (.98, [take(724988, 0, .73, .81), take(245223, .26, 1.42, .91, -3)]),
    'pin': (1.69, [take(787943, .04, 1.13, .75), take(338059, 12.06, 13.98, 1.0, -4)]),
    'reel': (1.67, [take(673425, 2.16, 3.95, .67), take(338059, 20.31, 22.39, .93, -7)]),
    'cast': (.62, [take(673425, 1.09, 1.9, .72), take(787943, .04, .79, 1.24, -5)]),
    'pull': (1.67, [take(673425, 1.89, 3.6, .53), take(245223, .24, 2.07, .76, -3), take(338059, 35.02, 37.07, 1.06, -4)]),
    'breaker': (2.09, [take(537883, .038, 1.66, .64), take(435207, .03, 2.44, .78, -5)]),
    'brood': (2.03, [take(218193, .49, 2.29, .58), take(435207, .42, 2.74, .84, -4)]),
    'maw': (2.24, [take(837799, 7.65, 9.79, .89), take(323819, .03, 2.39, .54, -4)])
}
horde = {key: render(key, layers, duration) for key, (duration, layers) in recipes.items()}
for name, calls in [('wretch', wretch), ('horde', horde)]:
    path = ROOT / 'src' / 'tide' / f'{name}-voices.js'
    path.write_text('// CC0 vocal performances, 44.1 kHz mono, 128 kbps. See CREDITS.md and mix_voices.py.\n'
                    + f'export const {name}Voices=' + json.dumps(calls, indent=2) + ';\n')
