/* AutoFUN - t-ruhe.js: nothing drones while a vehicle stands (complaint of 2026-12-24). A recorder takes the place of
   AF.ton.schleife; every game is brought to a standstill and all running loops are looked at: engines must have gas <= 0.2
   (silent, see ton.js), rotor and train wheels must be (nearly) off. A driving vehicle must still be heard.
   Test-Seite.ps1 -Seite 'index.html?test=1&testname=ruhe&bericht=1&schnell=1' */
(function () {
    'use strict';
    var AF = window.AF, log = [], schlecht = 0, DT = 1 / 30, laeuft = [];
    AF.film = true;
    AF.ton.schleife = function (name, o) {
        var h = { name: name, laeuft: true, gas: (o && o.gas) || 0, laut: 1, setze: function (n, w) { if (n === 'gas') { h.gas = w; } if (n === 'laut') { h.laut = w; } }, stop: function () { h.laeuft = false; } };
        laeuft.push(h); return h;
    };
    AF.ton.allesStop = function () { laeuft.forEach(function (h) { h.laeuft = false; }); };
    function laut() { return laeuft.filter(function (h) { return h.laeuft && (h.name === 'motor' ? h.gas > 0.2 : (h.name === 'hubschrauber' || h.name === 'zug') && h.laut > 0.36); }).map(function (h) { return h.name + ' gas ' + h.gas.toFixed(2) + ' laut ' + h.laut; }); }
    function pruef(text, ok, mehr) { log.push((ok ? 'ok   ' : 'FEHL ') + text + (mehr ? ' (' + mehr + ')' : '')); if (!ok) { schlecht++; } }
    function lauf(sek, bis) { for (var t = 0; t < sek; t += DT) { AF.testTakt(DT); if (bis && bis()) { return true; } } return !bis; }
    function szene(id, demo) { laeuft = []; AF.testSzene(id, demo); return AF.jetzt; }
    try {
        AF.cockpitFahrzeuge().forEach(function (id) {
            var s = szene('cockpit', id), flug = id === 'hubschrauber';
            s.autoGas = true; s.obj = []; lauf(3); pruef('Cockpit ' + id + ': beim Fahren zu hören', id === 'lok' || laut().length > 0, 'v ' + s.v.toFixed(1));
            if (!flug) {
                s.autoGas = true; for (var t = 0; t < 1; t += DT) { s.v = 0; AF.testTakt(DT); s.v = 0; } s.autoGas = false; s.gas = false; s.weiter = false;
                if (s.hebelWert) { s.hebelWert.regler = 1; } lauf(6, function () { return s.v < 0.05; }); lauf(0.3);
                pruef('Cockpit ' + id + ': im Stand still', s.v < 0.3 && !laut().length, 'v ' + s.v.toFixed(2) + ' ' + laut().join(', '));
            }
            s.garage = { t: 0 }; lauf(0.3); pruef('Cockpit ' + id + ': Garagenauswahl still', !laut().length, laut().join(', ')); s.garage = null;
        });
        var s = szene('cockpit', 'garage'); lauf(1); pruef('Fahrspiel beginnt still in der Garage', !laut().length, laut().join(', '));
        s = szene('cockpit', 'landen'); pruef('Hubschrauber gelandet: still', lauf(40, function () { return s.obj.some(function (o) { return o.phase === 'gelandet'; }) && !laut().length; }));
        ['haus', 'huette', 'tonne', 'katze', 'oma', 'drachen', 'ampel', 'enten', 'hund', 'knie', 'pfote', 'steine', 'aeste', 'auto', 'graben'].forEach(function (id) {
            var s = szene('alarm', id); lauf(8, function () { return s.m && s.m.bereit; }); lauf(1.2);
            pruef('Alarm ' + id + ': nach der Ankunft still', s.m && s.m.bereit && !laut().length, laut().join(', '));
        });
        s = szene('alarm', 'heim'); lauf(20, function () { return s.phase === 'wache'; }); lauf(1); pruef('Alarm: zurück in der Wache still', s.phase === 'wache' && !laut().length, s.phase + ' ' + laut().join(', '));
        s = szene('baustelle', ''); lauf(4); pruef('Baustelle: Bagger wartet still', !laut().length, laut().join(', '));
        s = szene('waschanlage', ''); lauf(12, function () { return s.fahrt === 'steht'; }); lauf(0.2); pruef('Waschanlage: Auto steht still', s.fahrt === 'steht' && !laut().length, laut().join(', '));
        s = szene('baukasten', ''); lauf(3); pruef('Werkstatt still', !laut().length, laut().join(', '));
        s = szene('baukasten', 'wiese'); lauf(2); pruef('Probefahrt: beim Fahren zu hören', laut().length === 1);
        s = szene('baukasten', 'tier'); lauf(8, function () { return s.d.halt && s.d.v < 20; }); lauf(0.2); pruef('Probefahrt: Halt vor dem Tier still', s.d.halt && !laut().length, laut().join(', '));
        s = szene('stadt', ''); lauf(4); pruef('Stadt: kein Motor läuft von allein', !laeuft.some(function (h) { return h.laeuft && h.name === 'motor'; }));
    } catch (e) { pruef('ABBRUCH ' + (e && e.stack), false); }
    pruef('keine Skriptfehler', !AF.fehler.length, AF.fehler.slice(0, 5).join(' / '));
    AF.bericht({ fertig: true, ok: !schlecht, schlecht: schlecht, log: log, fehler: AF.fehler });
})();
