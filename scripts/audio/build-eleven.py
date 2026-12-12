"""Builds the ElevenLabs sound set (`?sfx=eleven`; ADR-eleven-sfx): the owner's picked takes for gcd and the
Cinder Wyrm, from the audition rounds of December 2026.

    python scripts/audio/build-eleven.py [--gen .sfx-gen]

Reads scripts/audio/elevenlabs-sfx.json (per sound: `keep`, the picked take id, or `keepToday`: the synth
stays) and each picked take, <gen>/<key>/<key>-<id>.mp3 (made by gen-elevenlabs.mjs; the takes folder is
not in git). Each picked take is decoded to mono 44.1 kHz, its head and tail silence trimmed, a 6 ms fade
at the end, its loudest 100 ms matched to -18 dBFS RMS with the peak under -1 dBFS (build-sfx.py's own
steps), and encoded to assets/audio/sfx-eleven/<key>.mp3. It then writes src/audio/elevenFiles.js (each
file and its peak_ms) and the "ElevenLabs sounds" table of assets/audio/CREDITS.md.

A sound may name its own `source` (a file relative to the repo root: a designed pick, round 16) in place of the
take. A sound with a `loop` ([start, end] s in the source) is a held sound (the charge): it keeps its native rate,
its head and its whole length (the loop points stay sample-exact), is written as 16-bit WAV (no MP3 encoder
delay to shift them) and lists its loop in elevenFiles.js.
"""
import soundfile as sf
import argparse, importlib.util, json, os, tempfile

import numpy as np

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
spec = importlib.util.spec_from_file_location('bsfx', os.path.join(ROOT, 'scripts', 'audio', 'build-sfx.py'))
b = importlib.util.module_from_spec(spec)
spec.loader.exec_module(b)

OUT = os.path.join(ROOT, 'assets', 'audio', 'sfx-eleven')
FILES_JS = os.path.join(ROOT, 'src', 'audio', 'elevenFiles.js')
CREDITS = os.path.join(ROOT, 'assets', 'audio', 'CREDITS.md')
HEAD = '## ElevenLabs sounds'


def pick_name(s, tid):
    """The pick as the credits name it: a take, or a designed pick by its label."""
    return s.get('pickLabel') or (f'take {tid[1:]}' if tid.startswith('t') else tid)


def held(key, s, src, loop):
    """A held sound with a loop: native rate, untrimmed, its loudest 100 ms matched like the rest, 16-bit WAV."""
    x, sr = sf.read(src, dtype='float32', always_2d=True)
    x = x.mean(axis=1)
    n0, n1 = int(round(loop[0] * sr)), int(round(loop[1] * sr))
    if not (0 < n0 < n1 <= len(x)):
        raise ValueError(f'{key}: loop {loop} outside the source ({len(x) / sr:.3f} s)')
    w = max(1, int(sr * 0.1))
    c = np.concatenate([[0.0], np.cumsum(x.astype(np.float64) ** 2)])
    rms = float(np.sqrt(np.max(c[w:] - c[:-w]) / w))
    g = 10 ** ((b.TARGET_DEFAULT - b.db(rms)) / 20)
    pk = float(np.max(np.abs(x))) * g
    if pk > 10 ** (b.PEAK_MAX / 20):
        g *= 10 ** (b.PEAK_MAX / 20) / pk
    y = np.clip(x * g, -1, 1)
    sf.write(os.path.join(OUT, key + '.wav'), y, sr, subtype='PCM_16')
    e = np.sqrt(np.convolve(y.astype(np.float64) ** 2, np.ones(int(sr * 0.005)) / int(sr * 0.005), mode='same'))
    peak = int(round(1000 * int(np.argmax(e)) / sr))
    print(f'{key:14s} {s["keep"][0]:4s} {len(y) / sr:5.2f} s  peak {peak} ms  loop {loop[0]}-{loop[1]} s @ {sr} Hz')
    prompt = (s.get('pickNote') or s.get('prompt') or '').replace('|', '/')
    row = f"| `sfx-eleven/{key}.wav` | {s.get('when', '')} | {pick_name(s, s['keep'][0])} | {prompt} |"
    return {'file': key + '.wav', 'peak_ms': peak, 'loop': [loop[0], loop[1]]}, row


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--gen', default=os.path.join(ROOT, '.sfx-gen'))
    a = ap.parse_args()
    man = json.load(open(os.path.join(ROOT, 'scripts', 'audio', 'elevenlabs-sfx.json'), encoding='utf-8'))
    os.makedirs(OUT, exist_ok=True)
    built, rows = {}, []
    for key, s in man['slots'].items():
        keep = s.get('keep') or []
        if s.get('keepToday') or not keep:
            continue  # the synth stays
        tid = keep[0]
        src = os.path.join(ROOT, s['source']) if s.get('source') else os.path.join(a.gen, key, f'{key}-{tid}.mp3')
        meta = {}
        try:
            meta = json.load(open(os.path.splitext(src)[0] + '.json', encoding='utf-8'))
        except Exception:
            pass
        loop = s.get('loop')
        if loop:
            built[key], row = held(key, s, src, loop)
            rows.append(row)
            continue
        x = b.trim(b.decode(src))
        g = 10 ** ((b.TARGET_DEFAULT - b.db(b.loud(x))) / 20)
        pk = float(np.max(np.abs(x))) * g
        if pk > 10 ** (b.PEAK_MAX / 20):
            g *= 10 ** (b.PEAK_MAX / 20) / pk
        x = x * g
        n = int(b.FADE * b.SR)
        if len(x) > n:
            x[-n:] *= np.linspace(1, 0, n)
        with tempfile.TemporaryDirectory() as td:
            tmp = os.path.join(td, 'x.wav')
            b.write_wav(tmp, x)
            b.run(['ffmpeg', '-v', 'error', '-y', '-i', tmp, '-ac', '1', '-c:a', 'libmp3lame', '-q:a', '3', os.path.join(OUT, key + '.mp3')])
        peak = int(round(1000 * int(np.argmax(b.env5(x))) / b.SR))
        built[key] = {'file': key + '.mp3', 'peak_ms': peak}
        prompt = (s.get('pickNote') or meta.get('prompt') or s.get('prompt') or '').replace('|', '/')
        rows.append(f"| `sfx-eleven/{key}.mp3` | {s.get('when', '')} | {pick_name(s, tid)} | {prompt} |")
        print(f'{key:14s} {tid:4s} {len(x) / b.SR:5.2f} s  peak {peak} ms')
    with open(FILES_JS, 'w', encoding='utf-8', newline='\n') as f:
        f.write('// GENERATED by scripts/audio/build-eleven.py: do not edit by hand (rerun it after a new pick).\n')
        f.write('// The ElevenLabs sound set (?sfx=eleven, ADR-eleven-sfx) on disk (assets/audio/sfx-eleven/<key>.mp3): per\n')
        f.write("// sound, its file and peak_ms (ms from the first audible sample to the loudest 5 ms). A sound not listed\n")
        f.write('// keeps its synth (the owner kept it, or it has no pick).\n\n')
        f.write('export const ELEVEN_FILES = {\n')
        for k, v in built.items():
            lp = f", loop: [{v['loop'][0]}, {v['loop'][1]}]" if v.get('loop') else ''
            f.write(f"  '{k}': {{ file: '{v['file']}', peak_ms: {v['peak_ms']}{lp} }},\n")
        f.write('};\n')
    # credits: the section is replaced whole (or added at the end)
    text = open(CREDITS, encoding='utf-8').read() if os.path.exists(CREDITS) else ''
    sec = (f'{HEAD}\n\nMade for gcd with ElevenLabs text to sound effects (model `eleven_text_to_sound_v3`, a paid plan with '
           'commercial use), each take picked by ear by the owner (`?sfx=eleven`; scripts/audio/elevenlabs-sfx.json holds every '
           'prompt). The picks marked as designed (round 16) were made for gcd from those takes and synthesized layers. '
           'Built by scripts/audio/build-eleven.py.\n\n| File | When it plays | Pick | Prompt |\n|---|---|---|---|\n' + '\n'.join(rows) + '\n')
    i = text.find(HEAD)
    if i >= 0:
        j = text.find('\n## ', i + len(HEAD))
        text = text[:i] + sec + (text[j + 1:] if j >= 0 else '')
    else:
        text = text.rstrip('\n') + '\n\n' + sec
    open(CREDITS, 'w', encoding='utf-8', newline='\n').write(text)
    print(len(built), 'sounds built')


if __name__ == '__main__':
    main()
