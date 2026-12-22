/* AutoFUN - fx.js: particles and the shared celebration.
   var t = AF.fx.neu();  t.spritz('wasser', x, y, 12, { vx: 600, vy: -200, streu: 80 });  t.schritt(dt);  t.male(c);
   Types: wasser tropfen rauch dampf staub erde funke stern konfetti blase herz blatt note schaum glitzer
   AF.feier({ x, y, gross: true, fertig: fn })   big: star + confetti + fanfare + praise; small (gross: false): star burst + ding */
(function () {
    'use strict';
    var AF = window.AF, M = AF.mal, FX = AF.fx = {};
    var TAU = Math.PI * 2;
    var KONFETTI = ['#e63946', '#ffd23f', '#4cc9f0', '#2a9d8f', '#f15bb5', '#9b5de5', '#f77f00'];

    var ART = {
        wasser: { dauer: [0.5, 0.9], r: [5, 10], g: 900, farbe: ['#4cc9f0', '#90e0ef', '#48cae4'] },
        tropfen: { dauer: [0.6, 1.2], r: [4, 7], g: 1200, farbe: ['#90e0ef'] },
        rauch: { dauer: [1.4, 2.4], r: [18, 34], g: -60, wachs: 40, farbe: ['#6c757d', '#868e96', '#adb5bd'], alpha: 0.55 },
        dampf: { dauer: [0.9, 1.6], r: [16, 28], g: -80, wachs: 50, farbe: ['#ffffff', '#f1f3f5'], alpha: 0.75 },
        staub: { dauer: [0.7, 1.3], r: [14, 26], g: -20, wachs: 45, farbe: ['#c9a27c', '#b08968', '#d6ccc2'], alpha: 0.6 },
        erde: { dauer: [0.8, 1.4], r: [6, 13], g: 1100, farbe: ['#8d5524', '#6f4518', '#a0673a'] },
        funke: { dauer: [0.3, 0.7], r: [3, 6], g: 500, farbe: ['#ffd23f', '#f77f00', '#fff3b0'] },
        stern: { dauer: [0.6, 1.0], r: [12, 22], g: 200, farbe: ['#ffd23f', '#fff3b0', '#ffe066'] },
        konfetti: { dauer: [1.6, 2.6], r: [7, 12], g: 380, farbe: KONFETTI, flatter: true },
        blase: { dauer: [1.2, 2.4], r: [10, 26], g: -90, farbe: ['#ffffff'], wackel: true },
        herz: { dauer: [1.0, 1.6], r: [14, 22], g: -160, farbe: ['#f15bb5', '#e63946'] },
        blatt: { dauer: [1.6, 2.6], r: [10, 15], g: 120, farbe: ['#6cc551', '#f4a261', '#e9c46a'], flatter: true },
        note: { dauer: [1.2, 1.8], r: [14, 20], g: -120, farbe: ['#9b5de5', '#4cc9f0', '#f15bb5'], wackel: true },
        schaum: { dauer: [0.8, 1.4], r: [10, 22], g: 60, farbe: ['#ffffff', '#e0f7ff'], alpha: 0.95 },
        glitzer: { dauer: [0.5, 1.0], r: [8, 16], g: 0, farbe: ['#ffffff', '#fff3b0'] }
    };

    FX.neu = function () {
        var teile = [];
        var sys = {
            teile: teile,
            // o: vx, vy (base velocity), streu (random spread of velocity), r (size factor), farbe, dauer (factor), max
            spritz: function (typ, x, y, n, o) {
                var a = ART[typ]; if (!a) { AF.fehl('Unbekannter Effekt ' + typ); return; }
                o = o || {};
                var streu = o.streu != null ? o.streu : 120, i;
                for (i = 0; i < n; i++) {
                    if (teile.length > (o.max || 450)) { teile.shift(); }
                    var dauer = AF.zz(a.dauer[0], a.dauer[1]) * (o.dauer || 1);
                    teile.push({
                        typ: typ, x: x + AF.zz(-1, 1) * (o.flaeche || 0), y: y + AF.zz(-1, 1) * (o.flaeche || 0),
                        vx: (o.vx || 0) + AF.zz(-1, 1) * streu, vy: (o.vy || 0) + AF.zz(-1, 1) * streu,
                        r: AF.zz(a.r[0], a.r[1]) * (o.r || 1), t: 0, dauer: dauer,
                        farbe: o.farbe || AF.wahl(a.farbe), dreh: Math.random() * TAU, vdreh: AF.zz(-6, 6),
                        g: o.g != null ? o.g : a.g, ph: Math.random() * TAU
                    });
                }
            },
            schritt: function (dt) {
                for (var i = teile.length - 1; i >= 0; i--) {
                    var p = teile[i];
                    p.t += dt;
                    if (p.t >= p.dauer) { teile.splice(i, 1); continue; }
                    var a = ART[p.typ];
                    p.vy += p.g * dt;
                    if (a.flatter) { p.vx *= 1 - 1.5 * dt; p.vy = Math.min(p.vy, 160); p.x += Math.sin(p.t * 5 + p.ph) * 60 * dt; }
                    if (a.wackel) { p.x += Math.sin(p.t * 4 + p.ph) * 40 * dt; p.vx *= 1 - 1.2 * dt; }
                    if (a.wachs) { p.r += a.wachs * dt; p.vx *= 1 - 1.5 * dt; }
                    p.x += p.vx * dt; p.y += p.vy * dt; p.dreh += p.vdreh * dt;
                }
            },
            male: function (c) {
                for (var i = 0; i < teile.length; i++) {
                    var p = teile[i], a = ART[p.typ], k = p.t / p.dauer, alpha = (a.alpha || 1) * (k > 0.7 ? (1 - k) / 0.3 : 1);
                    c.globalAlpha = Math.max(0, alpha);
                    switch (p.typ) {
                    case 'wasser': case 'tropfen':
                        c.fillStyle = p.farbe;
                        c.beginPath(); c.ellipse(p.x, p.y, p.r * 0.8, p.r * 1.2, Math.atan2(p.vy, p.vx) + Math.PI / 2, 0, TAU); c.fill(); break;
                    case 'rauch': case 'dampf': case 'staub': case 'schaum':
                        c.fillStyle = p.farbe; c.beginPath(); c.arc(p.x, p.y, p.r, 0, TAU); c.fill(); break;
                    case 'erde': case 'funke':
                        c.fillStyle = p.farbe; c.beginPath(); c.arc(p.x, p.y, p.r, 0, TAU); c.fill(); break;
                    case 'stern':
                        M.stern(c, p.x, p.y, p.r * (1 - k * 0.4), p.farbe, 0, 5, 0.5, p.dreh); break;
                    case 'glitzer':
                        M.stern(c, p.x, p.y, p.r * Math.sin(k * Math.PI), p.farbe, 0, 4, 0.25, 0); break;
                    case 'konfetti': case 'blatt':
                        c.save(); c.translate(p.x, p.y); c.rotate(p.dreh); c.fillStyle = p.farbe;
                        if (p.typ === 'blatt') { c.beginPath(); c.ellipse(0, 0, p.r, p.r * 0.5, 0, 0, TAU); c.fill(); }
                        else { c.fillRect(-p.r / 2, -p.r / 4 * Math.abs(Math.cos(p.t * 6 + p.ph)) - 1, p.r, p.r / 2 * Math.abs(Math.cos(p.t * 6 + p.ph)) + 2); }
                        c.restore(); break;
                    case 'blase':
                        c.beginPath(); c.arc(p.x, p.y, p.r, 0, TAU); c.fillStyle = 'rgba(200,240,255,.25)'; c.fill();
                        c.lineWidth = 2.5; c.strokeStyle = 'rgba(255,255,255,.9)'; c.stroke();
                        c.beginPath(); c.arc(p.x - p.r * 0.35, p.y - p.r * 0.35, p.r * 0.22, 0, TAU); c.fillStyle = '#fff'; c.fill(); break;
                    case 'herz':
                        M.herz(c, p.x, p.y, p.r, p.farbe, 0); break;
                    case 'note':
                        c.save(); c.translate(p.x, p.y); M.icon(c, 'note', 0, 0, p.r, p.farbe); c.restore(); break;
                    }
                }
                c.globalAlpha = 1;
            },
            anzahl: function () { return teile.length; },
            leer: function () { teile.length = 0; }
        };
        return sys;
    };

    // ---- celebration (drawn by the kernel above the scene) ----
    FX.feier = AF.feier = function (o) {
        o = o || {};
        var w = AF.welt(), gross = o.gross !== false;
        var x = o.x != null ? o.x : w.w / 2, y = o.y != null ? o.y : w.h * 0.42;
        var teile = FX.neu();
        if (gross) {
            var i;
            for (i = 0; i < 14; i++) { teile.spritz('konfetti', AF.zz(0, w.w), AF.zz(-120, -20), 6, { vy: AF.zz(100, 300), streu: 120 }); }
            teile.spritz('stern', x, y, 18, { streu: 650, g: 300 });
            if (AF.ton) { AF.ton.spiel('jubel'); }
            if (AF.stimme && o.lob !== false) { AF.stimme.lob(); }
        } else {
            teile.spritz('stern', x, y, 10, { streu: 380, g: 250, r: 0.8 });
            if (AF.ton) { AF.ton.spiel('erfolg'); }
        }
        var dauer = gross ? 2.6 : 1.1;
        return AF.ueber({
            dauer: dauer,
            fertig: o.fertig,
            male: function (c, t) {
                teile.schritt(Math.min(0.05, t - (this._t || 0))); this._t = t;
                if (gross) {
                    var k = AF.klemm(t / 0.5, 0, 1), weg = t > dauer - 0.5 ? AF.klemm((dauer - t) / 0.5, 0, 1) : 1;
                    var r = 150 * AF.ease.feder(k) * weg;
                    if (r > 1) {
                        c.save(); c.translate(x, y); c.rotate(t * 0.8);
                        c.fillStyle = 'rgba(255,230,120,.35)';
                        for (var j = 0; j < 12; j++) { c.rotate(TAU / 12); c.beginPath(); c.moveTo(-r * 0.18, 0); c.lineTo(0, -r * 2.4); c.lineTo(r * 0.18, 0); c.fill(); }
                        c.restore();
                        M.stern(c, x, y + 8, r, '#f4a300', 0, 5, 0.5, Math.sin(t * 3) * 0.12);
                        M.stern(c, x, y, r, '#ffd23f', 8, 5, 0.5, Math.sin(t * 3) * 0.12);
                        M.kreis(c, x - r * 0.18, y - r * 0.08, r * 0.07, M.LINIE, 0);
                        M.kreis(c, x + r * 0.18, y - r * 0.08, r * 0.07, M.LINIE, 0);
                        c.beginPath(); c.arc(x, y + r * 0.05, r * 0.2, 0.15 * Math.PI, 0.85 * Math.PI); c.lineWidth = r * 0.05; c.strokeStyle = M.LINIE; c.stroke();
                    }
                }
                teile.male(c);
            }
        });
    };
})();
