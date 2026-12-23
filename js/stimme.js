/* AutoFUN - stimme.js: the device voice speaks short German sentences (the child cannot read).
   AF.stimme.sag('Tatütata, die Feuerwehr kommt!')     queued behind what is being said
   AF.stimme.sag('Alarm!', { vorrang: true })           cancels what is being said
   AF.stimme.lob()                                      a random praise
   Uses speechSynthesis; iPadOS speaks only after the first touch, so the first touch says nothing but wakes it. */
(function () {
    'use strict';
    var AF = window.AF, S = AF.stimme = {};
    var syn = window.speechSynthesis || null, stimme = null, geweckt = false, zuletzt = { text: '', zeit: 0 };

    function waehle() {
        if (!syn) { return; }
        var alle = syn.getVoices() || [];
        var de = alle.filter(function (v) { return /^de([-_]|$)/i.test(v.lang); });
        // prefer a friendly local voice: iPad "Anna", Windows "Katja"/"Hedda", Chrome "Google Deutsch"
        var lieb = ['Anna', 'Petra', 'Helena', 'Katja', 'Hedda', 'Google Deutsch', 'Marlene', 'Vicki'];
        var i, j;
        for (i = 0; i < lieb.length && !stimme; i++) {
            for (j = 0; j < de.length; j++) { if (de[j].name.indexOf(lieb[i]) >= 0) { stimme = de[j]; break; } }
        }
        if (!stimme) { stimme = de.filter(function (v) { return v.localService; })[0] || de[0] || null; }
        // a better version of a German voice that the parents downloaded on the device ("Anna (Erweitert)" ...) wins
        var gut = de.filter(function (v) { return /erweitert|enhanced|premium/i.test(v.name + ' ' + v.voiceURI) && !/eloquence/i.test(v.voiceURI); })[0];
        if (gut) { stimme = gut; }
    }
    if (syn) {
        waehle();
        if (syn.addEventListener) { syn.addEventListener('voiceschanged', function () { stimme = null; waehle(); }); }
    }
    function wecken() {
        if (geweckt || !syn) { return; }
        geweckt = true;
        try { var u = new SpeechSynthesisUtterance(' '); u.volume = 0; syn.speak(u); } catch (e) { /* ignore */ }
    }
    window.addEventListener('pointerdown', wecken, true);

    S.sag = function (text, opt) {
        opt = opt || {};
        if (!syn || !AF.einst.stimme || !text) { return; }
        var j = Date.now();
        if (text === zuletzt.text && j - zuletzt.zeit < 1500) { return; }     // no stutter when tapped twice
        zuletzt.text = text; zuletzt.zeit = j;
        try {
            if (opt.vorrang) { syn.cancel(); }
            if (!stimme) { waehle(); }
            var u = new SpeechSynthesisUtterance(text);
            u.lang = 'de-DE';
            if (stimme) { u.voice = stimme; }
            u.rate = opt.tempo || 1.0;
            u.pitch = opt.hoehe || 1.15;
            u.volume = 1;
            if (opt.fertig) { u.onend = opt.fertig; }
            syn.speak(u);
        } catch (e) { /* the voice is a bonus */ }
    };
    // sounds step back while the voice speaks (polled: Safari does not always send onend)
    setInterval(function () { if (syn && AF.ton && AF.ton.ducken) { AF.ton.ducken(!!syn.speaking && AF.einst.stimme); } }, 120);
    S.stop = function () { try { if (syn) { syn.cancel(); } } catch (e) { /* ignore */ } };
    S.spricht = function () { return !!(syn && syn.speaking); };

    var LOB = ['Super!', 'Toll gemacht!', 'Klasse!', 'Spitze!', 'Wow, super!', 'Prima!', 'Das hast du toll gemacht!', 'Juhu!',
        'Du bist ein echter Held!', 'Bravo!', 'Großartig!', 'Hurra!'];
    var letztesLob = -1;
    S.lob = function (opt) {
        var i; do { i = Math.floor(Math.random() * LOB.length); } while (i === letztesLob && LOB.length > 1);
        letztesLob = i;
        S.sag(LOB[i], opt);
    };
})();
