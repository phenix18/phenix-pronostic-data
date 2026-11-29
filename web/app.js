(function () {
  var P = Phenix, V = Vue, C = PHENIX_CONFIG, L = Licence;
  function $(id) { return document.getElementById(id); }
  function lit(k, def) { try { var v = localStorage.getItem('phx_' + k); return v == null ? def : JSON.parse(v); } catch (x) { return def; } }
  function ecrit(k, v) { try { localStorage.setItem('phx_' + k, JSON.stringify(v)); return true; } catch (x) { return false; } }

  var embarque = P.nettoyer(PHENIX_DATA), distant = lit('distant', null), manuel = lit('manuel', { version: 1, jours: {} });
  var data, date = P.aujourdhui(), jourCourant = date, unite = lit('mise', 500), etat = { actif: true, texte: 'Vérification de la licence…' }, appareil = '';

  var collecte = lit('collecte', null), enCours = false;
  // Photos du matin / dernière minute calculées sur cet appareil (le robot, s'il en publie, passe devant).
  function instants() { try { return P.nettoyer({ jours: lit('instant', {}) }); } catch (x) { return null; } }
  function recharger() { data = P.fusionnerDonnees(embarque, instants(), distant, collecte, manuel); }
  function dire(id, msg) { var el = $(id); if (el) el.textContent = msg; }
  var minuteur;
  function toast(msg) { var t = $('toast'); t.textContent = msg; t.hidden = false; clearTimeout(minuteur); minuteur = setTimeout(function () { t.hidden = true; }, 3500); }

  function memoriser() {
    var auj = P.aujourdhui(), jr = data.jours[auj];
    if (!jr || jr.arrivee || !window.Obs) return;
    var cj = Obs.instantanes(JSON.parse(JSON.stringify(data)), auj, P.heure()).jours[auj] || {}, inst = lit('instant', {}), mem = inst[auj] || {}, change = false;
    if (cj.matin && !jr.matin) { mem.matin = cj.matin; change = true; }
    if (cj.dm && (!jr.dm || jr.dm.quand < cj.dm.quand)) { mem.dm = cj.dm; change = true; }
    if (change) { inst = {}; inst[auj] = mem; ecrit('instant', inst); recharger(); }
  }

  function partager(quoi) {
    if (!etat.actif) return toast('Licence requise pour partager le pronostic.');
    var a = P.analyser(data, date), c = a.jour.course || {}, x = Obs.etudier(data, a, P.heure());
    if (!a.fusion) return toast('Rien à partager pour ce jour.');
    var dm = quoi === 'dm' ? a.jour.dm : null, prono = dm ? dm.fusion : a.fusion.prono8, der = dm ? dm.derniers : x.derniers.chevaux;
    var p = { titre: dm ? 'Pronostic 2 · Dernière minute' : 'Pronostic 1 · Synthèse du matin', date: date.slice(8) + '/' + date.slice(5, 7) + '/' + date.slice(0, 4),
      course: [c.hippodrome, c.code, c.heure].filter(Boolean).join(' · ') || 'Quinté+', prono: prono, piege: a.fusion.piege, bleu: !!dm,
      fiab: dm ? dm.fiab : x.fiab.indice, seuil: dm ? Obs.SEUIL_DM : Obs.SEUIL_MATIN,
      lignes: [['Base Or / Argent', prono[0] + ' / ' + prono[1]], ['Couplé', prono.slice(0, 2).join(' - ')], ['Trio en 4', prono.slice(0, 4).join(' - ')],
        ['Les 2-3 derniers', der.length ? der.join(' - ') : '—'], ['Piège (gardé)', a.fusion.piege ? String(a.fusion.piege) : '—']] };
    Partage.partager(p).then(toast, function (e) { toast('Partage impossible : ' + e.message); });
  }

  function rendre() {
    recharger(); memoriser();
    var a = P.analyser(data, date);
    $('principal').innerHTML = V.principal(a, unite, data, P.heure());
    document.body.classList.toggle('verrou', !etat.actif);
    $('verrou').hidden = etat.actif;
    $('licence-etat').textContent = etat.texte;
    manquantes(a); apprentissage(); calendrier(); arrivee();
  }
  function manquantes(a) {
    $('manquantes').innerHTML = '<p>' + (a.manquantes.length ? 'À relever : ' + a.manquantes.map(V.e).join(', ') : 'Toutes les sources sont saisies.') + '</p>' +
      '<p>Recherche par noms de chevaux : <code>[Cheval 1] [Cheval 2] [Cheval 3] pronostic quinté</code></p>' +
      '<p><small>PMU Continent : sélection gratuite uniquement (test 14 jours). Introuvable = reste MANQUANT.</small></p>';
  }
  function apprentissage() {
    var f = P.fiabilites(data, '9999-99-99'), k = Object.keys(f);
    var lignes = Object.keys(data.jours).sort().reverse().map(function (d) {
      var j = data.jours[d]; if (!j.arrivee) return '';
      // Après la course seulement : le pronostic du jour reste soumis à la licence.
      if (!etat.actif) return V.ligne(V.e(d), V.n(j.arrivee));
      var an = P.analyser(data, d), s = an.fusion ? P.score(an.fusion.prono8, j.arrivee) : null;
      return V.ligne(V.e(d) + ' · ' + V.n(j.arrivee), s ? s.dans8 + '/5 dans les 8' : 'pas de prono');
    }).join('');
    $('apprentissage').innerHTML = '<p><small>Comparaison pronostic / arrivée, calculée à chaque ouverture.</small></p>' + lignes +
      (k.length ? '<h3>Indices mesurés (Global)</h3>' + k.map(function (id) { return V.ligne(V.e(f[id].nom), f[id].global + ' % · ' + (f[id].courses >= 3 ? P.echelle(f[id].global) : f[id].courses + ' j, trop peu')); }).join('') : '') +
      P.analyser(data, date).contextes.map(function (c) {
        var ids = Object.keys(c.fiab);
        return ids.length ? '<h3>' + V.e(c.cle + ' : ' + c.valeur) + '</h3>' + ids.map(function (id) { return V.ligne(V.e(c.fiab[id].nom), c.fiab[id].global + ' % (' + c.fiab[id].courses + ' j)'); }).join('') : '';
      }).join('') + testPmuc() +
      '<p><small>Il faut 3 jours vérifiés avant de classer une source.</small></p>';
  }
  function testPmuc() {
    var jours = Object.keys(data.jours).filter(function (d) { return data.jours[d].testPmuc; }).sort();
    var notes = jours.filter(function (d) { return data.jours[d].arrivee; });
    return '<h3>Test PMU Continent gratuit</h3><p>' + jours.length + ' jour(s) relevé(s) sur 14, ' + notes.length + ' noté(s).</p>' + notes.map(function (d) {
      var j = data.jours[d], t = j.testPmuc;
      function nb(l) { return l.filter(function (x) { return j.arrivee.indexOf(x) >= 0; }).length + '/' + l.length; }
      return V.ligne(V.e(d), 'Choix ' + nb(t.choix) + ' · Synthèse ' + nb(t.synthese) + ' · Tocards ' + nb(t.tocards));
    }).join('');
  }
  function calendrier() {
    $('jours').innerHTML = Object.keys(data.jours).sort().reverse().map(function (d) {
      return '<button type="button" data-jour="' + d + '"' + (d === date ? ' class="actif"' : '') + '>' + d.slice(8) + '/' + d.slice(5, 7) + '</button>';
    }).join('');
    $('choix-date').value = date;
  }
  function arrivee() {
    var j = data.jours[date] || {};
    $('arrivee-etat').textContent = j.arrivee ? 'Arrivée du ' + date + ' : ' + j.arrivee.join(' - ') : 'Arrivée du ' + date + ' : À vérifier';
  }

  // ----- Synchronisation (fichier data.json sur ton hébergement gratuit) -----
  function journal(msg) {
    var j = lit('journal', []); j.unshift(P.aujourdhui() + ' ' + P.heure() + ' — ' + msg); j = j.slice(0, 12);
    ecrit('journal', j); montrerJournal(j);
  }
  function montrerJournal(j) { $('journal').innerHTML = j.map(function (x) { return '<li>' + V.e(x) + '</li>'; }).join('') || '<li>Aucune vérification.</li>'; }
  function courseCommencee() {
    var c = (data.jours[P.aujourdhui()] || {}).course;
    return !!(c && /^\d\d:\d\d$/.test(c.heure) && P.heure() >= c.heure);
  }
  // Sur le site hébergé en HTTPS, data.json voisin est pris par défaut. L'APK a besoin de config.js.
  function adresse() {
    var voisin = location.protocol === 'https:' && location.hostname !== 'app.phenix.local' ? new URL('data.json', location.href).href : '';
    return lit('url', '') || C.urlDonnees || voisin;
  }
  async function synchroniser() {
    var url = adresse();
    if (!url) return journal('Aucune adresse de mise à jour réglée.');
    if (!/^https:\/\//.test(url)) return journal('Adresse refusée : https:// obligatoire.');
    try {
      var r = await fetch(url + (url.indexOf('?') < 0 ? '?' : '&') + 't=' + Date.now(), { cache: 'no-store' });
      if (!r.ok) throw new Error('HTTP ' + r.status);
      var neuf = P.nettoyer(await r.json()), change = JSON.stringify(neuf) !== JSON.stringify(distant);
      recharger();
      var avant = P.listeSources(data.jours[P.aujourdhui()] || {});
      distant = neuf; ecrit('distant', distant); rendre();
      var neufs = P.listeSources(data.jours[P.aujourdhui()] || {}).filter(function (s) {
        return !avant.some(function (x) { return x.id === s.id && x.top.join() === s.top.join(); });
      });
      neufs.forEach(function (s) { journal('NOUVEAU ' + s.nom + ' ' + s.top.join('-')); });
      if (!neufs.length) journal(change ? 'Données mises à jour, pas de nouvelle source du jour.' : 'Rien de nouveau.');
    } catch (x) { journal('Échec : ' + x.message + '. Données précédentes gardées.'); }
  }

  // ----- Recherche directe sur les sites (APK seulement : un navigateur l'interdit) -----
  var attentes = {}, numero = 0;
  function natif() { return !!(window.PhenixNative && window.PhenixNative.telecharger); }
  window.phenixRecu = function (id, statut, b64) {
    var f = attentes[id]; if (!f) return; delete attentes[id];
    if (statut !== 200) return f(null);
    var o = atob(b64), u = new Uint8Array(o.length);
    for (var i = 0; i < o.length; i++) u[i] = o.charCodeAt(i);
    f(new TextDecoder('utf-8').decode(u));
  };
  function telecharger(url) {
    return new Promise(function (ok) {
      var id = ++numero; attentes[id] = ok;
      setTimeout(function () { window.phenixRecu(id, 0, ''); }, 30000);
      window.PhenixNative.telecharger(url, id);
    });
  }
  async function actualiser() {
    if (enCours) return;
    enCours = true; $('b-actualiser').disabled = true;
    try {
      if (adresse()) await synchroniser();
      if (natif()) {
        dire('maj-msg', 'Recherche sur les sites… (jusqu’à 1 minute)');
        recharger();
        var r = await Collecte.rechercher(P.fusionnerDonnees(embarque, distant, collecte), telecharger);
        collecte = r.data; ecrit('collecte', collecte); ecrit('derniere', Date.now());
        date = P.aujourdhui(); rendre();
        r.journal.slice().reverse().forEach(journal);
        dire('maj-msg', r.lus ? 'Synthèse recalculée (' + P.analyser(data, date).sources.length + ' sources aujourd’hui).' : 'Aucune source lue : vérifie Internet. Données gardées.');
      } else dire('maj-msg', adresse() ? (lit('journal', [])[0] || '').split(' — ').pop() : 'La recherche directe marche dans l’APK. Sur le web, il faut le robot GitHub.');
    } catch (x) { dire('maj-msg', 'Échec : ' + x.message); }
    enCours = false; $('b-actualiser').disabled = false;
  }

  // ----- Saisie manuelle (reste sur cet appareil) -----
  function valeur(id) { return $(id).value.trim(); }
  function saisir() {
    var d = valeur('s-date');
    if (!d) return dire('s-msg', 'Choisis la date de la course.');
    var champs = {}, ids = ['s-base', 's-pronos', 's-surprise', 's-top', 's-arrivee'];
    for (var i = 0; i < ids.length; i++) {
      champs[ids[i]] = P.lire(valeur(ids[i]));
      if (!champs[ids[i]]) return dire('s-msg', 'Numéros invalides : de 1 à 20, sans doublon.');
    }
    recharger();
    var j = Object.assign({}, manuel.jours[d]), actuel = data.jours[d] || {}, base = champs['s-base'];
    if (base.length) {
      if (base.length !== 2 || champs['s-pronos'].length < 3) return dire('s-msg', 'Nadiya : 2 bases et au moins 3 pronos.');
      j.nadiya = { base: base, pronos: champs['s-pronos'], surprise: champs['s-surprise'][0] || 0 };
    }
    var nom = valeur('s-source');
    if (champs['s-top'].length) {
      if (!nom) return dire('s-msg', 'Donne le nom de la source.');
      var id = nom.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 30);
      if (/^zeturf/.test(id)) id = 'zeturf';
      if (!id || id === 'nadiya') return dire('s-msg', 'Nom de source refusé. Nadiya se saisit dans ses propres cases.');
      j.sources = (j.sources || actuel.sources || []).filter(function (s) { return s.id !== id; })
        .concat([{ id: id, nom: nom, top: champs['s-top'], statut: $('s-obs').checked ? 'observation' : 'qualifiee' }]);
    }
    if (champs['s-arrivee'].length) {
      if (champs['s-arrivee'].length !== 5) return dire('s-msg', 'Arrivée : exactement 5 numéros.');
      j.arrivee = champs['s-arrivee'];
    }
    if (valeur('c-hippo')) {
      j.course = { hippodrome: valeur('c-hippo'), code: valeur('c-code'), nom: valeur('c-nom'), type: valeur('c-type'),
        distance: valeur('c-dist'), terrain: valeur('c-terrain'), heure: valeur('c-heure'), partants: parseInt(valeur('c-partants'), 10) || 0 };
    }
    if (!Object.keys(j).length) return dire('s-msg', 'Rien à enregistrer.');
    manuel.jours[d] = j; manuel = P.nettoyer(manuel);
    var ok = ecrit('manuel', manuel);
    date = d; rendre();
    ['s-base', 's-pronos', 's-surprise', 's-source', 's-top', 's-arrivee'].forEach(function (x) { $(x).value = ''; });
    dire('s-msg', ok ? 'Enregistré sous le ' + d + '.' : 'Affiché, mais ce navigateur ne peut pas le conserver.');
  }
  function nadiyaRapide() {
    var d = valeur('n-date'), r = P.lireNadiyaCourt($('n-court').value);
    if (!d) return dire('n-msg', 'Choisis la date de la course.');
    if (!r) return dire('n-msg', 'Il faut exactement 8 numéros différents (1 à 20). Rien enregistré.');
    recharger();
    manuel.jours[d] = Object.assign({}, manuel.jours[d], { nadiya: r }); manuel = P.nettoyer(manuel);
    var ok = ecrit('manuel', manuel);
    date = d; rendre(); $('n-court').value = '';
    dire('n-msg', (ok ? 'Enregistré : ' : 'Affiché mais non conservé : ') + 'base ' + r.base.join('-') + ', pronos ' + r.pronos.join('-') + ', surprise ' + r.surprise + ' (' + d + ').');
  }
  function revue() {
    var d = valeur('r-date'), r = P.lireRevue($('r-texte').value);
    if (!d) return dire('r-msg', 'Choisis la date de la course.');
    if (!r.sources.length && !r.arrivee.length) return dire('r-msg', 'Aucune ligne reconnue : rien enregistré.');
    recharger();
    var j = Object.assign({}, manuel.jours[d]), actuel = data.jours[d] || {};
    if (r.sources.length) j.sources = (j.sources || actuel.sources || []).filter(function (s) {
      return !r.sources.some(function (x) { return x.id === s.id; });
    }).concat(r.sources);
    if (r.arrivee.length) j.arrivee = r.arrivee;
    manuel.jours[d] = j; manuel = P.nettoyer(manuel);
    var ok = ecrit('manuel', manuel);
    date = d; rendre(); $('r-texte').value = '';
    dire('r-msg', (ok ? 'Enregistré : ' : 'Affiché mais non conservé : ') + r.sources.map(function (s) { return s.nom + ' ' + s.top.join('-'); })
      .concat(r.arrivee.length ? ['Arrivée ' + r.arrivee.join('-')] : []).join(' ; ') +
      (r.ignorees.length ? '. Lignes ignorées : ' + r.ignorees.join(' / ') : '.'));
  }
  function extraire() {
    var r = P.extraireNadiya($('transcription').value);
    if (!r) return dire('s-msg', 'Extraction impossible : 8 numéros introuvables après le mot « base ». Nadiya reste MANQUANT.');
    $('s-base').value = r.base.join('-'); $('s-pronos').value = r.pronos.join('-'); $('s-surprise').value = r.surprise;
    dire('s-msg', 'Relis les numéros avec la vidéo, puis enregistre.');
  }

  // ----- Licence -----
  function graine() {
    if (window.PhenixNative) return 'android:' + window.PhenixNative.idAppareil();
    var g = lit('graine', '');
    if (!g) { g = Array.from(crypto.getRandomValues(new Uint8Array(16))).join('.'); ecrit('graine', g); }
    return 'web:' + g;
  }
  async function controler() {
    if (!window.crypto || !crypto.subtle) { etat = { actif: false, texte: 'Ouvre Phenix en HTTPS pour activer la licence.' }; return rendre(); }
    appareil = await L.idAppareil(graine());
    $('appareil').textContent = appareil;
    var maintenant = Date.now(), vu = lit('vu', 0);
    if (maintenant < vu - 36 * 3600000) { etat = { actif: false, texte: 'La date du téléphone a reculé. Remets la date automatique.' }; return rendre(); }
    ecrit('vu', Math.max(vu, maintenant));
    var code = lit('code', ''), refus = '';
    if (code) {
      var r = await L.verifier(code, PHENIX_CLE_PUBLIQUE, appareil, maintenant);
      if (r.ok) {
        var t = C.tarifs.filter(function (x) { return x.code === r.plan; })[0];
        etat = { actif: true, texte: 'Licence ' + (t ? t.nom : '') + ' active jusqu’au ' + r.fin + ' (' + r.reste + ' j).' };
        return rendre();
      }
      refus = r.raison + ' ';
    }
    var debut = lit('essai', 0);
    if (!debut) { debut = maintenant; ecrit('essai', debut); }
    var reste = Math.ceil((debut + C.essaiJours * 86400000 - maintenant) / 86400000);
    etat = reste > 0 ? { actif: true, texte: refus + 'Essai gratuit : ' + reste + ' jour(s) restant(s).' }
      : { actif: false, texte: refus + 'Essai terminé. Choisis un abonnement.' };
    rendre();
  }
  async function activer() {
    var code = valeur('code');
    if (!appareil) return dire('l-msg', 'Identifiant pas encore prêt.');
    var r = await L.verifier(code, PHENIX_CLE_PUBLIQUE, appareil);
    if (!r.ok) return dire('l-msg', r.raison);
    ecrit('code', code); $('code').value = ''; dire('l-msg', 'Licence activée.'); controler();
  }

  // ----- Démarrage : le contenu est déjà dans la page -----
  document.addEventListener('click', function (ev) {
    var b = ev.target.closest('button'); if (!b) return;
    if (b.dataset.partager) partager(b.dataset.partager);
    else if (b.dataset.mise) { unite = +b.dataset.mise; ecrit('mise', unite); rendre(); }
    else if (b.dataset.jour) { date = b.dataset.jour; rendre(); window.scrollTo(0, 0); }
    else if (b.id === 'b-saisir') saisir();
    else if (b.id === 'b-extraire') extraire();
    else if (b.id === 'b-nadiya') nadiyaRapide();
    else if (b.id === 'b-revue') revue();
    else if (b.id === 'b-actualiser') actualiser();
    else if (b.id === 'b-activer') activer();
    else if (b.id === 'b-export') { recharger(); $('export').value = JSON.stringify(data, null, 1); $('export').hidden = false; }
    else if (b.id === 'b-import') {
      try { manuel = P.fusionnerDonnees(manuel, P.nettoyer(JSON.parse($('import').value))); ecrit('manuel', manuel); rendre(); dire('i-msg', 'Importé.'); }
      catch (x) { dire('i-msg', 'Texte invalide : rien importé.'); }
    }
  });
  $('choix-date').addEventListener('change', function () { if (this.value) { date = this.value; rendre(); window.scrollTo(0, 0); } });
  $('tarifs').innerHTML = C.tarifs.map(function (t) {
    return V.ligne(V.e(t.nom) + (t.badge ? ' <em>' + V.e(t.badge) + '</em>' : ''), V.e(t.xof) + ' XOF / ' + V.e(t.usdt) + ' USDT');
  }).join('');
  $('paiement').textContent = C.paiement;
  $('url').value = adresse();
  $('s-date').value = date;
  $('r-date').value = date;
  $('n-date').value = date;
  montrerJournal(lit('journal', []));
  rendre(); controler();
  if (natif() && Date.now() - lit('derniere', 0) > 3 * 3600000) actualiser(); else if (adresse()) synchroniser();
  setInterval(function () { if (adresse() && !courseCommencee()) synchroniser(); }, 30 * 60000);
  // Dernière minute : nouvel essai toutes les 15 min pendant la fenêtre (4 h à 1 h avant le départ).
  setInterval(function () {
    var j = data.jours[P.aujourdhui()];
    if (window.Obs && j && Obs.fenetre(j, P.heure()).etat === 'ouverte') { if (natif()) actualiser(); else { if (adresse()) synchroniser(); rendre(); } }
  }, 15 * 60000);
  setInterval(function () { // changement de jour à minuit, heure de Ouagadougou
    var d = P.aujourdhui();
    if (d !== jourCourant) { jourCourant = d; date = d; $('s-date').value = d; $('r-date').value = d; controler(); }
  }, 60000);
  document.addEventListener('visibilitychange', function () { if (!document.hidden) { controler(); if (adresse()) synchroniser(); } });
  if ('serviceWorker' in navigator && location.hostname !== 'app.phenix.local' && location.protocol === 'https:') navigator.serviceWorker.register('sw.js');
})();
