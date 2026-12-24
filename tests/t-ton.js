/* AutoFUN - t-ton.js: measures every synthesised sound without a loudspeaker. ton.js runs on an OfflineAudioContext;
   each sound gets its own window. Reported per sound (dBFS): spitze = peak, laut = loudest 0.3 s (RMS),
   tablet = the same after a 350 Hz high-pass (12 dB/oct twice), a rough model of small tablet speakers: what is much lower
   in 'tablet' than in 'laut' is hardly audible on the device. dauer = seconds above -50 dB.
   Test-Seite.ps1 -Seite 'index.html?test=1&testname=ton&bericht=1' */
(function () {
    'use strict';
    var AF = window.AF, SR = 44100, FE = 2.6, FS = 4;
    AF.film = true;
    AF.stimme.sag = function () { };
    AF.ton.ducken = function () { };       // no voice in the measurement
    var EINZEL = AF.ton.namen().einzeln, SCHL = AF.ton.namen().schleifen, plan = [], t = 0.1;
    EINZEL.forEach(function (n) { plan.push({ n: n, t: t, d: FE }); t += FE; });
    [['hupe', { art: 'lkw', lang: true }], ['hupe', { art: 'bagger' }], ['hupe', { art: 'bus' }]].forEach(function (x) { plan.push({ n: x[0], o: x[1], t: t, d: FE }); t += FE; });
    var extra = [['motor', { art: 'lkw' }, 'gas', 0], ['motor', { art: 'lkw' }, 'gas', 0.7], ['motor', { art: 'auto' }, 'gas', 0], ['motor', { art: 'auto' }, 'gas', 0.7], ['motor', { art: 'bagger' }, 'gas', 0.5], ['motor', { art: 'traktor' }, 'gas', 0.5],
        ['sirene', { art: 'polizei' }], ['sirene', { art: 'kranken' }]];
    SCHL.forEach(function (n) { plan.push({ s: n, t: t, d: FS, w: { hydraulik: ['wert', 1], buerste: ['tempo', 1], wasser: ['staerke', 1] }[n] }); t += FS; });
    extra.forEach(function (x) { plan.push({ s: x[0], o: x[1], w: x[2] ? [x[2], x[3]] : null, t: t, d: FS }); t += FS; });
    plan.push({ s: 'sirene', o: { art: 'feuerwehr' }, t: t, d: FS }); t += FS;
    var off = new OfflineAudioContext(1, Math.ceil((t + 0.5) * SR), SR);
    Object.defineProperty(off, 'state', { get: function () { return 'running'; } });
    window.AudioContext = function () { return off; };
    window.dispatchEvent(new PointerEvent('pointerdown'));
    AF.einst.ton = true; AF.ton.an(true);
    plan.forEach(function (p) {
        off.suspend(p.t).then(function () {
            if (p.n) { AF.ton.spiel(p.n, Object.assign({ abstand: 0 }, p.o)); } else { p.h = AF.ton.schleife(p.s, p.o); if (p.w) { p.h.setze(p.w[0], p.w[1]); } }
            off.resume();
        });
        if (p.s) {
            var k; for (k = 0.05; k < p.d - 0.6; k += 0.05) { (function (z) { off.suspend(z).then(function () { if (p.h.tick) { p.h.tick(off.currentTime); } off.resume(); }); })(p.t + k); }
            off.suspend(p.t + p.d - 0.5).then(function () { p.h.stop(0.1); off.resume(); });
        }
    });
    function db(x) { return x > 0 ? Math.round(200 * Math.log10(x)) / 10 : -99; }
    function mess(d, a, e) {
        var sp = 0, b = Math.round(SR * 0.05), bl = [], i, j;
        for (i = a; i + b <= e; i += b) { var q = 0; for (j = i; j < i + b; j++) { q += d[j] * d[j]; if (Math.abs(d[j]) > sp) { sp = Math.abs(d[j]); } } bl.push(q / b); }
        var laut = 0; for (i = 0; i + 6 <= bl.length; i++) { var s = 0; for (j = 0; j < 6; j++) { s += bl[i + j]; } laut = Math.max(laut, s / 6); }
        return { sp: sp, laut: Math.sqrt(laut), dauer: bl.filter(function (x) { return x > 1e-5; }).length * 0.05 };
    }
    off.startRendering().then(function (buf) {
        var o2 = new OfflineAudioContext(1, buf.length, SR), q = o2.createBufferSource(), f1 = o2.createBiquadFilter(), f2 = o2.createBiquadFilter();
        q.buffer = buf; f1.type = f2.type = 'highpass'; f1.frequency.value = f2.frequency.value = 350; q.connect(f1); f1.connect(f2); f2.connect(o2.destination); q.start();
        return o2.startRendering().then(function (b2) {
            var d = buf.getChannelData(0), g = b2.getChannelData(0);
            var log = plan.map(function (p) {
                var a = Math.round(p.t * SR), e = Math.round((p.t + p.d) * SR), m = mess(d, a, e), m2 = mess(g, a, e);
                return (p.n || '~' + p.s) + (p.o ? JSON.stringify(p.o) : '') + (p.w ? '[' + p.w + ']' : '') + ' | ' + db(m.sp) + ' | ' + db(m.laut) + ' | ' + db(m2.laut) + ' | ' + m.dauer.toFixed(2);
            });
            // sirens as in Germany: low tone first, then a fourth up, 0.75 s each; nothing below the low tone
            function staerke(f, t0, dauer) { var a = Math.round(t0 * SR), n = Math.round(dauer * SR), w = 2 * Math.PI * f / SR, re = 0, im = 0, i; for (i = 0; i < n; i++) { var h = 0.5 - 0.5 * Math.cos(2 * Math.PI * i / n); re += d[a + i] * h * Math.cos(w * i); im += d[a + i] * h * Math.sin(w * i); } return 2 * Math.sqrt(re * re + im * im) / n; }
            var schlecht = 0;
            [['feuerwehr', 435, 580], ['polizei', 410, 547], ['kranken', 440, 587]].forEach(function (x) {
                var p = plan.filter(function (q) { return q.s === 'sirene' && q.o && q.o.art === x[0]; })[0], folge = '', tief = 0, k;
                for (k = 0; k < 4; k++) { var z = p.t + 0.02 + k * 0.75 + 0.2, a = staerke(x[1], z, 0.4), b = staerke(x[2], z, 0.4); folge += a > 3 * b ? 'T' : b > 3 * a ? 'H' : '?'; tief = Math.max(tief, staerke(x[1] / 2, z, 0.4) / Math.max(a, b)); }
                var gut = folge === 'THTH' && tief < 0.05; if (!gut) { schlecht++; }
                log.push((gut ? 'ok   ' : 'FEHL ') + 'Martinshorn ' + x[0] + ' ' + x[1] + '/' + x[2] + ' Hz: ' + folge + ', darunter ' + (tief * 100).toFixed(1) + ' %');
            });
            // a standing vehicle makes no engine noise, a driving one does
            plan.forEach(function (p) {
                if (p.s !== 'motor' || !p.w) { return; }
                var m = mess(d, Math.round((p.t + 1) * SR), Math.round((p.t + p.d - 0.6) * SR)), steht = p.w[1] <= 0.2, gut = steht ? m.laut < 0.001 : m.laut > 0.015; if (!gut) { schlecht++; }
                log.push((gut ? 'ok   ' : 'FEHL ') + 'Motor ' + p.o.art + (steht ? ' steht: still' : ' fährt: zu hören') + ' ' + db(m.laut) + ' dB');
            });
            AF.bericht({ fertig: true, ok: !AF.fehler.length && !schlecht, fehler: AF.fehler, log: log });
        });
    }).catch(function (e) { AF.bericht({ fertig: true, ok: false, fehler: [String(e && e.stack || e)] }); });
})();
