"""Batch 31E - free Hindi voice for the morning post, with Microsoft Edge neural voices (package: edge-tts).
Usage: python edge_tts.py --voice hi-IN-MadhurNeural --text-file <utf-8 file> --out <mp3 path>
The text comes from a file, never from the command line. Prints "ok <KB>", never the text. Exit 0 only for a non-empty mp3.
If it fails (or the package is missing) it installs/upgrades edge-tts once and retries once: Microsoft rotates its client check."""
import os
import sys

# This file is also called edge_tts.py. Without this line "import edge_tts" would import this file, not the package.
_HERE = os.path.dirname(os.path.realpath(__file__))
sys.path = [p for p in sys.path if os.path.realpath(p or os.getcwd()) != _HERE]

import argparse
import asyncio
import re
import subprocess

RETRY_FLAG = 'KS_TTS_RETRY'


def short(e):
    return re.sub(r'\w+://\S+', '<url>', '%s: %s' % (type(e).__name__, e)).replace('\n', ' ')[:160]


def make(voice, text, out):
    import edge_tts
    asyncio.run(edge_tts.Communicate(text, voice, rate='+0%').save(out))
    size = os.path.getsize(out)
    if not size:
        raise RuntimeError('empty audio file')
    return size


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--voice', required=True)
    ap.add_argument('--text-file', required=True)
    ap.add_argument('--out', required=True)
    a = ap.parse_args()
    with open(a.text_file, encoding='utf-8') as f:
        text = f.read().strip()
    if not text:
        print('failed: the text file is empty', file=sys.stderr)
        return 1
    try:
        size = make(a.voice, text, a.out)
    except Exception as e:  # noqa: BLE001 - any failure gets the one upgrade-and-retry
        print('failed: %s' % short(e), file=sys.stderr, flush=True)
        if os.environ.get(RETRY_FLAG):
            return 1
        # PIP_BREAK_SYSTEM_PACKAGES: newer Linux Python refuses pip installs without it; older pip ignores it
        subprocess.call([sys.executable, '-m', 'pip', 'install', '-U', '--quiet', 'edge-tts'],
                        stdout=subprocess.DEVNULL, env=dict(os.environ, PIP_BREAK_SYSTEM_PACKAGES='1'))
        return subprocess.call([sys.executable, os.path.realpath(__file__)] + sys.argv[1:],
                               env=dict(os.environ, **{RETRY_FLAG: '1'}))
    print('ok %d' % round(size / 1024))
    return 0


if __name__ == '__main__':
    sys.exit(main())
