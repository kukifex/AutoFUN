/* AutoFUN - usage statistics on this device (js/nutzung.js, same file in all kukifex web apps; kept 1 year).
   Books active time per game (scene) and, inside the games, per thing on screen; counts results at the natural
   "done" points. The games call AF.nutzung.* (a no-op without nutzung.js):
     art 'spiel'    was = scene id           (time; set here on every scene change)
     art 'einsatz'  was = mission id         ereignis 'geschafft'                         (Alarm)
     art 'fahrzeug' was = cockpit vehicle id aktiv while driving it; 'gewählt', 'Aufgabe geschafft'   (Cockpit)
     art 'waesche'  was = vehicle type       aktiv while it is in the bay; 'fertig gewaschen'           (Waschanlage)
     art 'bau'      was = kipper | schatz-<find>  'voll beladen' / 'ausgegraben'                      (Baustelle)
     art 'baukasten' was = werkstatt | probefahrt (time); auto 'gebaut', wuerfel, trick, tier, sterne, welt-<id> 'erreicht'   (Fahrzeug-Werkstatt)
     art 'ding'     was = hotspot id         'angetippt'; kran 'Haus fertig gebaut'                     (Stadt)
   Parents' view: button "Nutzung ansehen" in the parent settings (gear on the start screen, hold 3 s), or ?nutzung=1.
   No corner gesture here: the top right corner holds the gear and, in the cockpit, the night button — a child holding
   it would get the times-table question (2026-12-23). */
(function () {
    var EINSATZ = {
        haus: 'Haus brennt', huette: 'Hütte im Wald brennt', tonne: 'Mülltonnen brennen', katze: 'Katze im Baum',
        oma: 'Oma am Fenster', drachen: 'Drachen im Baum', ampel: 'Ampel kaputt', enten: 'Enten über die Straße',
        hund: 'Hund suchen (Nacht)', knie: 'Aua am Knie', pfote: 'Hund mit Aua-Pfote', steine: 'Steine wegbaggern',
        aeste: 'Äste wegbaggern', auto: 'Auto abschleppen', graben: 'Auto aus dem Graben'
    };
    var WERKSTATT = { auto: 'Fahrzeuge', wuerfel: 'Würfel', trick: 'Teile ausprobiert', tier: 'Tier auf der Straße', sterne: 'Zwölf Sterne' };
    function schoen(id) { var t = String(id).replace(/[0-9]+$/, ''); return t.charAt(0).toUpperCase() + t.slice(1); }
    function name(art, was) {
        if (art === 'schirm') { return 'Startbildschirm'; }
        if (art === 'spiel') { var d = AF.spiele[was]; return (d && d.name) || was; }
        if (art === 'einsatz') { return EINSATZ[was] || schoen(was); }
        if (art === 'fahrzeug' || art === 'waesche') { return (AF.fz && AF.fz.NAME[was]) || schoen(was); }
        if (art === 'baukasten') { return WERKSTATT[was] || (was.indexOf('welt-') === 0 ? 'Welt: ' + ({ suess: 'Bonbonland', meer: 'Unter Wasser' }[was.slice(5)] || schoen(was.slice(5))) : schoen(was)); }
        if (art === 'bau' && was.indexOf('schatz-') === 0) { return 'Schatz: ' + schoen(was.slice(7)); }
        return schoen(was);
    }
    var N = window.NUTZUNG;
    AF.nutzung = {
        aktiv: function (art, was, n) { if (N) { try { N.aktiv(art, was, n || name(art, was)); } catch (e) { /* statistics never break a game */ } } },
        ereignis: function (art, was, ergebnis, n) { if (N) { try { N.ereignis(art, was, ergebnis, n || name(art, was)); } catch (e) { /* ignore */ } } }
    };
    if (!N) { return; }
    N.start('AutoFUN', { farbe: '#e63946', name: name, arten: { einsatz: 'Alarm-Einsatz', fahrzeug: 'Gefahren', waesche: 'Gewaschen', ding: 'Stadt', bau: 'Baustelle', baukasten: 'Fahrzeug-Werkstatt' } });
    AF.an('szene', function (id) { AF.nutzung.aktiv(id === 'start' ? 'schirm' : 'spiel', id); });
    var knopf = document.getElementById('e-nutzung');
    if (knopf) {
        knopf.hidden = false;
        // the gear (hold 3 s) already keeps children out: open without the times-table question
        knopf.addEventListener('click', function () { AF.schliesseEltern(); N.ansicht(true); });
    }
})();
