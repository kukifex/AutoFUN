/* AutoFUN - usage statistics on this device (js/nutzung.js, same file in all kukifex web apps).
   Books the time per game (scene). Parents' view: button "Nutzung ansehen" in the parent settings (gear on the start
   screen, hold 3 s), or ?nutzung=1. No extra corner gesture here: the top right corner already holds the gear and,
   in the cockpit, the night button — a child holding it would get the times-table question (2026-12-23). */
(function () {
    if (!window.NUTZUNG) { return; }
    NUTZUNG.start('AutoFUN', { farbe: '#e63946' });
    AF.an('szene', function (id) {
        var d = AF.spiele[id];
        NUTZUNG.aktiv(id === 'start' ? 'schirm' : 'spiel', id, id === 'start' ? 'Startbildschirm' : ((d && d.name) || id));
    });
    var knopf = document.getElementById('e-nutzung');
    if (knopf) {
        knopf.hidden = false;
        // the gear (hold 3 s) already keeps children out: open without the times-table question
        knopf.addEventListener('click', function () { document.getElementById('eltern').hidden = true; NUTZUNG.ansicht(true); });
    }
})();
