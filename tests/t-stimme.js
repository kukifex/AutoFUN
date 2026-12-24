/* AutoFUN - t-stimme.js: the built-in voice. Every clip must decode, be audible and have a sensible length; speech must stay
   in step with the picture (one sentence waits at most, late ones are dropped, 'vorrang' cuts in).
   Test-Seite.ps1 -Seite 'index.html?test=1&testname=stimme&bericht=1' */
(function () {
    'use strict';
    var AF = window.AF, log = [], schlecht = 0;
    AF.film = true;
    function pruef(text, ok, mehr) { log.push((ok ? 'ok   ' : 'FEHL ') + text + (mehr != null ? ' (' + mehr + ')' : '')); if (!ok) { schlecht++; } }
    function warte(ms) { return new Promise(function (ja) { setTimeout(ja, ms); }); }
    var C = AF.clips, oc = new OfflineAudioContext(1, 44100, 44100), n = 0, sek = 0, kurz = [], leise = [], pegel = [];
    Promise.all(C.b.map(function (datei, nr) {
        return fetch('stimme/' + datei).then(function (r) { return r.arrayBuffer(); }).then(function (b) {
            var ab = 0;
            return Promise.all(C.k[nr].split('|').map(function (k, i) {
                var teil = b.slice(ab, ab + C.n[nr][i]); ab += C.n[nr][i];
                return oc.decodeAudioData(teil).then(function (t) {
                    var d = t.getChannelData(0), q = 0, j; for (j = 0; j < d.length; j++) { q += d[j] * d[j]; }
                    var db = 10 * Math.log10(q / d.length); n++; sek += t.duration; pegel.push(db);
                    if (t.duration < 0.3) { kurz.push(k); } if (db < -30) { leise.push(k + ' ' + db.toFixed(0)); }
                });
            })).then(function () { pruef(datei + ' passt genau zum Verzeichnis', ab === b.byteLength); });
        });
    })).then(function () {
        pegel.sort(function (a, b) { return a - b; });
        pruef('alle Clips lassen sich abspielen', n > 380, n + ' Clips, ' + (sek / 60).toFixed(1) + ' min');
        pruef('kein Clip abgehackt', !kurz.length, kurz.join(', ')); pruef('kein Clip zu leise', !leise.length, leise.join(', '));
        pruef('alle gleich laut', pegel[Math.floor(n * 0.95)] - pegel[Math.floor(n * 0.05)] < 6, pegel[Math.floor(n * 0.05)].toFixed(0) + ' bis ' + pegel[Math.floor(n * 0.95)].toFixed(0) + ' dB');
        // in step: a fake audio output that only notes what starts and when
        var an = [], uhr = { state: 'running', get currentTime() { return performance.now() / 1000; }, decodeAudioData: function (b, ok) { return oc.decodeAudioData(b).then(ok); },
            createBufferSource: function () { return { playbackRate: {}, connect: function () { }, start: function (t) { an.push({ d: this.buffer.duration, t: t }); }, stop: function () { an.push('stop'); } }; } };
        AF.ton.sprache = function () { return { ac: uhr, ziel: null }; };
        AF.stimme.stop();
        AF.stimme.sag('Die Autos sind müde und schlafen jetzt.');
        return warte(500).then(function () {
            pruef('Satz startet sofort', an.length === 1 && AF.stimme.spricht(), an.length);
            AF.stimme.sag('Ein Igel!'); AF.stimme.sag('Ein Hase!'); AF.stimme.sag('Eine Ente!');
            return warte(2900);
        }).then(function () {
            pruef('von mehreren wartenden Sätzen kommt nur der neueste', an.length === 2, an.length);
            an.length = 0; AF.stimme.sag('Rettungshubschrauber, bitte auf dem H landen!', { vorrang: true });
            return warte(300);
        }).then(function () {
            AF.stimme.sag('Alarm!', { vorrang: true });
            return warte(300);
        }).then(function () {
            pruef('Wichtiges fällt ins Wort', an.indexOf('stop') >= 0 && an.filter(function (x) { return x !== 'stop'; }).length === 2);
            AF.stimme.sag('Tatütata! Die Feuerwehr kommt!', { vorrang: true });
            return warte(400);
        });
    }).then(function () {
        pruef('Text aus zwei Sätzen wird aus zwei Clips gesprochen', AF.stimme.ohneClip.length === 0, AF.stimme.ohneClip.join(', '));
        AF.bericht({ fertig: true, ok: !schlecht, log: log, fehler: AF.fehler });
    }).catch(function (e) { AF.bericht({ fertig: true, ok: false, log: log, fehler: [String(e && e.stack || e)] }); });
})();
