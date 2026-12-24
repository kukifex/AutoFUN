/* AutoFUN - t-dauer.js: endurance. Drives every cockpit vehicle for a while with random taps, plays the other games on and
   on, and looks for script errors, invalid numbers and lists that keep growing. &teil=1|2 splits the vehicles.
   Test-Seite.ps1 -Seite 'index.html?test=1&testname=dauer&bericht=1&schnell=1&teil=1' */
(function () {
    'use strict';
    var AF = window.AF, log = [], schlecht = 0, DT = 1 / 20, SEK = +AF.param('sek', '70'), teil = +AF.param('teil', '1');
    AF.film = true;
    var fz = AF.cockpitFahrzeuge(), liste = fz.slice((teil - 1) * 6, teil * 6).map(function (id) { return ['cockpit', id]; }).concat(teil === 1 ? [['stadt', 'park'], ['alarm', 'wache'], ['baukasten', 'bau']] : teil === 2 ? [['waschanlage', 'dreckig'], ['baustelle', '']] : []);
    // teil 3: can a child that only taps about - never drags, never holds - finish every alarm mission?
    if (teil === 3) {
        ['haus', 'huette', 'tonne', 'katze', 'oma', 'drachen', 'ampel', 'enten', 'hund', 'knie', 'pfote', 'steine', 'aeste', 'auto', 'graben'].forEach(function (id) {
            AF.testSzene('alarm', id); var s = AF.jetzt, m = s.m, t = 0;
            while (t < 150 && !m.erledigt) { AF.testTakt(DT); t += DT; if (Math.random() < DT * 1.2) { var x = 60 + Math.random() * (s.w - 120), y = 180 + Math.random() * 780; AF.testZeiger('pointerdown', x, y, 1); AF.testTakt(DT); AF.testTakt(DT); AF.testZeiger('pointerup', x, y, 1); } }
            if (!m.erledigt) { schlecht++; }
            log.push((m.erledigt ? 'ok   ' : 'FEHL ') + 'Einsatz ' + id + ' nur mit Tippen: ' + (m.erledigt ? t.toFixed(0) + ' s' : 'nach 150 s nicht geschafft'));
        });
    }
    var i = 0;
    function groesste(s) { var n = 0, wo = ''; Object.keys(s).forEach(function (k) { if (Array.isArray(s[k]) && s[k].length > n && k !== 'h' && k !== 'punkte') { n = s[k].length; wo = k; } }); return { n: n, wo: wo }; }
    function eine() {
        if (i >= liste.length) { AF.bericht({ fertig: true, ok: !schlecht && !AF.fehler.length, fehler: AF.fehler, log: log }); return; }
        var e = liste[i++], vor = AF.fehler.length;
        AF.testSzene(e[0], e[1]);
        var s = AF.jetzt, t = 0, w = s.w, L = s.L;
        if (e[0] === 'cockpit') { s.autoGas = false; if (L && L.gas) { AF.testZeiger('pointerdown', L.gas.x, L.gas.y, 9); AF.testZeiger('pointerup', L.gas.x, L.gas.y, 9); } }
        while (t < SEK) {
            AF.testTakt(DT); t += DT;
            if (Math.random() < DT * 1.4) {
                var x = 140 + Math.random() * (w - 160), y = Math.random() * 990;
                if (e[0] === 'cockpit' && ((L.garage && AF.abst(x, y, L.garage.x, L.garage.y) < 110) || (L.bremse && Math.abs(x - L.bremse.x) < 90 && y > 780))) { continue; }
                AF.testZeiger('pointerdown', x, y, 1); if (Math.random() < 0.4) { AF.testZeiger('pointermove', x + 200 * (Math.random() - 0.5), y + 200 * (Math.random() - 0.5), 1); AF.testTakt(DT); } AF.testZeiger('pointerup', x, y, 1);
            }
        }
        var g = groesste(s), gut = AF.fehler.length === vor && g.n < 700 && (s.v == null || isFinite(s.v));
        if (!gut) { schlecht++; }
        log.push((gut ? 'ok   ' : 'FEHL ') + e.join(' ') + ': ' + SEK + ' s' + (s.strecke ? ', ' + Math.round(s.strecke) + ' m, zuletzt ' + (s.ereignis ? s.ereignis.typ + ' ' + (s.ereignis.phase || '') : '-') + ' v ' + s.v.toFixed(1) + (s.v < 0.1 && s.ereignis ? ' [d ' + s.ereignis.d.toFixed(1) + ' halt ' + s.ereignis.halt + ' weiter ' + s.weiter + ' bremse ' + s.bremse + ' spur ' + s.camX.toFixed(1) + ' autos ' + (s.autos || []).map(function (a) { return a.d.toFixed(1) + '/' + a.spur.toFixed(1); }).join(' ') + ']' : '') : '') + ', groesste Liste ' + g.wo + ' ' + g.n + (AF.fehler.length > vor ? ' ' + AF.fehler[vor] : ''));
        eine();
    }
    // the events that wait for a lever or button: nobody touches anything - the vehicle must help itself and drive on
    if (teil === 2) {
        [['feuer', 'feuerwehr'], ['tonne', 'muell'], ['haltestelle', 'bus'], ['panne', 'abschlepp'], ['schalung', 'betonmischer'], ['bahnhof', 'lok'], ['heuballen', 'traktor'], ['landen', 'hubschrauber']].forEach(function (e) {
            [false, true].forEach(function (tippt) {
                AF.testSzene('cockpit', e[0]);
                var s = AF.jetzt, o = s.ereignis, t = 0;
                if (e[0] === 'feuer') { o = s.obj.filter(function (q) { return q.typ === 'feuer'; }).pop(); s.ereignis = o; s.spritzt = false; s.v = 0; Object.defineProperty(o, 'phase', { get: function () { return o.staerke > 0 ? undefined : 'fertig'; } }); }
                while (t < 100 && o && o.phase !== 'fertig') { AF.testTakt(DT); t += DT; if (tippt && Math.round(t / DT) % 30 === 0) { AF.testZeiger('pointerdown', s.w * 0.62, 300, 1); AF.testZeiger('pointerup', s.w * 0.62, 300, 1); } }
                var gut = o && o.phase === 'fertig'; if (!gut) { schlecht++; }
                log.push((gut ? 'ok   ' : 'FEHL ') + e[0] + (tippt ? ' durch Antippen' : ' ganz ohne Hilfe des Kindes') + ' geschafft nach ' + t.toFixed(0) + ' s' + (gut ? '' : ' Phase ' + (o && o.phase)));
            });
        });
    }
    eine();
})();
