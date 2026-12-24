/* AutoFUN - start.js: the start screen. Six big tiles (games register theirs with def.kachel.platz 1..6; empty places
   stay grey), the logo, little vehicles on a road, and the hidden parent corner (hold the gear for 3 seconds). */
(function () {
    'use strict';
    var AF = window.AF, M = AF.mal;
    var TAU = Math.PI * 2;
    var OBEN = 196, UNTEN = 978, LUECKE = 26, RAND = 34;
    var BUCHSTABEN = [['A', '#e63946'], ['u', '#f77f00'], ['t', '#ffc300'], ['o', '#2a9d8f'], ['F', '#1d4ed8'], ['U', '#9b5de5'], ['N', '#f15bb5']];

    function kacheln(s) {
        var w = s.w, kw = (w - 2 * RAND - 2 * LUECKE) / 3, kh = (UNTEN - OBEN - LUECKE) / 2, liste = [], i;
        var nachPlatz = {};
        Object.keys(AF.spiele).forEach(function (id) { var d = AF.spiele[id]; if (d.kachel && d.kachel.platz) { nachPlatz[d.kachel.platz] = d; } });
        for (i = 0; i < 6; i++) {
            var sp = i % 3, ze = Math.floor(i / 3);
            liste.push({ platz: i + 1, x: RAND + sp * (kw + LUECKE), y: OBEN + ze * (kh + LUECKE), w: kw, h: kh, def: nachPlatz[i + 1] || null });
        }
        return liste;
    }
    function treffer(k, p) { return p.x >= k.x && p.x <= k.x + k.w && p.y >= k.y && p.y <= k.y + k.h; }

    AF.spiel('start', {
        start: function (s) {
            s.kacheln = kacheln(s);
            s.druck = {};              // pointer id -> tile
            s.wackel = {};             // platz -> time of the last wobble
            s.springen = -10;          // logo jump time
            s.fahrt = [                // little vehicles on the road under the logo
                { typ: 'feuerwehr', x: -200, v: 140, z: { licht: 0 } },
                { typ: 'bagger', x: 500, v: 70, z: {} },
                { typ: 'polizei', x: 1100, v: 180, z: { licht: 0 } },
                { typ: 'kipper', x: 1700, v: 110, z: { ladung: 1 } }
            ];
            s.zahn = { halten: -1 };
            s.fx = AF.fx.neu();
            s.naechsterWackel = 2.5;
        },
        groesse: function (s) { s.kacheln = kacheln(s); },
        schritt: function (s, dt) {
            s.fahrt.forEach(function (f) {
                f.x += f.v * dt;
                if (f.x > s.w + 160) { f.x = -160 - Math.random() * 300; }
                f.z.rad = (f.z.rad || 0) + f.v * dt / 12;
                if (f.z.licht != null) { f.z.licht = s.t; }
                if (f.typ === 'bagger') { f.z.arm1 = 0.6 + Math.sin(s.t * 1.2) * 0.25; f.z.arm2 = 1.9 + Math.sin(s.t * 1.2 + 1) * 0.4; }
            });
            if (s.t > s.naechsterWackel) {        // invite: one tile wobbles now and then
                s.naechsterWackel = s.t + 3.2;
                var frei = s.kacheln.filter(function (k) { return k.def; });
                if (frei.length) { s.wackel[AF.wahl(frei).platz] = s.t; }
            }
            if (s.zahn.halten >= 0) {
                s.zahn.halten += dt;
                if (s.zahn.halten >= 3) { s.zahn.halten = -1; oeffneEltern(); }
            }
            s.fx.schritt(dt);
        },
        male: function (s, c) {
            var w = s.w, t = s.t;
            M.himmel(c, w, AF.H, 0);
            M.wolke(c, (t * 12) % (w + 300) - 150, 70, 0.7, 0.9);
            M.wolke(c, (t * 8 + w * 0.6) % (w + 300) - 150, 120, 0.5, 0.8);
            M.sonne(c, 90, 80, 44, t);
            // road under the logo
            c.fillStyle = M.F.gras; c.fillRect(0, 150, w, AF.H);
            M.strasse(c, 0, w, 150, 34, -t * 60);
            s.fahrt.forEach(function (f) { AF.fz.male(c, f.typ, f.x, 180, 0.21, f.z); });
            // logo
            var gesamt = 0, groesse = 92;
            c.font = '900 ' + groesse + 'px "Arial Rounded MT Bold", "Trebuchet MS", system-ui, sans-serif';
            var breiten = BUCHSTABEN.map(function (b) { return c.measureText(b[0]).width + 4; });
            breiten.forEach(function (b) { gesamt += b; });
            var x = w / 2 - gesamt / 2;
            BUCHSTABEN.forEach(function (b, i) {
                var sprung = Math.max(0, Math.sin(AF.klemm((t - s.springen - i * 0.06) / 0.45, 0, 1) * Math.PI)) * 40;
                var y = 78 + Math.sin(t * 2.2 + i * 0.7) * 5 - sprung;
                c.save(); c.translate(x + breiten[i] / 2, y); c.rotate(Math.sin(t * 1.8 + i) * 0.06);
                M.text(c, b[0], 0, 4, groesse, M.LINIE);
                M.text(c, b[0], 0, 0, groesse, b[1], 10);
                M.text(c, b[0], 0, 0, groesse, b[1]);
                c.restore();
                x += breiten[i];
            });
            // tiles
            s.kacheln.forEach(function (k) { maleKachel(s, c, k); });
            // parent corner: small gear, ring fills while held
            var gx = w - 52, gy = 54;
            c.save(); c.globalAlpha = 0.45; zahnrad(c, gx, gy, 20); c.restore();
            if (s.zahn.halten > 0) {
                c.beginPath(); c.arc(gx, gy, 32, -Math.PI / 2, -Math.PI / 2 + TAU * s.zahn.halten / 3);
                c.lineWidth = 7; c.strokeStyle = '#fff'; c.stroke();
            }
            s.fx.male(c);
        },
        runter: function (s, p) {
            if (AF.abst(p.x, p.y, s.w - 52, 54) < 48) { s.zahn.halten = 0; s.zahn.id = p.id; return; }
            if (p.y < 145) { s.springen = s.t; AF.ton.spiel('boing'); s.fx.spritz('stern', p.x, p.y, 8, { streu: 300 }); return; }
            if (p.y < 196) {               // a little vehicle on the road
                s.fahrt.forEach(function (f) {
                    if (Math.abs(p.x - f.x) < 70) {
                        if (f.typ === 'feuerwehr') { AF.ton.spiel('glocke', { n: 6 }); } else if (f.typ === 'polizei') { AF.ton.spiel('pfiff'); } else { AF.ton.spiel('hupe', { art: f.typ === 'bagger' ? 'bagger' : 'lkw' }); }
                        f.v *= 1.6; setTimeout(function () { f.v /= 1.6; }, 1200);
                    }
                });
                return;
            }
            var k = s.kacheln.filter(function (q) { return treffer(q, p); })[0];
            if (!k) { return; }
            s.druck[p.id] = k;
            k.gedrueckt = s.t;
            if (k.def) {
                AF.ton.spiel('tipp');
                if (k.def.name) { AF.stimme.sag(k.def.name, { vorrang: true }); }
            } else {
                AF.ton.spiel('falsch');
                s.wackel[k.platz] = s.t;
            }
        },
        hoch: function (s, p) {
            if (s.zahn.id === p.id) { s.zahn.halten = -1; s.zahn.id = null; }
            var k = s.druck[p.id];
            delete s.druck[p.id];
            if (!k) { return; }
            k.gedrueckt = null;
            if (k.def && treffer(k, p)) {
                s.fx.spritz('stern', p.x, p.y, 14, { streu: 420 });
                AF.geh(k.def.id, { x: k.x + k.w / 2, y: k.y + k.h / 2 });
            }
        }
    });

    function maleKachel(s, c, k) {
        var t = s.t, druck = k.gedrueckt != null ? 0.95 : 1;
        var wack = s.wackel[k.platz] != null ? Math.max(0, 1 - (t - s.wackel[k.platz]) / 0.8) : 0;
        var dreh = Math.sin((t - (s.wackel[k.platz] || 0)) * 22) * 0.035 * wack;
        c.save();
        c.translate(k.x + k.w / 2, k.y + k.h / 2); c.rotate(dreh); c.scale(druck, druck); c.translate(-k.w / 2, -k.h / 2);
        // shadow and frame
        M.rr(c, 4, 10, k.w, k.h, 34); c.fillStyle = 'rgba(0,0,0,.22)'; c.fill();
        if (k.def) {
            var farbe = (k.def.kachel && k.def.kachel.farbe) || '#4cc9f0';
            M.box(c, 0, 0, k.w, k.h, 34, farbe, 7);
            c.save(); M.rr(c, 10, 10, k.w - 20, k.h - 20, 26); c.clip();
            c.translate(10, 10);
            try {
                if (k.def.kachel && k.def.kachel.male) { k.def.kachel.male(c, k.w - 20, k.h - 20, t); }
                else { M.himmel(c, k.w, k.h, 0); AF.fz.male(c, 'auto', (k.w - 20) / 2, k.h - 60, 0.6, {}); }
            } catch (e) { AF.fehl(e, k.def.id + '.kachel'); }
            c.restore();
            M.rr(c, 10, 10, k.w - 20, k.h - 20, 26); c.lineWidth = 5; c.strokeStyle = M.LINIE; c.stroke();
            // glossy edge
            M.rr(c, 0, 0, k.w, k.h, 34); c.lineWidth = 7; c.strokeStyle = M.LINIE; c.stroke();
        } else {
            M.box(c, 0, 0, k.w, k.h, 34, '#c4c9d0', 7);
            M.rr(c, 14, 14, k.w - 28, k.h - 28, 24); c.setLineDash([18, 14]); c.lineWidth = 5; c.strokeStyle = '#a3aab4'; c.stroke(); c.setLineDash([]);
            // traffic cone: "coming soon"
            var cx = k.w / 2, cy = k.h / 2 + 60;
            c.save(); c.globalAlpha = 0.55;
            M.box(c, cx - 62, cy - 8, 124, 18, 6, '#8d939c', 5);
            M.poly(c, [cx - 44, cy - 8, cx - 12, cy - 140, cx + 12, cy - 140, cx + 44, cy - 8], '#9aa1ab', 5);
            c.fillStyle = '#dde1e6'; c.fillRect(cx - 30, cy - 70, 60, 18); c.fillRect(cx - 20, cy - 112, 40, 14);
            c.restore();
        }
        c.restore();
    }

    AF.zahnrad = zahnrad;
    function zahnrad(c, x, y, r) {
        c.save(); c.translate(x, y); c.fillStyle = '#fff';
        for (var i = 0; i < 8; i++) { c.rotate(TAU / 8); c.fillRect(-r * 0.22, -r * 1.3, r * 0.44, r * 0.6); }
        c.beginPath(); c.arc(0, 0, r, 0, TAU); c.arc(0, 0, r * 0.45, 0, TAU, true); c.fill();      // ring: the inner circle winds the other way
        c.restore();
    }

    // ---- parent settings (German text: parents read it) ----
    function oeffneEltern() {
        var box = document.getElementById('eltern');
        if (!box) { return; }
        AF.ton.spiel('ding');
        document.getElementById('e-ton').checked = !!AF.einst.ton;
        document.getElementById('e-stimme').checked = !!AF.einst.stimme;
        document.getElementById('e-qualitaet').value = AF.einst.qualitaet || 'auto';
        document.getElementById('e-feierabend').value = String(AF.einst.feierabend || 0);
        document.getElementById('e-mehr').hidden = !AF.feierabend.vorbei();
        document.getElementById('e-version').textContent = 'Fassung ' + (window.FRISCH && FRISCH.zustand !== 'aus' ? FRISCH.text() : AF.VERSION);
        box.hidden = false;
    }
    function schliesseEltern() {
        AF.einst.ton = document.getElementById('e-ton').checked;
        AF.einst.stimme = document.getElementById('e-stimme').checked;
        var q = document.getElementById('e-qualitaet').value, alt = AF.einst.qualitaet;
        AF.einst.qualitaet = q;
        AF.einst.feierabend = +document.getElementById('e-feierabend').value || 0;
        AF.merk('einst', AF.einst);
        AF.ton.an(AF.einst.ton);
        if (!AF.einst.stimme) { AF.stimme.stop(); }
        if (q !== alt) { AF.merk('autodpr', 2); window.dispatchEvent(new Event('resize')); }
        document.getElementById('eltern').hidden = true;
        if (AF.jetzt.id === 'feierabend' && !AF.feierabend.vorbei()) { AF.geh('start'); }
    }
    AF.schliesseEltern = schliesseEltern;
    AF.an('eltern', oeffneEltern);
    AF.an('bereit', function () {
        var zu = document.getElementById('e-zu');
        if (zu) { zu.addEventListener('click', schliesseEltern); }
        document.getElementById('e-mehr').addEventListener('click', function () { AF.feierabend.verlaengern(10); schliesseEltern(); });
        if (AF.param('eltern') === '1') { oeffneEltern(); }      // for screenshots
        var neu = document.getElementById('e-neu');
        if (neu) { neu.addEventListener('click', function () { location.reload(); }); }
    });
})();
