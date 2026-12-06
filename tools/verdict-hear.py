# Reads what tools/verdict-hear.mjs wrote down (WAV + JSON per render) and says what can be said without ears:
# each cue's peak, loudness and onset against when it was asked for; the hush before the Verdict; the three
# warnings' registers (spectral centroid and the band holding most of their energy); clipping; and a picture of
# each (waveform over a log-frequency spectrogram, every cue marked).
#   python tools/verdict-hear.py <dir>        (numpy, matplotlib)
import json, sys, os, wave
import numpy as np
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt

D = sys.argv[1]
def read(name):
    with wave.open(os.path.join(D, name + '.wav')) as w:
        rate, n, ch = w.getframerate(), w.getnframes(), w.getnchannels()
        x = np.frombuffer(w.readframes(n), dtype='<i2').astype(np.float32).reshape(-1, ch) / 32768
    meta = json.load(open(os.path.join(D, name + '.json')))
    return rate, x, meta

db = lambda v: float(20 * np.log10(max(float(v), 1e-9)))
def seg(x, rate, a, b): return x[max(0, int(a * rate)):max(0, int(b * rate))]
def rms_win(m, rate, win):
    n = int(win * rate); c = np.cumsum(np.concatenate([[0], m.astype(np.float64) ** 2]))
    return np.sqrt(np.maximum(0, (c[n:] - c[:-n]) / n))
def onset(m, rate, thresh_db=-50):
    a = np.abs(m); i = np.argmax(a > 10 ** (thresh_db / 20))
    return i / rate if a.max() > 10 ** (thresh_db / 20) else None
def spectrum(m, rate):
    win = np.hanning(len(m)); S = np.abs(np.fft.rfft(m * win)) ** 2; f = np.fft.rfftfreq(len(m), 1 / rate); return f, S
def bands(m, rate):
    f, S = spectrum(m, rate); tot = S.sum() + 1e-20
    cen = float((f * S).sum() / tot)
    c = np.cumsum(S) / tot; lo, hi = f[np.searchsorted(c, 0.1)], f[np.searchsorted(c, 0.9)]
    pk = f[np.argmax(S * (f > 30))]
    return cen, lo, hi, pk

def picture(x, rate, marks, file, title, span=None):
    m = x.mean(axis=1)
    if span: m = seg(x, rate, *span).mean(axis=1); t0 = span[0]
    else: t0 = 0
    fig, (a1, a2) = plt.subplots(2, 1, figsize=(16, 7), sharex=True, gridspec_kw={'height_ratios': [1, 2.4]})
    t = t0 + np.arange(len(m)) / rate
    a1.plot(t, m, lw=0.4, color='#222'); a1.set_ylim(-1, 1); a1.set_ylabel('wave'); a1.axhline(0.92, color='r', lw=0.5, ls=':'); a1.axhline(-0.92, color='r', lw=0.5, ls=':')
    a2.specgram(m, NFFT=2048, Fs=rate, noverlap=1792, xextent=(t0, t0 + len(m) / rate), cmap='magma', vmin=-150, vmax=-20)
    a2.set_yscale('symlog', linthresh=200); a2.set_ylim(25, 16000); a2.set_ylabel('Hz'); a2.set_xlabel('s')
    for (tt, lab) in marks:
        if span and not (span[0] <= tt <= span[1]): continue
        for a in (a1, a2): a.axvline(tt, color='c', lw=0.6, alpha=0.7)
        a1.text(tt, 0.95, lab, rotation=90, fontsize=7, va='top', color='#06c')
    a1.set_title(title); fig.tight_layout(); fig.savefig(file, dpi=90); plt.close(fig)

report = {}
# ---- solo: each cue's numbers
rate, x, meta = read('solo')
cues = [l for l in meta['log'] if 'cue' in l]
floor = db(np.abs(seg(x, rate, 0.6, cues[0]['at'] - 0.05)).max())
rows = []
for i, l in enumerate(cues):
    a = l['at']; b = cues[i + 1]['at'] if i + 1 < len(cues) else len(x) / rate
    s = seg(x, rate, a - 0.02, b - 0.05); m = s.mean(axis=1)
    sm = np.abs(seg(x, rate, a - 0.02, b).mean(axis=1)); on = (np.argmax(sm > 0.05 * sm.max()) / rate) if sm.max() > 0 else None
    r = rms_win(m, rate, 0.05) if len(m) > rate * 0.05 else np.array([0])
    cen, lo, hi, pk = bands(seg(x, rate, a, min(b - 0.05, a + 1.2)).mean(axis=1), rate)
    # (how long it lasts: until it falls 40 dB under its loudest 50 ms)
    rr = r / (r.max() + 1e-12); last = (np.nonzero(rr > 0.01)[0].max() / rate) if rr.max() > 0 else 0
    rows.append(dict(cue=l['label'], peak_dbfs=round(db(np.abs(s).max()), 1), rms50_max_dbfs=round(db(r.max()), 1), onset_ms=round(((on or 0) - 0.02) * 1000, 1), lasts_s=round(last, 2),
                     centroid_hz=round(cen), band80_hz=[round(lo), round(hi)], peak_hz=round(pk)))
    picture(x, rate, [(a, l['label'])], os.path.join(D, f"cue-{l['label'].replace(':', '-')}.png"), f"verdict:{l['label']} alone", span=(a - 0.1, b - 0.05))
    # (and each alone as its own WAV, to be played)
    import wave as W
    with W.open(os.path.join(D, f"cue-{l['label'].replace(':', '-')}.wav"), 'wb') as w:
        seg_ = seg(x, rate, a - 0.1, b - 0.05); w.setnchannels(2); w.setsampwidth(2); w.setframerate(rate); w.writeframes((np.clip(seg_, -1, 1) * 32767).astype('<i2').tobytes())
report['solo'] = {'floor_dbfs_before_first_cue': round(floor, 1), 'cues': rows}

# ---- the phrases
for name in ['phrase', 'phrase-answered', 'phrase-feel', 'phrase-answered-feel', 'phrase-meadow']:
    rate, x, meta = read(name)
    log = meta['log']; at = {l['cue']: l['at'] for l in log if 'cue' in l}
    hv = at['verdict:hit:verdict']; t0 = at['verdict:regard']
    m = x.mean(axis=1)
    r10 = rms_win(m, rate, 0.01)
    def level(a, b): s = seg(x, rate, a, b); return round(db(np.abs(s).max()), 1) if len(s) else None
    def rmsdb(a, b): s = seg(x, rate, a, b).mean(axis=1); return round(db(np.sqrt((s.astype(np.float64) ** 2).mean())), 1) if len(s) else None
    # the hush: the quietest 10 ms window in the 100 ms before the hit, against the 100 ms before it and the hit itself
    pre = rmsdb(hv - 0.2, hv - 0.1); hush = rmsdb(hv - 0.06, hv - 0.012); hit = rmsdb(hv, hv + 0.05)
    # how long the hush is: the stretch before the hit under -30 dB of the 100 ms before it
    i0, i1 = int((hv - 0.15) * rate), int(hv * rate); rr = r10[i0:i1]; thr = 10 ** ((pre - 30) / 20) if pre else 0
    quiet = np.nonzero(rr < thr)[0]; hush_ms = round(len(quiet) / rate * 1000, 1)
    # onset of each blow against its frame
    def blow_onset(c):
        # (the first sample over a quarter of the blow's own peak, against when it was asked for)
        a = at[c]; s = np.abs(seg(x, rate, a - 0.03, a + 0.12).mean(axis=1)); i = np.argmax(s > 0.25 * s.max())
        return round((i / rate - 0.03) * 1000, 1)
    clip = int((np.abs(x) >= 0.999).sum())
    report[name] = dict(peak_dbfs=round(db(np.abs(x).max()), 1), samples_at_full_scale=clip, limiter_max_reduction_db=meta['limiterMaxReductionDb'],
                        hush=dict(pre_rms_dbfs=pre, hush_rms_dbfs=hush, hit_rms_dbfs=hit, hush_ms_under_minus30=hush_ms),
                        blow_onset_ms={c.split(':')[-1]: blow_onset(c) for c in ['verdict:hit:palm', 'verdict:hit:crescent', 'verdict:hit:verdict']},
                        peaks={c.split('verdict:')[-1]: level(at[c], at[c] + 0.25) for c in ['verdict:burst', 'verdict:hit:palm', 'verdict:hit:crescent', 'verdict:hit:verdict']},
                        after_verdict_rms_dbfs={'0-0.1': rmsdb(hv, hv + 0.1), '0.1-0.6': rmsdb(hv + 0.1, hv + 0.6), '0.6-1.5': rmsdb(hv + 0.6, hv + 1.5), '1.5-2.5': rmsdb(hv + 1.5, hv + 2.5)},
                        cue_times_s={l.get('cue') or l.get('emit'): round(l['at'] - t0, 4) for l in log})
    marks = [(l['at'], (l.get('cue') or ('<' + l['emit'] + '>')).replace('verdict:', '')) for l in log]
    picture(x, rate, marks, os.path.join(D, f'{name}.png'), f'{name}: the Ashen Verdict, 4.8 s', span=(t0 - 0.2, t0 + 7.2))
    picture(x, rate, marks, os.path.join(D, f'{name}-verdict-zoom.png'), f'{name}: mark → hush → Verdict (zoom)', span=(hv - 0.7, hv + 0.5))

# ---- the three warnings: registers, alone
rate, x, meta = read('solo'); at = {l['label']: l['at'] for l in meta['log'] if 'cue' in l}
W = {}
for k, dur in [('warn:palm', 0.4), ('line', 0.43), ('warn:crescent', 0.367), ('mark', 0.53)]:
    cen, lo, hi, pk = bands(seg(x, rate, at[k], at[k] + dur).mean(axis=1), rate)
    W[k] = dict(centroid_hz=round(cen), band80_hz=[round(lo), round(hi)], peak_hz=round(pk))
report['warnings'] = W
# the mark's three throbs (0.6, 0.36, 0.16 s before the blow): each against the 30 ms just before it, in the phrase
rate, x, meta = read('phrase'); hv = [l['at'] for l in meta['log'] if l.get('cue') == 'verdict:hit:verdict'][0]
def r_(a, b): s = seg(x, rate, a, b).mean(axis=1); return float(20 * np.log10(np.sqrt((s.astype(np.float64) ** 2).mean()) + 1e-12))
report['throbs'] = [dict(before_hit_s=d, on_rms=round(r_(hv - d, hv - d + 0.04), 1), before_rms=round(r_(hv - d - 0.04, hv - d - 0.005), 1), contrast_db=round(r_(hv - d, hv - d + 0.04) - r_(hv - d - 0.04, hv - d - 0.005), 1)) for d in (0.6, 0.36, 0.16)]
json.dump(report, open(os.path.join(D, 'report.json'), 'w'), indent=1)
print(json.dumps(report, indent=1))
