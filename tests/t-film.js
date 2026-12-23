/* AutoFUN - t-film.js: a film strip of any scene, to judge MOVEMENT (a screenshot shows one moment only).
   The film advances the app itself in even steps of 1/30 s, so every picture is at an exact time.
     Shot.ps1 -Seite 'index.html?test=1&testname=film&spiel=alarm&demo=katze&ab=0&alle=0.5&bilder=16&tun=1:tipp:700,500;2:zieh:700,500,700,200'
   ab = seconds before the first picture, alle = seconds between two pictures, bilder = number (default 16), spalten = 4,
   tun = touches: <second>:tipp:<x,y> | <second>:halt:<x,y,seconds> | <second>:zieh:<x0,y0,x1,y1[,seconds]>   (world units, height 1000)
   Give Shot.ps1 -WarteMs = film length in ms * 1.5 + 3000. */
(function () {
    'use strict';
    var AF = window.AF;
    AF.film = true;
    var ab = +AF.param('ab', '0'), alle = +AF.param('alle', '0.5'), zahl = +AF.param('bilder', '16'), sp = +AF.param('spalten', '4');
    var DT = 1 / 30, t = 0, n = 0, offen = [];
    AF.param('tun', '').split(';').forEach(function (z) {
        var p = z.split(':'); if (p.length < 3) { return; }
        var k = p[2].split(',').map(Number);
        if (p[1] === 'tipp') { offen.push({ t: +p[0], art: 'pointerdown', x: k[0], y: k[1] }, { t: +p[0] + 0.1, art: 'pointerup', x: k[0], y: k[1] }); }
        if (p[1] === 'halt') { offen.push({ t: +p[0], art: 'pointerdown', x: k[0], y: k[1] }, { t: +p[0] + k[2], art: 'pointerup', x: k[0], y: k[1] }); }
        if (p[1] === 'zieh') {
            var d = k[4] || 0.6, i; offen.push({ t: +p[0], art: 'pointerdown', x: k[0], y: k[1] });
            for (i = 1; i <= 12; i++) { offen.push({ t: +p[0] + d * i / 12, art: 'pointermove', x: k[0] + (k[2] - k[0]) * i / 12, y: k[1] + (k[3] - k[1]) * i / 12 }); }
            offen.push({ t: +p[0] + d + 0.02, art: 'pointerup', x: k[2], y: k[3] });
        }
    });
    offen.sort(function (a, b) { return a.t - b.t; });
    var blatt = document.createElement('canvas');
    blatt.width = window.innerWidth; blatt.height = window.innerHeight;
    blatt.style.cssText = 'position:fixed;left:0;top:0;z-index:98';
    var c = blatt.getContext('2d'), zeilen = Math.ceil(zahl / sp), bw = blatt.width / sp, bh = blatt.height / zeilen, finger = [];
    function knips() {
        var cv = AF.leinwand(), k = Math.min(bw / cv.width, bh / cv.height), x = (n % sp) * bw, y = Math.floor(n / sp) * bh;
        c.drawImage(cv, x, y, cv.width * k, cv.height * k);
        finger.forEach(function (f) { var s = cv.height * k / 1000; c.beginPath(); c.arc(x + f.x * s, y + f.y * s, 7, 0, 7); c.fillStyle = 'rgba(255,0,200,.7)'; c.fill(); });
        c.fillStyle = 'rgba(0,0,0,.7)'; c.fillRect(x + 2, y + 2, 46, 16); c.fillStyle = '#fff'; c.font = '12px sans-serif'; c.fillText(t.toFixed(1) + ' s', x + 6, y + 14);
        n++; finger = [];
    }
    function runde() {
        while (offen.length && offen[0].t <= t) { var e = offen.shift(); AF.testZeiger(e.art, e.x, e.y, 1); finger.push(e); }
        AF.testBild(DT); t += DT;
        if (t >= ab + n * alle) { knips(); }
        if (n < zahl) { setTimeout(runde, DT * 1000); } else { document.body.appendChild(blatt); AF.bericht({ fertig: true, ok: !AF.fehler.length, fehler: AF.fehler }); }
    }
    runde();
})();
