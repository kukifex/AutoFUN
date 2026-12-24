/* AutoFUN - t-last.js: how expensive is a picture? Counts canvas calls per picture and measures the time for step + draw
   in this browser (software drawing: compare scenes with each other, not with the tablet). Test-Seite.ps1
   -Seite 'index.html?test=1&testname=last&bericht=1&dpr=2' -Breite 1194 -Hoehe 834 */
(function () {
    'use strict';
    var AF = window.AF, P = CanvasRenderingContext2D.prototype, z = {};
    AF.film = true;
    ['fill', 'stroke', 'fillRect', 'drawImage', 'clip', 'createLinearGradient', 'createRadialGradient', 'fillText', 'strokeText', 'getImageData', 'save'].forEach(function (n) {
        var alt = P[n]; P[n] = function () { z[n] = (z[n] || 0) + 1; return alt.apply(this, arguments); };
    });
    var szenen = AF.param('szenen', 'start:;alarm:wache;alarm:haus;alarm:ampel;alarm:hund;cockpit:garage;cockpit:feuerwehr;cockpit:polizei;cockpit:hubschrauber;cockpit:lok;cockpit:regen;waschanlage:dreckig;waschanlage:schaum;waschanlage:lack;stadt:feuerwache;stadt:park;stadt:baustelle;stadt:nacht;baustelle:;baukasten:bau;baukasten:farbe;baukasten:alles;baukasten:stadt;baukasten:meer;baukasten:suess').split(';');
    var log = [], i = 0;
    function eine() {
        if (i >= szenen.length) { AF.bericht({ fertig: true, ok: !AF.fehler.length, fehler: AF.fehler, log: log }); return; }
        var p = szenen[i++].split(':');
        AF.testSzene(p[0], p[1] || '');
        var k; for (k = 0; k < 45; k++) { AF.testBild(1 / 60); }
        AF.leinwand().getContext('2d').getImageData(0, 0, 1, 1);
        z = {};
        var t0 = performance.now(), N = 30, schritt = 0;
        for (k = 0; k < N; k++) { AF.testBild(1 / 60); }
        schritt = performance.now() - t0;
        var ops = {}; Object.keys(z).forEach(function (n) { ops[n] = Math.round(z[n] / N); });
        AF.leinwand().getContext('2d').getImageData(0, 0, 1, 1);
        log.push(szenen[i - 1] + ' js ' + (schritt / N).toFixed(1) + ' ms, gesamt ' + ((performance.now() - t0) / N).toFixed(1) + ' ms ' + JSON.stringify(ops));
        setTimeout(eine, 30);
    }
    setTimeout(eine, 300);
})();
