/* AutoFUN - feierabend.js: a gentle end of the playing time, set by the parents (off by default; parent settings).
   Counts the time someone really plays (a touch within the last minute) per day. When the time is up the child may finish:
   the app changes to the night scene on the way back to the start screen, or 2 minutes later at the latest. Nothing is
   taken away in the middle of a tap, no warning tones, no countdown. At night the vehicles sleep in the garage; the
   parents open the settings there with the same gear (hold 3 s) and can add 10 minutes. */
(function () {
    'use strict';
    var AF = window.AF, M = AF.mal, F = AF.feierabend = {};
    var GNADE = 120, letzte = 0, angesagt = false;
    function heute() { var d = new Date(); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); }
    function stand() { var s = AF.lies('gespielt', null); return s && s.tag === heute() ? s : { tag: heute(), sek: 0, extra: 0 }; }
    F.grenze = function () { return (+AF.einst.feierabend || 0) * 60; };
    F.rest = function () { var g = F.grenze(); if (!g) { return Infinity; } var s = stand(); return g + s.extra * 60 - s.sek; };
    F.vorbei = function () { return F.rest() <= 0; };
    F.verlaengern = function (min) { var s = stand(); s.sek = Math.min(s.sek, F.grenze() + s.extra * 60); s.extra += min; AF.merk('gespielt', s); angesagt = false; };
    window.addEventListener('pointerdown', function () { letzte = Date.now(); }, true);
    F.takt = function () {          // every 5 s
        if (!F.grenze() || document.hidden || !AF.jetzt || AF.jetzt.id === 'feierabend' || Date.now() - letzte > 60000) { return; }
        var s = stand(); s.sek += 5; AF.merk('gespielt', s);
        var r = F.rest();
        if (r <= 0 && !angesagt) { angesagt = true; AF.stimme.sag('Gleich ist Feierabend. Das machst du noch fertig!'); }
        if (r <= -GNADE || (r <= 0 && AF.jetzt.id === 'start')) { AF.geh('feierabend'); }
    };
    setInterval(F.takt, 5000);
    // which scene really opens: asked by the kernel
    F.statt = function (id) { return id === 'start' && F.vorbei() ? 'feierabend' : id; };

    var REIHE = [['feuerwehr', 0.62], ['polizei', 0.78], ['bagger', 0.56], ['kranken', 0.7]];
    AF.spiel('feierabend', {
        start: function (s) {
            s.fx = AF.fx.neu(); s.stups = {}; s.zahn = -1; s.naechsteZ = 1;
            s.lied = AF.ton.schleife('musik', { stueck: 4, laut: 0.6 });
            setTimeout(function () { if (!s.aus) { AF.stimme.sag('Die Autos sind müde und schlafen jetzt. Gute Nacht! Bis morgen!', { tempo: 0.9 }); } }, 900);
        },
        schritt: function (s, dt) {
            if (s.zahn >= 0) { s.zahn += dt; if (s.zahn > 3) { s.zahn = -1; AF.melde('eltern'); } }
            if (s.lied && s.t > 40) { s.lied.stop(3); s.lied = null; }
            s.fx.schritt(dt);
        },
        male: function (s, c) {
            var w = s.w, t = s.t, i, b = w / REIHE.length;
            M.himmel(c, w, AF.H, 1); M.sterne(c, w, 420, t, 1); M.mond(c, w - 300, 150, 62);
            M.huegel(c, 0, w, 560, 70, '#1d3a4a', 0.4, 2);
            c.fillStyle = '#26384f'; c.fillRect(0, 640, w, 360);
            for (i = 0; i < REIHE.length; i++) {          // four garages with a warm night light
                var x = i * b, st = s.stups[i] != null ? t - s.stups[i] : 9, hub = st < 0.6 ? Math.sin(st / 0.6 * Math.PI) * 14 : 0;
                M.box(c, x + 12, 390, b - 24, 420, 26, '#3a3f63', 7);
                M.poly(c, [x, 400, x + b / 2, 300, x + b, 400], '#565b8a', 7);
                M.box(c, x + 34, 440, b - 68, 366, 12, st < 1.2 ? '#6d5c57' : '#4b4458', 5);
                c.save(); c.beginPath(); c.rect(x + 36, 442, b - 72, 362); c.clip();
                AF.fz.male(c, REIHE[i][0], x + b / 2 - (REIHE[i][0] === 'bagger' ? 34 : 0), 790 - hub, REIHE[i][1], { fahrer: false, arm1: 0.95, arm2: 2.5, federn: Math.sin(t * 1.4 + i) * 1.6 });
                c.fillStyle = 'rgba(16,20,56,' + (st < 1.2 ? 0.2 : 0.42) + ')'; c.fillRect(x, 440, b, 380);
                c.restore();
                for (var z = 0; z < 3; z++) {             // z z z
                    var k = ((t * 0.28 + i * 0.27 + z / 3) % 1);
                    c.globalAlpha = Math.sin(k * Math.PI) * 0.9;
                    M.text(c, 'z', x + b * 0.62 + k * 60 + Math.sin(k * 7) * 9, 560 - k * 170, 34 + k * 40, '#cfe3ff');
                    c.globalAlpha = 1;
                }
            }
            c.save(); c.globalAlpha = 0.4; AF.zahnrad(c, w - 52, 54, 20); c.restore();
            if (s.zahn > 0) { c.beginPath(); c.arc(w - 52, 54, 32, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * s.zahn / 3); c.lineWidth = 7; c.strokeStyle = '#fff'; c.stroke(); }
            s.fx.male(c);
        },
        runter: function (s, p) {
            if (AF.abst(p.x, p.y, s.w - 52, 54) < 50) { s.zahn = 0; s.zid = p.id; return; }
            var i = Math.floor(p.x / (s.w / REIHE.length));
            if (p.y > 300 && p.y < 820) { s.stups[i] = s.t; AF.ton.spiel('ding', { f: [523, 587, 659, 784][i] || 523, laut: 0.4 }); s.fx.spritz('herz', p.x, p.y - 40, 2, { streu: 40 }); }
            else { AF.ton.spiel('stern', { laut: 0.35 }); s.fx.spritz('glitzer', p.x, p.y, 5, { streu: 60 }); }
        },
        hoch: function (s, p) { if (s.zid === p.id) { s.zahn = -1; } }
    });
})();
