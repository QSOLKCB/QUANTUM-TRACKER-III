#!/usr/bin/env python3
"""Independent stdlib SIGNAL FORGE vectors; no browser/runtime dependency.
Run `uv run --no-project python scripts/reference_signal.py --check`.
--write intentionally replaces the reviewed fixture; ordinary checks never do.
"""
import argparse
import cmath
import hashlib
import json
import math
from pathlib import Path

TARGET = Path(__file__).resolve().parents[1] / 'tests/fixtures/signal-reference.json'


def coefficients(kind, rate, frequency, q, gain=0):
    # Independent tangent/bilinear representation, not JS sine/cosine form.
    k = math.tan(math.pi * frequency / rate)
    den = 1 + k / q + k*k
    a1, a2 = 2*(k*k-1)/den, (1-k/q+k*k)/den
    if kind == 'lowpass':
        b = [k*k/den, 2*k*k/den, k*k/den]
    elif kind == 'highpass':
        b = [1/den, -2/den, 1/den]
    elif kind == 'bandpass':
        b = [k/q/den, 0, -k/q/den]
    elif kind == 'peak':
        amp = 10**(gain/40)
        den = 1+k/(q*amp)+k*k
        b = [(1+k*amp/q+k*k)/den, 2*(k*k-1)/den, (1-k*amp/q+k*k)/den]
        a1, a2 = 2*(k*k-1)/den, (1-k/(q*amp)+k*k)/den
    else:
        raise ValueError(kind)
    return b+[a1,a2]


def impulse(c, frames):
    # Direct form I with histories differs from JS transposed direct form II.
    b0,b1,b2,a1,a2 = c
    xs = [0.0,0.0]
    ys = [0.0,0.0]
    out=[]
    for i in range(frames):
        x = 1.0 if i == 0 else 0.0
        y = b0*x+b1*xs[0]+b2*xs[1]-a1*ys[0]-a2*ys[1]
        out.append(y)
        xs=[x,xs[0]]
        ys=[y,ys[0]]
    return out


def response(c, rate, f):
    z = cmath.exp(-2j*math.pi*f/rate)
    return abs((c[0]+c[1]*z+c[2]*z*z)/(1+c[3]*z+c[4]*z*z))


def envelope(age, rate, attack, decay, sustain, release_age=-1, release=0.005, release_level=1):
    a, d, r = int(attack*rate+0.5), int(decay*rate+0.5), int(release*rate+0.5)
    if release_age >= 0:
        return 0 if r == 0 or release_age >= r else release_level*(r-release_age)/r
    if age < a:
        return age/a
    if age < a+d:
        return (a+d-age+(age-a)*sustain)/d
    return sustain


def build():
    rate=48000
    frequencies=[0,100,1200,10000,24000]
    filters=[]
    for kind in ['lowpass','highpass','bandpass','peak']:
        params={'type':kind,'rate':rate,'frequency':1200,'q':math.sqrt(.5),'gainDb':6 if kind=='peak' else 0}
        c=coefficients(kind,rate,params['frequency'],params['q'],params['gainDb'])
        filters.append({'parameters':params,'impulse':impulse(c,96),'frequencyResponse':[{'frequency':f,'magnitude':response(c,rate,f)} for f in frequencies]})
    env={'attack':.002,'decay':.003,'sustain':.35,'release':.005}
    ages=[0,1,95,96,97,239,240,241,1000]
    envelope_rows=[{'age':age,'value':envelope(age,rate,env['attack'],env['decay'],env['sustain'])} for age in ages]
    releases=[{'releaseAge':age,'value':envelope(500,rate,env['attack'],env['decay'],env['sustain'],age,env['release'],.35)} for age in [0,1,120,239,240,241]]
    # 1 kHz coherent sine: independent analytical zero/quarter-cycle and RMS.
    oscillator={'rate':rate,'frequency':1000,'amplitude':.6,'indices':[480,492,504,516,528],
                'values':[.6*math.sin(2*math.pi*1000*i/rate) for i in [480,492,504,516,528]],'idealRms':.6/math.sqrt(2)}
    # Wet-only feedback delay with one impulse; n=0 is zero, first echo at delay.
    delay={'rate':8000,'frames':8,'feedback':.5,'inputAmplitude':.25,
           'nonzero':[{'frame':8*i,'value':.25*.5**(i-1)} for i in range(1,8)]}
    return {'schema':'qt.signal.reference.v1','claim':'NUMERICAL SIMULATION','method':'Python stdlib tangent-form bilinear coefficients and direct-form-I recurrence; complex response evaluation; analytical ADSR and delay',
            'filters':filters,'envelope':{'rate':rate,'config':env,'gate':envelope_rows,'releaseLevel':.35,'release':releases},'oscillator':oscillator,'delay':delay,'absoluteTolerance':1e-11}


def main():
    ap=argparse.ArgumentParser();ap.add_argument('--write',action='store_true');ap.add_argument('--check',action='store_true');args=ap.parse_args()
    rendered=json.dumps(build(),indent=2,sort_keys=True,allow_nan=False)+'\n'
    if args.write:
        TARGET.parent.mkdir(parents=True,exist_ok=True);TARGET.write_text(rendered)
    else:
        actual=json.loads(TARGET.read_text());expected=build()
        # Float outputs may differ in final binary digits across libm versions.
        def compare(a,b,path='fixture'):
            if isinstance(b,float):
                if not math.isfinite(a) or abs(a-b)>1e-13: raise AssertionError(path)
            elif isinstance(b,dict):
                assert set(a)==set(b),path
                for key in b:compare(a[key],b[key],path+'.'+key)
            elif isinstance(b,list):
                assert len(a)==len(b),path
                for i,(x,y) in enumerate(zip(a,b)):compare(x,y,path+f'[{i}]')
            else:assert a==b,path
        compare(actual,expected)
    print(json.dumps({'status':'PASS','filters':4,'impulse_values':384,'frequency_response_values':20,'envelope_values':15,'sha256':hashlib.sha256(TARGET.read_bytes()).hexdigest()}))

if __name__=='__main__':main()
