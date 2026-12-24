"""The toy band all pieces share: recorder, xylophone, kalimba, a strummed strumstick, plucked basses, a small drum box."""
import os, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'tools'))
from band import *
import band

TRI, WOOD, SLEIGH = 81, 76, 83
_S = 'vcsl:Struck Idiophones/'
band.KITS['toy'] = {
    KICK: ('vcsl:Frame Drum|HDrumL_Hit_v2', 0, .35, -1), SNARE: ('vcsl:Snare Drum, Rope Tension', 0, .16, -9), CLAP: (_S + 'Claps|Clap_rr', 0, .15, -8),
    STICK: (_S + 'Woodblock|click_f', 0, .14, -11), SHAKER: ('vcsl:Shaker, Small|HighFaster_(Down|Up)', 0, .14, -14), TAMB: ('vcsl:Tambourine 1|Hit_v2', 0, .24, -13),
    CRASH: ('vcsl:Suspended Cymbal 1', 0, 1.6, -13), TRI: ('vcsl:Finger Cymbals', 0, 1.6, -17), SLEIGH: (_S + 'Sleigh Bells', 0, .3, -13)}
REC, XYL, GLK, KAL, STRUM = 'vcsl:Baroque Soprano Recorder/Sustain', 'vcsl:Struck Idiophones/Xylophone', 'vcsl:Struck Idiophones/Glockenspiel', 'vcsl:Plucked Idiophones/Kalimba, Kenya~', 'vcsl:Strumstick/Finger'
# the same tunes as the chip versions in js/audio.js, whose lengths are in sixteenths: 'D5:2' -> 'D5:0.5'
T16 = lambda bars: [' '.join(f'{p.replace("R", "r")}:{int(d) / 4}' for p, d in (t.split(':') for t in b.split())) for b in bars]
def crisp(bars): return [re.sub(r':0\.5(?= |$)', ":0.5'", b) for b in bars]
def raise_(B, part, bars, vel, bar, shift=0): B.tune(part, bar, bars, vel, shift=shift)
bright = lambda x: eq(eq(comp(eq(x, 'highpass', 70), thr=-20, ratio=2, att=.012, rel=.15), 'lowshelf', 220, .7, -2), 'peak', 2600, .6, 1.5)
