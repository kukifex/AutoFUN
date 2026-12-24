/* AutoFUN - ton.js: every sound is synthesised with Web Audio (no audio files).
   One-shots: AF.ton.spiel(name, opt)        e.g. AF.ton.spiel('hupe', { art: 'lkw' })
   Loops:     var h = AF.ton.schleife(name, opt); h.setze('gas', 0.7); h.stop();   (stopped by the kernel on every scene change)
   The first touch unlocks the sound (browser rule). Names: see the two lists at the end of this file. */
(function () {
    'use strict';
    var AF = window.AF, T = AF.ton = {};
    var ac = null, begrenzer = null, haupt = null, rauschPuffer = null, schleifen = [];

    function kontext() {
        if (ac) { return ac; }
        var K = window.AudioContext || window.webkitAudioContext;
        if (!K) { return null; }
        try {
            ac = new K();
            var komp = begrenzer = ac.createDynamicsCompressor();
            komp.threshold.value = -14; komp.knee.value = 12; komp.ratio.value = 5; komp.attack.value = 0.004; komp.release.value = 0.2;
            haupt = ac.createGain();
            haupt.gain.value = AF.einst.ton ? 0.85 : 0;
            // nothing below 80 Hz: tablet speakers cannot play it, but it would push the compressor and make everything else quieter
            var tief = ac.createBiquadFilter(); tief.type = 'highpass'; tief.frequency.value = 80; tief.Q.value = 0.7;
            haupt.connect(tief); tief.connect(komp); komp.connect(ac.destination);
            var n = ac.sampleRate * 2, i;
            rauschPuffer = ac.createBuffer(1, n, ac.sampleRate);
            var d = rauschPuffer.getChannelData(0);
            for (i = 0; i < n; i++) { d[i] = Math.random() * 2 - 1; }
        } catch (e) { ac = null; }
        return ac;
    }
    function wecken() {
        var a = kontext();
        if (a && a.state !== 'running' && a.resume) { a.resume(); }
        // iPad: play sound even when the device is set to silent (Safari 16.4+; ignored elsewhere)
        try { if (navigator.audioSession && navigator.audioSession.type !== 'playback') { navigator.audioSession.type = 'playback'; } } catch (e) { /* ignore */ }
    }
    window.addEventListener('pointerdown', wecken, true);
    window.addEventListener('touchend', wecken, true);
    document.addEventListener('visibilitychange', function () {
        if (!ac) { return; }
        if (document.hidden) { ac.suspend(); } else if (ac.resume) { ac.resume(); }
    });
    T.bereit = function () { return !!(ac && ac.state === 'running'); };
    // way out for the voice (stimme.js): past the sound switch and the ducking, only through the limiter
    var redner = null;
    T.sprache = function () {
        var a = kontext(); if (!a) { return null; }
        if (!redner) { redner = a.createGain(); redner.gain.value = 1.6; redner.connect(begrenzer); }
        return { ac: a, ziel: redner };
    };
    T.an = function (ja) {
        AF.einst.ton = !!ja;
        if (haupt) { haupt.gain.setTargetAtTime(ja ? 0.85 : 0, ac.currentTime, 0.05); }
    };
    // quieter while the voice speaks, so the child understands the task next to siren and engine (called by stimme.js)
    var geduckt = false;
    T.ducken = function (ja) {
        if (!haupt || !AF.einst.ton || geduckt === !!ja) { return; }
        geduckt = !!ja;
        haupt.gain.setTargetAtTime(ja ? 0.32 : 0.85, ac.currentTime, ja ? 0.06 : 0.25);
    };
    // Mix: factor per sound, measured with tests\t-ton.js on a model of a tablet speaker (2026-12-23). Aim, loudest 0.3 s:
    // events about -13 dB, touches about -20 dB, loops -17 (siren) to -22 dB (engine).
    var PEGEL = {
        whoosh: 2.6, klick: 2.4, ratsche: 3.2, schrauber: 1.6, glocke: 1.3, klatschen: 3.6, quietsch: 1.3, rueckwarn: 2.2, tor: 3.4, funk: 1.8,
        blinker: 4, tack: 4, steine: 1.3, spray: 1.7, schnapp: 2.2, sprung: 1.6, miau: 1.7, wuff: 1.9, quak: 2.4, piep: 1.9, kikeriki: 1.7, eis: 1.0, makrofon: 0.6,
        lachen: 1.5, spritzer: 2.4, knacks: 3, tropf: 1.6, ding: 0.75, dingdong: 0.75, uhr: 0.75, bahnglocke: 0.75, boing: 0.7, hupe: 0.85, muh: 0.9, platsch: 1.3
    };

    // ---------- building blocks ----------
    function huelle(g, t0, a, halten, r, laut) {      // attack - hold - release on a gain
        g.gain.setValueAtTime(0.0001, t0);
        g.gain.exponentialRampToValueAtTime(laut, t0 + a);
        g.gain.setValueAtTime(laut, t0 + a + halten);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + a + halten + r);
    }
    // tone: art, f0 -> f1 over the length, envelope; ziel = node (default: master)
    function ton(art, f0, f1, t0, dauer, laut, ziel, a) {
        var o = ac.createOscillator(), g = ac.createGain();
        o.type = art;
        o.frequency.setValueAtTime(f0, t0);
        if (f1 && f1 !== f0) { o.frequency.exponentialRampToValueAtTime(f1, t0 + dauer); }
        a = a || 0.006;
        huelle(g, t0, a, Math.max(0, dauer * 0.25), Math.max(0.02, dauer * 0.75 - a), laut);
        o.connect(g); g.connect(ziel || haupt);
        o.start(t0); o.stop(t0 + dauer + 0.05);
        return o;
    }
    function rauschQuelle() {
        var q = ac.createBufferSource();
        q.buffer = rauschPuffer; q.loop = true;
        return q;
    }
    // filtered noise burst
    function rausch(t0, dauer, laut, typ, f0, f1, q, ziel, a) {
        var s = rauschQuelle(), f = ac.createBiquadFilter(), g = ac.createGain();
        f.type = typ || 'bandpass'; f.Q.value = q || 1;
        f.frequency.setValueAtTime(f0, t0);
        if (f1 && f1 !== f0) { f.frequency.exponentialRampToValueAtTime(f1, t0 + dauer); }
        a = a || 0.005;
        huelle(g, t0, a, dauer * 0.2, Math.max(0.02, dauer * 0.8 - a), laut);
        s.connect(f); f.connect(g); g.connect(ziel || haupt);
        s.start(t0, Math.random() * 1.5); s.stop(t0 + dauer + 0.05);
    }
    function note(n) { return 440 * Math.pow(2, (n - 69) / 12); }     // MIDI number -> Hz
    // brass-like note for fanfares and horns
    function blech(f, t0, dauer, laut, ziel) {
        var g = ac.createGain(), lp = ac.createBiquadFilter();
        lp.type = 'lowpass'; lp.Q.value = 2;
        lp.frequency.setValueAtTime(f * 1.5, t0);
        lp.frequency.exponentialRampToValueAtTime(f * 6, t0 + 0.05);
        lp.frequency.exponentialRampToValueAtTime(f * 3, t0 + dauer);
        huelle(g, t0, 0.02, dauer * 0.6, dauer * 0.4, laut);
        [0, 4, -4].forEach(function (cent) {
            var o = ac.createOscillator();
            o.type = 'sawtooth'; o.frequency.value = f; o.detune.value = cent;
            o.connect(lp); o.start(t0); o.stop(t0 + dauer + 0.05);
        });
        lp.connect(g); g.connect(ziel || haupt);
    }
    // a melody: [[midi or 0 for a rest, beats], ...]
    function melodie(noten, t0, schlag, art, laut, ziel) {
        var t = t0;
        noten.forEach(function (n) {
            if (n[0]) { ton(art || 'triangle', note(n[0]), 0, t, n[1] * schlag * 0.9, laut, ziel, 0.01); }
            t += n[1] * schlag;
        });
        return t;
    }
    var zuletzt = {};
    function gedrosselt(name, ms) {               // the same one-shot at most every ms milliseconds
        var j = Date.now();
        if (zuletzt[name] && j - zuletzt[name] < ms) { return true; }
        zuletzt[name] = j; return false;
    }

    // ---------- one-shots ----------
    var EINZEL = {
        tipp: function (t) { ton('sine', 700, 1100, t, 0.07, 0.25); },
        pop: function (t) { ton('sine', 300, 900, t, 0.08, 0.4); rausch(t, 0.04, 0.15, 'highpass', 2000, 2000, 1); },
        plopp: function (t, o) { var f = (o && o.f) || AF.zz(500, 1100); ton('sine', f, f * 1.8, t, 0.06, 0.3); },
        boing: function (t) {
            var o = ton('sine', 180, 0, t, 0.5, 0.45);
            o.frequency.setValueAtTime(180, t); o.frequency.exponentialRampToValueAtTime(520, t + 0.12);
            o.frequency.exponentialRampToValueAtTime(260, t + 0.3); o.frequency.exponentialRampToValueAtTime(400, t + 0.5);
        },
        whoosh: function (t) { rausch(t, 0.32, 0.35, 'bandpass', 300, 2600, 1.5, null, 0.08); },
        klick: function (t) { rausch(t, 0.025, 0.4, 'highpass', 3000, 3000, 1); ton('square', 1600, 800, t, 0.02, 0.08); },
        ratsche: function (t) { var i; for (i = 0; i < 7; i++) { rausch(t + i * 0.055, 0.03, 0.35, 'bandpass', 2600, 1800, 3); } },
        schrauber: function (t) {
            var o = ton('sawtooth', 300, 0, t, 0.55, 0.12);
            o.frequency.setValueAtTime(300, t); o.frequency.exponentialRampToValueAtTime(900, t + 0.15); o.frequency.setValueAtTime(900, t + 0.45);
            o.frequency.exponentialRampToValueAtTime(400, t + 0.55);
            rausch(t, 0.55, 0.12, 'bandpass', 3000, 3000, 2);
        },
        hupe: function (t, o) {
            var art = (o && o.art) || 'auto';
            var f = art === 'lkw' ? [233, 311] : art === 'bagger' ? [196, 247] : art === 'bus' ? [262, 330] : art === 'klein' ? [523, 659] : [392, 494];
            var dauer = (o && o.lang) ? 0.9 : (art === 'lkw' ? 0.6 : 0.35);
            var lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = art === 'lkw' ? 1400 : 2200; lp.connect(haupt);
            f.forEach(function (fr) { ton('square', fr, 0, t, dauer, 0.16, lp, 0.015); ton('sawtooth', fr * 1.003, 0, t, dauer, 0.1, lp, 0.015); });
            if (o && o.doppelt) { f.forEach(function (fr) { ton('square', fr, 0, t + dauer + 0.12, dauer, 0.16, lp, 0.015); }); }
        },
        glocke: function (t, o) {                 // alarm bell at the fire station: fast metallic strikes
            var n = (o && o.n) || 14, i;
            for (i = 0; i < n; i++) {
                var tt = t + i * 0.085;
                ton('sine', 2200, 0, tt, 0.25, 0.12); ton('sine', 3150, 0, tt, 0.18, 0.06); ton('triangle', 1100, 0, tt, 0.3, 0.1);
                rausch(tt, 0.02, 0.2, 'highpass', 4000, 4000, 1);
            }
        },
        gong: function (t) { [220, 440, 660, 1188].forEach(function (f, i) { ton('sine', f, 0, t, 1.6 - i * 0.25, 0.22 / (i + 1)); }); },
        ding: function (t, o) { var f = (o && o.f) || 1320; ton('sine', f, 0, t, 0.6, 0.3); ton('sine', f * 2.76, 0, t, 0.25, 0.06); },
        dingdong: function (t) { EINZEL.ding(t, { f: 988 }); EINZEL.ding(t + 0.35, { f: 784 }); },
        erfolg: function (t) { ton('triangle', note(72), 0, t, 0.12, 0.3); ton('triangle', note(76), 0, t + 0.1, 0.12, 0.3); ton('triangle', note(79), 0, t + 0.2, 0.3, 0.32); },
        stern: function (t) { var i; for (i = 0; i < 6; i++) { ton('sine', note(84 + [0, 4, 7, 12, 16, 19][i]), 0, t + i * 0.05, 0.25, 0.12); } },
        fanfare: function (t) {
            var noten = [[67, 0.16], [72, 0.16], [76, 0.16], [79, 0.36], [76, 0.14], [79, 0.6]], tt = t;
            noten.forEach(function (n) { blech(note(n[0]), tt, n[1] * 0.95, 0.12); tt += n[1]; });
            [0, 0.48, 0.66].forEach(function (d) { rausch(t + d, 0.08, 0.25, 'lowpass', 180, 90, 1); });   // drum
        },
        jubel: function (t) {
            EINZEL.fanfare(t);
            var i;
            for (i = 0; i < 26; i++) { rausch(t + 0.5 + Math.random() * 1.3, 0.04, AF.zz(0.08, 0.2), 'bandpass', AF.zz(1500, 3000), 0, 2); }   // clapping
            rausch(t + 0.2, 1.4, 0.07, 'bandpass', 900, 1300, 0.8, null, 0.3);                                                             // "yeah" of a crowd
            EINZEL.stern(t + 1.1);
        },
        klatschen: function (t) { var i; for (i = 0; i < 30; i++) { rausch(t + Math.random() * 1.4, 0.035, AF.zz(0.1, 0.25), 'bandpass', AF.zz(1200, 2800), 0, 1.5); } },
        falsch: function (t) { ton('triangle', note(67), 0, t, 0.18, 0.22); ton('triangle', note(64), 0, t + 0.2, 0.3, 0.2); },   // "hmm, not this one" (friendly)
        quietsch: function (t) { var o = ton('sine', 2400, 2100, t, 0.55, 0.12); var l = ac.createOscillator(), g = ac.createGain(); l.frequency.value = 30; g.gain.value = 60; l.connect(g); g.connect(o.frequency); l.start(t); l.stop(t + 0.6); rausch(t, 0.5, 0.1, 'bandpass', 3000, 2000, 3); },
        pfiff: function (t, o) {                  // police whistle with the trill of the little ball
            var dauer = (o && o.lang) ? 0.8 : 0.4;
            var osz = ton('sine', 2900, 0, t, dauer, 0.18, null, 0.01);
            var l = ac.createOscillator(), g = ac.createGain(); l.type = 'square'; l.frequency.value = 26; g.gain.value = 180;
            l.connect(g); g.connect(osz.frequency); l.start(t); l.stop(t + dauer + 0.05);
            rausch(t, dauer, 0.05, 'bandpass', 2900, 2900, 4);
        },
        rueckwarn: function (t) { var i; for (i = 0; i < 3; i++) { ton('square', 1040, 0, t + i * 0.36, 0.2, 0.08, null, 0.003); } },
        tor: function (t) {                       // roller shutter of a garage: rumbling clatter going up
            var i; rausch(t, 1.0, 0.18, 'lowpass', 500, 900, 1, null, 0.05);
            for (i = 0; i < 16; i++) { rausch(t + i * 0.06, 0.03, 0.12, 'bandpass', 1400 + i * 40, 0, 4); }
        },
        funk: function (t) {                      // radio: squelch, beep
            rausch(t, 0.25, 0.25, 'bandpass', 1800, 1800, 0.7);
            ton('sine', 1250, 0, t + 0.26, 0.12, 0.15);
        },
        blinker: function (t) { rausch(t, 0.015, 0.4, 'bandpass', 2500, 2500, 6); },
        tack: function (t) { rausch(t, 0.02, 0.35, 'bandpass', 1500, 1500, 6); },
        motorstart: function (t) {
            // starter: "nyeh nyeh nyeh", then the engine catches and revs up once
            var i; for (i = 0; i < 4; i++) { var a = ton('sawtooth', 190, 0, t + i * 0.13, 0.11, 0.13); a.frequency.setValueAtTime(170, t + i * 0.13); a.frequency.linearRampToValueAtTime(270, t + i * 0.13 + 0.09); rausch(t + i * 0.13, 0.09, 0.22, 'bandpass', 900, 700, 1); }
            var bp = ac.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 650; bp.Q.value = 0.5; bp.connect(haupt);
            var o = ton('sawtooth', 60, 0, t + 0.55, 0.9, 1.1, bp, 0.02);
            o.frequency.setValueAtTime(55, t + 0.55); o.frequency.exponentialRampToValueAtTime(170, t + 0.85); o.frequency.exponentialRampToValueAtTime(70, t + 1.4);
        },
        steine: function (t) { var i; for (i = 0; i < 11; i++) { var tt = t + Math.random() * 0.45, f = AF.zz(700, 1900); rausch(tt, 0.07, AF.zz(0.35, 0.8), 'bandpass', f, f * 0.7, 4); ton('triangle', f * 0.6, f * 0.4, tt, 0.05, 0.16); } },
        erde: function (t) { rausch(t, 0.7, 0.55, 'bandpass', 1100, 420, 0.7, null, 0.04); EINZEL.steine(t + 0.1); },
        platsch: function (t) { rausch(t, 0.35, 0.45, 'lowpass', 2500, 300, 1, null, 0.005); ton('sine', 300, 90, t, 0.18, 0.3); },
        zisch: function (t) { rausch(t, 0.7, 0.3, 'highpass', 3000, 6000, 1, null, 0.02); },
        tropf: function (t) { var f = AF.zz(900, 1600); ton('sine', f, f * 2, t, 0.05, 0.2); },
        spray: function (t) { rausch(t, 0.25, 0.25, 'highpass', 5000, 5000, 1, null, 0.02); },
        schnapp: function (t) { rausch(t, 0.03, 0.5, 'bandpass', 2200, 2200, 3); ton('square', 900, 300, t, 0.04, 0.12); },
        sprung: function (t) { ton('square', 300, 800, t, 0.15, 0.12); },
        klong: function (t) { ton('triangle', 210, 180, t, 0.3, 0.25); [523, 834, 1310].forEach(function (f, i) { ton('sine', f, f * 0.985, t, 0.4 - i * 0.09, 0.2 / (i + 1)); }); rausch(t, 0.05, 0.35, 'bandpass', 1500, 1100, 2); },   // metal thud
        tuer: function (t) { rausch(t, 0.1, 0.9, 'bandpass', 950, 420, 1); ton('triangle', 330, 150, t, 0.12, 0.4); rausch(t + 0.06, 0.03, 0.5, 'bandpass', 2300, 2300, 3); },   // car door shut
        miau: function (t) {
            var o = ac.createOscillator(), f = ac.createBiquadFilter(), g = ac.createGain();
            o.type = 'sawtooth'; f.type = 'bandpass'; f.Q.value = 4;
            o.frequency.setValueAtTime(560, t); o.frequency.linearRampToValueAtTime(820, t + 0.2); o.frequency.linearRampToValueAtTime(520, t + 0.65);
            f.frequency.setValueAtTime(900, t); f.frequency.linearRampToValueAtTime(2200, t + 0.25); f.frequency.linearRampToValueAtTime(1000, t + 0.65);
            huelle(g, t, 0.04, 0.4, 0.25, 0.4);
            o.connect(f); f.connect(g); g.connect(haupt); o.start(t); o.stop(t + 0.75);
        },
        wuff: function (t) {
            [0, 0.28].forEach(function (d) {
                var o = ac.createOscillator(), f = ac.createBiquadFilter(), g = ac.createGain(), tt = t + d;
                o.type = 'sawtooth'; o.frequency.setValueAtTime(380, tt); o.frequency.exponentialRampToValueAtTime(180, tt + 0.13);
                f.type = 'bandpass'; f.frequency.value = 1000; f.Q.value = 1.5;
                huelle(g, tt, 0.008, 0.03, 0.1, 0.5);
                o.connect(f); f.connect(g); g.connect(haupt); o.start(tt); o.stop(tt + 0.18);
                rausch(tt, 0.1, 0.2, 'bandpass', 1200, 600, 1);
            });
        },
        quak: function (t) {
            [0, 0.22].forEach(function (d) {
                var o = ac.createOscillator(), f = ac.createBiquadFilter(), g = ac.createGain(), tt = t + d;
                o.type = 'sawtooth'; o.frequency.setValueAtTime(420, tt); o.frequency.linearRampToValueAtTime(330, tt + 0.15);
                f.type = 'bandpass'; f.frequency.value = 1300; f.Q.value = 6;
                huelle(g, tt, 0.01, 0.08, 0.07, 0.45);
                o.connect(f); f.connect(g); g.connect(haupt); o.start(tt); o.stop(tt + 0.2);
            });
        },
        muh: function (t) {
            var o = ac.createOscillator(), f = ac.createBiquadFilter(), g = ac.createGain();
            o.type = 'sawtooth'; o.frequency.setValueAtTime(140, t); o.frequency.linearRampToValueAtTime(175, t + 0.3); o.frequency.linearRampToValueAtTime(120, t + 1.1);
            f.type = 'lowpass'; f.frequency.setValueAtTime(400, t); f.frequency.linearRampToValueAtTime(900, t + 0.35); f.frequency.linearRampToValueAtTime(350, t + 1.1);
            huelle(g, t, 0.08, 0.7, 0.35, 0.5);
            o.connect(f); f.connect(g); g.connect(haupt); o.start(t); o.stop(t + 1.25);
        },
        piep: function (t) {                      // bird tweet
            var i; for (i = 0; i < 3; i++) { var tt = t + i * 0.12; ton('sine', 2800, 4200, tt, 0.07, 0.12); ton('sine', 4200, 3000, tt + 0.05, 0.05, 0.08); }
        },
        kikeriki: function (t) {
            var o = ac.createOscillator(), f = ac.createBiquadFilter(), g = ac.createGain();
            o.type = 'sawtooth'; f.type = 'bandpass'; f.Q.value = 5;
            var p = [[0, 600], [0.12, 700], [0.25, 650], [0.4, 900], [0.9, 600]];
            p.forEach(function (x) { o.frequency.linearRampToValueAtTime(x[1], t + x[0]); });
            f.frequency.value = 1800;
            huelle(g, t, 0.02, 0.8, 0.15, 0.35);
            o.connect(f); f.connect(g); g.connect(haupt); o.start(t); o.stop(t + 1.05);
        },
        // horn of a German electric locomotive: 370 and 660 Hz together (de.wikipedia.org/wiki/Makrofon, read 2026-12-24)
        makrofon: function (t) { [370, 660].forEach(function (f) { blech(f, t, 1.1, 0.16); blech(f * 1.004, t, 1.1, 0.08); }); },
        bahnglocke: function (t) { var i; for (i = 0; i < 6; i++) { EINZEL.ding(t + i * 0.42, { f: 1500 }); } },
        // steam engine: breathy whistle that slides up to its tone
        zugpfeife: function (t) {
            [[698, 0.16], [1396, 0.06], [2100, 0.03]].forEach(function (x) { var q = ton('triangle', x[0], 0, t, 1.0, x[1], null, 0.07); q.frequency.setValueAtTime(x[0] * 0.86, t); q.frequency.exponentialRampToValueAtTime(x[0], t + 0.14); q.frequency.setValueAtTime(x[0], t + 0.8); q.frequency.exponentialRampToValueAtTime(x[0] * 0.92, t + 1.0); });
            rausch(t, 1.0, 0.16, 'bandpass', 1500, 1700, 1.2, null, 0.06);
        },
        // the ice-cream man rings his hand bell
        eis: function (t) { var i; for (i = 0; i < 9; i++) { var z = t + i * 0.13 + (i % 2) * 0.02; [2093, 2093 * 2.41, 2093 * 3.9].forEach(function (f, k) { ton('sine', f, 0, z, 0.45 - k * 0.12, [0.2, 0.07, 0.04][k]); }); } },
        uhr: function (t) { EINZEL.dingdong(t); EINZEL.dingdong(t + 0.8); },
        lachen: function (t) { var i; for (i = 0; i < 4; i++) { ton('triangle', 700 - i * 40, 500 - i * 40, t + i * 0.13, 0.09, 0.2); } },   // "hihihi"
        trommel: function (t) { rausch(t, 0.08, 0.7, 'bandpass', 900, 350, 1); ton('triangle', 420, 130, t, 0.16, 0.45); },
        spritzer: function (t) { rausch(t, 0.18, 0.3, 'bandpass', 3000, 1200, 1); },
        knacks: function (t) { rausch(t, 0.03, 0.4, 'bandpass', 1200, 1200, 2); },
        // for the vehicle workshop
        klingel: function (t) { [0, 0.09, 0.18, 0.27, 0.5, 0.59, 0.68, 0.77].forEach(function (d) { ton('sine', 2350, 0, t + d, 0.35, 0.16); ton('sine', 3820, 0, t + d, 0.2, 0.07); rausch(t + d, 0.012, 0.2, 'highpass', 5000, 5000, 1); }); },
        pups: function (t) {
            var o = ac.createOscillator(), f = ac.createBiquadFilter(), g = ac.createGain(), i, d = AF.zz(0.45, 0.8), h = AF.zz(105, 170);
            o.type = 'sawtooth'; f.type = 'bandpass'; f.frequency.value = 620; f.Q.value = 0.9;
            for (i = 0; i <= 14; i++) { o.frequency.linearRampToValueAtTime(h * (1 - i * 0.025) * AF.zz(0.8, 1.2), t + 0.001 + d * i / 14); }
            huelle(g, t, 0.02, d * 0.7, d * 0.3, 0.8); o.connect(f); f.connect(g); g.connect(haupt); o.start(t); o.stop(t + d + 0.1);
        },
        elefant: function (t) {
            var f = ac.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 1300; f.Q.value = 0.8; f.connect(haupt);
            [[1, 0.3], [1.51, 0.16]].forEach(function (x) { var o = ton('sawtooth', 330 * x[0], 0, t, 1.0, x[1], f, 0.05); o.frequency.setValueAtTime(330 * x[0], t); o.frequency.linearRampToValueAtTime(690 * x[0], t + 0.28); o.frequency.linearRampToValueAtTime(620 * x[0], t + 0.7); o.frequency.linearRampToValueAtTime(400 * x[0], t + 1); });
            rausch(t, 0.9, 0.16, 'bandpass', 1500, 2100, 1, null, 0.08);
        },
        happs: function (t) { ton('triangle', 260, 520, t, 0.1, 0.4); rausch(t + 0.1, 0.05, 0.7, 'bandpass', 1500, 700, 2); ton('triangle', 420, 170, t + 0.1, 0.12, 0.4); },
        schmatz: function (t) { ton('sine', 700, 1500, t, 0.09, 0.2); rausch(t + 0.07, 0.05, 0.6, 'bandpass', 2100, 1100, 3); ton('sine', 1200, 500, t + 0.09, 0.08, 0.3); },
        duese: function (t) { rausch(t, 1.7, 0.5, 'bandpass', 480, 1500, 0.7, null, 0.12); rausch(t, 1.5, 0.3, 'bandpass', 900, 320, 1.2, null, 0.05); },
        rolle: function (t) { var i; for (i = 0; i < 9; i++) { ton('triangle', 420 + i * 95, 520 + i * 95, t + i * 0.075, 0.09, 0.2); } },
        quiek: function (t) { ton('sine', 1700, 2600, t, 0.09, 0.22); ton('sine', 2100, 3000, t + 0.12, 0.08, 0.18); }   // mouse squeak
    };

    T.spiel = function (name, opt) {
        var a = kontext();
        if (!a || a.state !== 'running' || !AF.einst.ton) { return; }
        var fn = EINZEL[name];
        if (!fn) { AF.fehl('Unbekannter Ton ' + name); return; }
        if (gedrosselt(name, (opt && opt.abstand) || 45)) { return; }
        // every sound is built on 'haupt'; for its mix factor it gets its own gain in between while it is built
        var bus = haupt, pegel = (PEGEL[name] || 1) * ((opt && opt.laut) || 1), eigen = null;
        try {
            if (pegel !== 1) { eigen = a.createGain(); eigen.gain.value = pegel; eigen.connect(bus); haupt = eigen; }
            fn(a.currentTime + 0.005, opt || {});
        } catch (e) { /* sound is never worth an error */ }
        haupt = bus;
        if (eigen) { setTimeout(function () { try { eigen.disconnect(); } catch (e) { /* ignore */ } }, 4000); }
    };

    // ---------- loops ----------
    // each maker gets (ziel gain node, opt) and returns { setze(name, wert), stopp(t), tick(t)? }
    var SCHLEIFE = {
        motor: function (ziel, o) {
            // art: auto | lkw | bagger | bus | traktor. gas 0..1; up to 0.2 = standing = SILENT (idling engines got on the parents'
            // nerves, 2026-12-24), from there it fades in and is at full loudness at 0.8. A train of combustion pulses (sawtooth plus noise in the
            // same rhythm) rings three resonances of the body: the ear hears a deep engine, the energy lies at 200-1500 Hz
            // where a tablet speaker works. Each kind has its own rhythm and body, so it can be told apart with closed eyes.
            var ART = {
                auto: { f: 34, hub: 2.4, koerper: [240, 560, 1250], q: 2.2, r: 0.35 }, bus: { f: 25, hub: 1.7, koerper: [190, 430, 900], q: 2.5, r: 0.45 },
                lkw: { f: 21, hub: 1.7, koerper: [170, 400, 820], q: 3, r: 0.6 }, bagger: { f: 17, hub: 1.3, koerper: [210, 520, 1050], q: 4, r: 0.9 },
                traktor: { f: 9, hub: 1.5, koerper: [260, 620, 980], q: 5, r: 1.1 }
            };
            var a = ART[o.art] || ART.auto, t = ac.currentTime;
            var puls = ac.createOscillator(), mix = ac.createGain(), r = rauschQuelle(), rg = ac.createGain(), rhy = ac.createGain();
            var still = ac.createGain(); still.gain.value = 0; still.connect(ziel);
            puls.type = 'sawtooth'; mix.gain.value = 1;
            puls.connect(mix);
            rg.gain.value = 0; rhy.gain.value = a.r; puls.connect(rhy); rhy.connect(rg.gain); r.connect(rg); rg.connect(mix);
            var filter = a.koerper.map(function (f, i) {
                var b = ac.createBiquadFilter(), g = ac.createGain();
                b.type = 'bandpass'; b.frequency.value = f; b.Q.value = a.q; g.gain.value = [1.5, 1.8, 1.1][i];
                mix.connect(b); b.connect(g); g.connect(still); return b;
            });
            function gas(g, z) {
                still.gain.setTargetAtTime(AF.klemm((g - 0.2) / 0.6, 0, 1), z, 0.18);
                puls.frequency.setTargetAtTime(a.f * (1 + g * a.hub), z, 0.14);
                filter.forEach(function (b, i) { b.frequency.setTargetAtTime(a.koerper[i] * (1 + g * 0.45), z, 0.14); });
            }
            puls.frequency.value = a.f; gas(o.gas || 0, t); puls.start(t); r.start(t);
            return {
                laut: 0.3,
                setze: function (n, w) { if (n === 'gas') { gas(AF.klemm(w, 0, 1), ac.currentTime); } },
                stopp: function (t2) { puls.stop(t2); r.stop(t2); }
            };
        },
        sirene: function (ziel, o) {
            // German two-tone horn (DIN 14610: two tones, a perfect fourth apart, 360-630 Hz). One sequence = low high low high
            // in 3 s, and it always starts LOW ("ta-tue-ta-ta"). Until 1.3.0 it started high and had a bass tone below: wrong.
            //   feuerwehr  compressed-air Martin horns: two horns per tone, slightly apart (435/450 and 580/600 Hz) - they beat
            //   polizei    electronic horn, city signal 410 / 547 Hz
            //   kranken    electronic horn a' d'' 440 / 587 Hz, the classic pair
            // Sources (read 2026-12-24): static.rkl.de/A196I8.html (Martin 2297 GM), firefox05c.wordpress.com 2015/02/06,
            // de.wikipedia.org/wiki/Folgetonhorn, freesound.org/people/Easzy/sounds/883005
            var A = {
                feuerwehr: { t: [435, 450], h: [580, 600], luft: true }, polizei: { t: [410], h: [547] }, kranken: { t: [440], h: [587] }
            }[o.art] || { t: [435, 450], h: [580, 600], luft: true };
            var profil = A.luft ? [1, 0.95, 0.9, 0.8, 0.62, 0.5, 0.4, 0.32, 0.25, 0.2, 0.15, 0.12, 0.09, 0.07] : [1, 0.4, 0.72, 0.3, 0.5, 0.2, 0.34, 0.14, 0.22, 0.1, 0.14, 0.06, 0.08];
            var re = new Float32Array(profil.length + 1), im = new Float32Array(profil.length + 1); profil.forEach(function (p, i) { im[i + 1] = p; });
            var welle = ac.createPeriodicWave(re, im), DAUER = 0.75, naechst = 0, n = 0;
            var hp = ac.createBiquadFilter(), mitte = ac.createBiquadFilter(), lp = ac.createBiquadFilter();
            hp.type = 'highpass'; hp.frequency.value = 330; mitte.type = 'peaking'; mitte.frequency.value = A.luft ? 1500 : 1100; mitte.Q.value = 0.8; mitte.gain.value = 5;
            lp.type = 'lowpass'; lp.frequency.value = A.luft ? 4600 : 3400;
            hp.connect(mitte); mitte.connect(lp); lp.connect(ziel);
            function stoss(f, t0) {          // one tone of one horn
                var x = ac.createOscillator(), g = ac.createGain(), an = A.luft ? 0.045 : 0.012, ab = A.luft ? 0.06 : 0.012;
                x.setPeriodicWave(welle);
                if (A.luft) { x.frequency.setValueAtTime(f * 0.965, t0); x.frequency.exponentialRampToValueAtTime(f, t0 + 0.06); } else { x.frequency.setValueAtTime(f, t0); }
                g.gain.setValueAtTime(0.0001, t0); g.gain.linearRampToValueAtTime(1 / Math.sqrt(A.t.length), t0 + an);
                g.gain.setValueAtTime(1 / Math.sqrt(A.t.length), t0 + DAUER - ab * 0.5); g.gain.linearRampToValueAtTime(0.0001, t0 + DAUER + ab * 0.5);
                x.connect(g); g.connect(hp); x.start(t0); x.stop(t0 + DAUER + 0.08);
            }
            function plane(t) {
                if (!naechst) { naechst = t + 0.02; }
                while (naechst < t + 0.3) { (n % 2 ? A.h : A.t).forEach(function (f) { stoss(f, naechst); }); n++; naechst += DAUER; }
            }
            plane(ac.currentTime);
            return { laut: 0.21, setze: function () { }, tick: plane, stopp: function () { } };
        },
        wasser: function (ziel, o) {
            var r = rauschQuelle(), hp = ac.createBiquadFilter(), bp = ac.createBiquadFilter(), g = ac.createGain();
            hp.type = 'highpass'; hp.frequency.value = 700; bp.type = 'peaking'; bp.frequency.value = 2500; bp.gain.value = 6;
            g.gain.value = 1; r.connect(hp); hp.connect(bp); bp.connect(g); g.connect(ziel);
            r.start(ac.currentTime);
            return {
                laut: 0.22,
                setze: function (n, w) { if (n === 'staerke') { g.gain.setTargetAtTime(AF.klemm(w, 0, 1.5), ac.currentTime, 0.05); hp.frequency.setTargetAtTime(500 + w * 700, ac.currentTime, 0.05); } },
                stopp: function (t2) { r.stop(t2); }
            };
        },
        regen: function (ziel) {
            var r = rauschQuelle(), lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2800;
            r.connect(lp); lp.connect(ziel); r.start(ac.currentTime);
            var naechst = 0;
            return {
                laut: 0.12, setze: function () { },
                tick: function (t) { if (t > naechst) { naechst = t + AF.zz(0.05, 0.2); var f = AF.zz(1500, 3500); ton('sine', f, f * 0.7, t + 0.02, 0.03, 0.05, ziel); } },
                stopp: function (t2) { r.stop(t2); }
            };
        },
        feuer: function (ziel) {
            var r = rauschQuelle(), lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 500;
            r.connect(lp); lp.connect(ziel); r.start(ac.currentTime);
            var naechst = 0;
            return {
                laut: 0.3, setze: function () { },
                tick: function (t) { if (t > naechst) { naechst = t + AF.zz(0.03, 0.18); rausch(t + 0.02, 0.02, AF.zz(0.1, 0.5), 'bandpass', AF.zz(1500, 4000), 0, 2, ziel); } },
                stopp: function (t2) { r.stop(t2); }
            };
        },
        foehn: function (ziel) {
            var r = rauschQuelle(), lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1400;
            var o = ac.createOscillator(), og = ac.createGain(); o.type = 'sawtooth'; o.frequency.value = 340; og.gain.value = 0.06;
            r.connect(lp); lp.connect(ziel); o.connect(og); og.connect(ziel);
            var t = ac.currentTime; r.start(t); o.start(t);
            return { laut: 0.3, setze: function () { }, stopp: function (t2) { r.stop(t2); o.stop(t2); } };
        },
        buerste: function (ziel) {
            var r = rauschQuelle(), bp = ac.createBiquadFilter(), g = ac.createGain();
            bp.type = 'bandpass'; bp.frequency.value = 2200; bp.Q.value = 0.8; g.gain.value = 0;
            r.connect(bp); bp.connect(g); g.connect(ziel); r.start(ac.currentTime);
            return {
                laut: 0.5,
                setze: function (n, w) { if (n === 'tempo') { g.gain.setTargetAtTime(AF.klemm(w, 0, 1), ac.currentTime, 0.04); bp.frequency.setTargetAtTime(1500 + w * 2000, ac.currentTime, 0.04); } },
                stopp: function (t2) { r.stop(t2); }
            };
        },
        schaum: function (ziel) {
            var naechst = 0, aktiv = 1;
            return {
                laut: 0.5, setze: function (n, w) { if (n === 'tempo') { aktiv = w; } },
                tick: function (t) { if (aktiv > 0.05 && t > naechst) { naechst = t + AF.zz(0.04, 0.12) / Math.max(0.3, aktiv); var f = AF.zz(500, 1400); ton('sine', f, f * 1.6, t + 0.02, 0.05, 0.12 * aktiv, ziel); } },
                stopp: function () { }
            };
        },
        hubschrauber: function (ziel) {
            var r = rauschQuelle(), lp = ac.createBiquadFilter(), am = ac.createGain(), lfo = ac.createOscillator(), lg = ac.createGain();
            lp.type = 'lowpass'; lp.frequency.value = 700; am.gain.value = 0.5; lfo.type = 'sawtooth'; lfo.frequency.value = 11; lg.gain.value = 0.5;
            lfo.connect(lg); lg.connect(am.gain);
            var o = ac.createOscillator(), og = ac.createGain(); o.type = 'triangle'; o.frequency.value = 70; og.gain.value = 0.3;
            r.connect(lp); lp.connect(am); o.connect(og); og.connect(am); am.connect(ziel);
            var t = ac.currentTime; r.start(t); lfo.start(t); o.start(t);
            return {
                laut: 0.45,
                setze: function (n, w) { if (n === 'tempo') { lfo.frequency.setTargetAtTime(4 + w * 9, ac.currentTime, 0.3); } },
                stopp: function (t2) { r.stop(t2); lfo.stop(t2); o.stop(t2); }
            };
        },
        hydraulik: function (ziel) {
            var o = ac.createOscillator(), g = ac.createGain(), r = rauschQuelle(), bp = ac.createBiquadFilter(), rg = ac.createGain();
            o.type = 'sawtooth'; o.frequency.value = 110; g.gain.value = 0;
            bp.type = 'bandpass'; bp.frequency.value = 1800; bp.Q.value = 2; rg.gain.value = 0;
            var lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 700;
            o.connect(lp); lp.connect(g); g.connect(ziel); r.connect(bp); bp.connect(rg); rg.connect(ziel);
            var t = ac.currentTime; o.start(t); r.start(t);
            return {
                laut: 0.45,
                // wert 0..1 = how hard the hydraulics work right now (0 = silent)
                setze: function (n, w) {
                    if (n === 'wert') { var j = ac.currentTime; g.gain.setTargetAtTime(w * 0.5, j, 0.05); rg.gain.setTargetAtTime(w * 0.15, j, 0.05); o.frequency.setTargetAtTime(90 + w * 90, j, 0.08); }
                },
                stopp: function (t2) { o.stop(t2); r.stop(t2); }
            };
        },
        presslufthammer: function (ziel) {
            var r = rauschQuelle(), bp = ac.createBiquadFilter(), am = ac.createGain(), lfo = ac.createOscillator(), lg = ac.createGain();
            bp.type = 'bandpass'; bp.frequency.value = 900; bp.Q.value = 0.7; am.gain.value = 0.5; lfo.type = 'square'; lfo.frequency.value = 22; lg.gain.value = 0.5;
            lfo.connect(lg); lg.connect(am.gain); r.connect(bp); bp.connect(am); am.connect(ziel);
            var t = ac.currentTime; r.start(t); lfo.start(t);
            return { laut: 0.5, setze: function () { }, stopp: function (t2) { r.stop(t2); lfo.stop(t2); } };
        },
        mischer: function (ziel) {                // cement mixer drum: low rumble with a slow swell
            var o = ac.createOscillator(), lp = ac.createBiquadFilter(), am = ac.createGain(), lfo = ac.createOscillator(), lg = ac.createGain();
            o.type = 'sawtooth'; o.frequency.value = 62; lp.type = 'bandpass'; lp.Q.value = 0.6; lp.frequency.value = 480; am.gain.value = 0.6; lfo.frequency.value = 1.2; lg.gain.value = 0.35;
            lfo.connect(lg); lg.connect(am.gain); o.connect(lp); lp.connect(am); am.connect(ziel);
            var r = rauschQuelle(), rf = ac.createBiquadFilter(); rf.type = 'bandpass'; rf.frequency.value = 900; r.connect(rf); rf.connect(am);
            var t = ac.currentTime; o.start(t); lfo.start(t); r.start(t);
            return { laut: 0.35, setze: function () { }, stopp: function (t2) { o.stop(t2); lfo.stop(t2); r.stop(t2); } };
        },
        zug: function (ziel) {                    // wheels on rail joints: ta-dam ta-dam
            var naechst = 0, n = 0;
            var r = rauschQuelle(), lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 350; r.connect(lp); lp.connect(ziel); r.start(ac.currentTime);
            return {
                laut: 0.4, setze: function () { },
                tick: function (t) { if (t > naechst) { naechst = t + (n % 2 ? 0.42 : 0.14); n++; rausch(t + 0.02, 0.05, 0.6, 'bandpass', 700, 300, 2, ziel); ton('sine', 90, 60, t + 0.02, 0.07, 0.4, ziel); } },
                stopp: function (t2) { r.stop(t2); }
            };
        },
        blinker: function (ziel) {
            var naechst = 0, n = 0;
            return { laut: 1, setze: function () { }, tick: function (t) { if (t > naechst) { naechst = t + 0.38; n++; rausch(t + 0.02, 0.015, 0.35, 'bandpass', n % 2 ? 2500 : 1700, 0, 6, ziel); } }, stopp: function () { } };
        },
        rueckwarn: function (ziel) {
            var naechst = 0;
            return { laut: 1, setze: function () { }, tick: function (t) { if (t > naechst) { naechst = t + 0.7; ton('square', 1040, 0, t + 0.02, 0.3, 0.07, ziel, 0.003); } }, stopp: function () { } };
        },
        wind: function (ziel) {
            var r = rauschQuelle(), bp = ac.createBiquadFilter(), lfo = ac.createOscillator(), lg = ac.createGain();
            bp.type = 'bandpass'; bp.frequency.value = 500; bp.Q.value = 1.5; lfo.frequency.value = 0.15; lg.gain.value = 300;
            lfo.connect(lg); lg.connect(bp.frequency); r.connect(bp); bp.connect(ziel);
            var t = ac.currentTime; r.start(t); lfo.start(t);
            return { laut: 0.25, setze: function () { }, stopp: function (t2) { r.stop(t2); lfo.stop(t2); } };
        },
        musik: function (ziel, o) {
            // cheerful little tunes (radio in the cockpit). stueck 0..3
            var stuecke = [
                { b: 0.2, m: [[72, 1], [72, 1], [79, 1], [79, 1], [81, 1], [81, 1], [79, 2], [77, 1], [77, 1], [76, 1], [76, 1], [74, 1], [74, 1], [72, 2]], bass: [48, 53, 48, 55] },
                { b: 0.17, m: [[67, 1], [72, 1], [76, 1], [72, 1], [74, 2], [71, 2], [72, 1], [76, 1], [79, 1], [76, 1], [77, 2], [74, 2]], bass: [48, 43, 48, 43] },
                { b: 0.15, m: [[76, 1], [74, 1], [72, 1], [74, 1], [76, 1], [76, 1], [76, 2], [74, 1], [74, 1], [74, 2], [76, 1], [79, 1], [79, 2]], bass: [48, 55, 48, 55] },
                { b: 0.14, m: [[60, 1], [64, 1], [67, 1], [72, 1], [71, 1], [67, 1], [64, 1], [67, 1], [69, 2], [65, 2], [67, 2], [0, 2]], bass: [48, 52, 53, 55] },
                // 4 = lullaby (feierabend.js): slow, soft, no drum
                { b: 0.42, leise: true, m: [[67, 2], [64, 1], [67, 2], [64, 1], [69, 1], [67, 1], [65, 1], [64, 3], [65, 2], [62, 1], [65, 2], [62, 1], [64, 1], [62, 1], [60, 1], [60, 3]], bass: [48, 55, 48, 55, 53, 55, 48, 48] }
            ];
            var st = stuecke[(o.stueck || 0) % stuecke.length];
            var naechst = 0, i = 0, takt = 0, bassNaechst = 0, gesamt = 0;
            st.m.forEach(function (n) { gesamt += n[1]; });
            return {
                laut: 0.5, setze: function () { },
                tick: function (t) {
                    if (!naechst) { naechst = t + 0.05; bassNaechst = naechst; }
                    while (naechst < t + 0.12) {
                        var n = st.m[i % st.m.length];
                        if (n[0] && st.leise) { ton('sine', note(n[0]), 0, naechst, n[1] * st.b * 1.3, 0.3, ziel, 0.03); ton('triangle', note(n[0] + 12), 0, naechst, n[1] * st.b * 0.9, 0.05, ziel, 0.02); } else if (n[0]) { ton('square', note(n[0]), 0, naechst, n[1] * st.b * 0.8, 0.07, ziel, 0.005); ton('triangle', note(n[0] + 12), 0, naechst, n[1] * st.b * 0.5, 0.05, ziel, 0.005); }
                        naechst += n[1] * st.b; i++;
                    }
                    while (bassNaechst < t + 0.12) {
                        var bn = st.bass[takt % st.bass.length];
                        ton('triangle', note(bn), 0, bassNaechst, st.b * 1.8, 0.2, ziel, 0.01);
                        if (st.leise) { /* no drum */ } else if (takt % 2 === 0) { rausch(bassNaechst, 0.06, 0.12, 'lowpass', 160, 80, 1, ziel); } else { rausch(bassNaechst, 0.04, 0.06, 'highpass', 6000, 6000, 1, ziel); }
                        bassNaechst += st.b * 2; takt++;
                    }
                },
                stopp: function () { }
            };
        }
    };

    function stummeHandle() { return { setze: function () { }, stop: function () { }, laeuft: false }; }
    T.schleife = function (name, opt) {
        var a = kontext();
        if (!a || !SCHLEIFE[name]) { if (!SCHLEIFE[name]) { AF.fehl('Unbekannte Schleife ' + name); } return stummeHandle(); }
        opt = opt || {};
        var g = a.createGain();
        g.gain.value = 0.0001;
        g.connect(haupt);
        var innen;
        try { innen = SCHLEIFE[name](g, opt); } catch (e) { AF.fehl(e, 'ton.' + name); return stummeHandle(); }
        var laut = (opt.laut != null ? opt.laut : 1) * innen.laut;
        g.gain.setTargetAtTime(laut, a.currentTime, opt.ein != null ? opt.ein : 0.06);
        var h = {
            laeuft: true, name: name,
            setze: function (n, w) {
                if (!h.laeuft) { return; }
                if (n === 'laut') { g.gain.setTargetAtTime(Math.max(0.0001, w * innen.laut), a.currentTime, 0.08); return; }
                try { innen.setze(n, w); } catch (e) { /* ignore */ }
            },
            stop: function (aus) {
                if (!h.laeuft) { return; }
                h.laeuft = false;
                aus = aus != null ? aus : 0.15;
                var t = a.currentTime;
                g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(Math.max(0.0001, g.gain.value), t);
                g.gain.setTargetAtTime(0.0001, t, aus / 3);
                try { innen.stopp(t + aus + 0.1); } catch (e) { /* ignore */ }
                setTimeout(function () { try { g.disconnect(); } catch (e) { /* ignore */ } }, (aus + 0.3) * 1000);
                var i = schleifen.indexOf(h); if (i >= 0) { schleifen.splice(i, 1); }
            },
            tick: innen.tick
        };
        schleifen.push(h);
        return h;
    };
    T.allesStop = function () { schleifen.slice().forEach(function (h) { h.stop(0.12); }); };

    // scheduler for loops that place notes (fire crackle, music ...)
    setInterval(function () {
        if (!ac || ac.state !== 'running') { return; }
        var t = ac.currentTime, i;
        for (i = 0; i < schleifen.length; i++) { if (schleifen[i].tick) { try { schleifen[i].tick(t); } catch (e) { /* ignore */ } } }
    }, 30);

    T.namen = function () { return { einzeln: Object.keys(EINZEL), schleifen: Object.keys(SCHLEIFE) }; };
})();
