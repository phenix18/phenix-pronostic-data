// Rendu HTML des cartes (utilisé à la construction puis dans le navigateur).
(function (root) {
  var P = typeof module !== 'undefined' ? require('./core.js') : root.Phenix;
  var O = typeof module !== 'undefined' ? require('./observations.js') : root.Obs;
  function e(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); }
  function n(a) { return a && a.length ? a.join(' - ') : 'MANQUANT'; }
  function carte(cls, titre, corps) { return '<section class="carte ' + cls + '">' + (titre ? '<h2>' + titre + '</h2>' : '') + corps + '</section>'; }
  function ligne(k, v) { return '<p class="ligne"><span>' + k + '</span><b>' + v + '</b></p>'; }
  function boules(a, piege) { return '<div class="boules">' + a.map(function (x) { return '<i' + (x === piege ? ' class="piege"' : '') + '>' + x + '</i>'; }).join('') + '</div>'; }

  function bandeau(a) {
    var c = a.jour.course || {};
    var badge = { DEFINITIF: ['vert', 'DÉFINITIF'], PRELIMINAIRE: ['orange', 'PRÉLIMINAIRE'], MANQUANT: ['orange', 'MANQUANT'] }[a.statut];
    var infos = [[c.hippodrome, c.code].filter(Boolean).join(' '), c.heure, c.type, c.distance, c.terrain, c.partants ? c.partants + ' partants' : ''].filter(Boolean);
    return carte('bandeau', '', '<p class="date">' + e(P.dateLongue(a.date)) + '</p><p>' + (infos.length ? infos.map(e).join(' · ') : 'Course : MANQUANT') + '</p>' +
      (c.nom ? '<p>' + e(c.nom) + '</p>' : '') + '<p><span class="badge ' + badge[0] + '">' + badge[1] + '</span></p>');
  }
  // Jauge de fiabilité (classes j0 à j10 : pas de style en ligne, la CSP l'interdit).
  function jauge(indice, seuil) {
    if (indice === null || indice < 0) return '<div class="jauge j0"><b>—</b><small>à mesurer</small></div>';
    var ok = indice >= seuil;
    return '<div class="jauge j' + Math.min(10, Math.round(indice / 10)) + (ok ? '' : ' bas') + '"><b>' + indice + ' %</b><small>' + (ok ? P.echelle(indice) : 'sous ' + seuil + ' %') + '</small></div>';
  }
  function partage(quoi) { return '<button type="button" class="partager" data-partager="' + quoi + '">Partager</button>'; }
  function fusion(a, x) {
    var f = a.fusion, fi = x ? x.fiab : { indice: null }, seuil = O ? O.SEUIL_MATIN : 50;
    if (!f) return carte('jaune premium', 'PRONOSTIC 1 · SYNTHÈSE DU MATIN', '<p class="gros">MANQUANT</p><p>Aucune donnée vérifiée pour ce jour.</p>');
    var sous = fi.indice !== null && fi.indice < seuil;
    return carte('jaune premium', 'PRONOSTIC 1 · SYNTHÈSE DU MATIN',
      '<div class="tete">' + jauge(fi.indice, seuil) + '<p class="sous-titre">Fusion de ' + f.nbSources + ' source(s)<br><small>Fiabilité mesurée, seuil ' + seuil + ' %</small></p>' + partage('matin') + '</div>' +
      (sous ? '<p class="stop">SEUIL NON ATTEINT : ne pas jouer, ou petit Couplé seulement.</p>' : '') +
      boules(f.prono8, f.piege) +
      ligne('Base Trio', n(f.trioBase)) + ligne('Base Quarté', n(f.quarteBase)) +
      ligne('Base Or', e(f.or) + ' <small>(1er ou 2e dans ' + f.orPresence + '/' + f.nbSources + ' sources)</small>') +
      ligne('Base Argent', e(f.argent)) + ligne('Couplé', n(f.couple)) + ligne('Trio en 4', n(f.trio4)) +
      ligne('Quarté en 5', n(f.quarte5)) + ligne('Tiercé base', 'Base ' + e(f.or) + ' + ' + n(f.champ)) +
      ligne('Piège (gardé)', f.piege ? e(f.piege) : 'MANQUANT') +
      '<p class="alerte">Analyse, pas certitude. Aucun gain garanti.' + (f.source === 'Nadiya seule' ? ' Basé sur Nadiya seule.' : '') + '</p>');
  }
  function synth(s, cls, titre) {
    if (!s.ok) return carte(cls + ' premium', titre, '<p>' + e(s.raison) + '</p>');
    return carte(cls + ' premium', titre + (s.provisoire ? ' <small>PROVISOIRE</small>' : ''),
      ligne('Trio', n(s.ordre.slice(0, 3))) + ligne('Quarté', n(s.ordre.slice(0, 4))) +
      '<p class="scores">' + s.classement.map(function (x) { return '<span>n°' + x.n + ' : <b>' + x.pts + '</b> pts</span>'; }).join('') + '</p>' +
      '<p><small>' + s.nb + ' sources : ' + s.noms.map(e).join(', ') + '</small></p>');
  }
  function sources(a) {
    var h = a.sources.map(function (s) {
      var x = a.fiab[s.id], v = a.evals[s.id], q = a.qualifiees.indexOf(s.id) >= 0;
      var indice = v.indice === null ? 'OBSERVATION (' + v.jours + ' jour' + (v.jours > 1 ? 's' : '') + ' vérifié' + (v.jours > 1 ? 's' : '') + ', il en faut 3)'
        : 'Global ' + v.indice + ' % ' + v.statut + ' (' + v.origine + ')';
      var mesure = x ? '<br><small>Mesuré sur ' + x.courses + ' j : Trio ' + x.trio + ' % · Quarté ' + (x.quarte === null ? '—' : x.quarte + ' %') + '</small>' : '';
      return '<div class="source"><b>' + e(s.nom) + '</b> <small>' + (q ? 'QUALIFIÉE' : 'hors qualifiée') + '</small><br><small>' + indice + '</small>' + mesure +
        '<br>Trio : ' + n(s.top.slice(0, 3)) + '<br>Quarté : ' + n(s.top.length >= 4 ? s.top.slice(0, 4) : []) + '<br><small>Sélection : ' + n(s.top) + '</small></div>';
    }).join('');
    var t = a.jour.testPmuc;
    if (t) h += '<div class="source"><b>Test PMU Continent gratuit</b><br><small>Notre Choix : ' + n(t.choix) + '<br>Synthèse : ' + n(t.synthese) + '<br>Tocards : ' + n(t.tocards) + '</small></div>';
    if (!a.jour.nadiya) h = '<div class="source"><b>Nadiya (Méthode 1)</b> : MANQUANT</div>' + h;
    return carte('premium', 'TOUTES LES SOURCES', h + '<p><small>MANQUANT : ' + a.manquantes.map(e).join(', ') + '</small></p>');
  }
  // Classement mesuré sur les arrivées vérifiées avant la date affichée.
  function fiables(a) {
    var l = Object.keys(a.fiab).map(function (k) { return a.fiab[k]; }).filter(function (x) { return x.courses >= 3; })
      .sort(function (x, y) { return y.global - x.global || y.courses - x.courses; });
    return carte('premium', 'SOURCES LES PLUS FIABLES', (l.length ? l.map(function (x) {
      return ligne(e(x.nom) + ' <small>(' + x.courses + ' courses)</small>', x.global + ' % ' + P.echelle(x.global));
    }).join('') : '<p>Pas assez d’arrivées vérifiées (3 minimum).</p>') + '<p><small>Mesure sur peu de courses : elle peut vite changer.</small></p>');
  }
  function mises(a, unite) {
    var m = P.mises(a.fusion, unite);
    return carte('premium', 'MISES ' + unite + ' F par combinaison',
      '<div class="choix">' + [300, 500, 1000].map(function (u) { return '<button type="button" data-mise="' + u + '"' + (u === unite ? ' class="actif"' : '') + '>' + u + ' F</button>'; }).join('') + '</div>' +
      (m.length ? m.map(function (x) { return ligne(e(x.nom) + ' <small>(' + x.combis + ' combi.)</small>', x.total.toLocaleString('fr-FR') + ' F'); }).join('') : '<p>MANQUANT</p>') +
      '<p class="alerte">Aucun gain garanti. Joue selon ton budget.</p>');
  }
  function methodes(a) {
    var nd = a.jour.nadiya;
    return carte('premium', 'MÉTHODES',
      ligne('Méthode 1 Nadiya', nd ? n(P.completNadiya(nd)) : 'MANQUANT') +
      (nd ? ligne('Bases / Surprise', n(nd.base) + ' / ' + (nd.surprise || 'MANQUANT')) : '') +
      ligne('Base validée', a.validees.length ? n(a.validees) : 'aucune') +
      ligne('Quarté régulier', a.reguliers.length ? n(a.reguliers.slice(0, 4)) : 'aucun') +
      ligne('Apprentissage', a.apprentissage.length ? n(a.apprentissage) : 'pas assez d’historique'));
  }
  function controle(a, data) {
    var c = P.controlerMethodes(data, a.date, a), signe = { ok: '✔', alerte: '⚠', erreur: '✖' };
    return carte('premium', 'CONTRÔLE DES MÉTHODES', '<p><span class="badge ' + (c.verdict === 'CONFORME' ? 'vert' : 'orange') + '">' + c.verdict + '</span></p>' +
      c.points.map(function (x) { return '<p>' + signe[x.etat] + ' ' + e(x.texte) + '</p>'; }).join('') +
      '<p><small>Contrôle des règles de calcul. Il ne garantit aucun résultat.</small></p>');
  }
  function suivi(data) {
    var s = P.suivi(data);
    return carte('premium', 'SUIVI DES MÉTHODES', (s.jours ? s.methodes.map(function (x) {
      return '<div class="source"><b>' + x.nom + '</b>' + (x.jours ? '<br>Trio (2 sur 3) : ' + x.trio + '/' + x.jours + ' · Quarté (3 sur 4) : ' + x.quarte + '/' + x.jours +
        '<br>Chevaux de l’arrivée dans les 8 : ' + (x.dans8 / x.jours).toFixed(1).replace('.', ',') + ' sur 5' : '<br>Pas encore de données') + '</div>';
    }).join('') : '<p>Aucune arrivée vérifiée.</p>') + '<p><small>' + s.figes + ' jour(s) sur ' + s.jours + ' figé(s) avant le départ ; les autres sont reconstitués après coup (indicatif).</small></p>');
  }
  // ---------- Phenix 4 ----------
  function derniereMinute(a, x) {
    var dm = a.jour.dm, w = x.fenetre, seuil = O.SEUIL_DM;
    if (!dm) {
      var quand = w.etat === 'avant' ? 'Calcul de ' + w.ouvre + ' à ' + w.ferme + ' (4 h à 1 h avant le départ). Actualise à ce moment.'
        : w.etat === 'ouverte' ? 'Fenêtre ouverte jusqu’à ' + w.ferme + ' : touche « Mise à jour » pour lancer le calcul.'
        : w.etat === 'fermee' ? 'Fenêtre fermée (moins d’1 h avant le départ) : aucun calcul de dernière minute ce jour.'
        : 'Heure de départ inconnue : impossible de placer la dernière minute.';
      return carte('dm premium', 'PRONOSTIC 2 · DERNIÈRE MINUTE', '<p class="attente">' + e(quand) + '</p>');
    }
    var sous = dm.fiab < seuil, ch = x.changements;
    return carte('dm premium', 'PRONOSTIC 2 · DERNIÈRE MINUTE',
      '<div class="tete">' + jauge(dm.fiab, seuil) + '<p class="sous-titre">Recalculé le ' + e(dm.quand.slice(8, 10) + '/' + dm.quand.slice(5, 7) + ' à ' + dm.quand.slice(11)) + '<br><small>' + dm.nb + ' source(s) · seuil ' + seuil + ' %</small></p>' + partage('dm') + '</div>' +
      (sous ? '<p class="stop">SEUIL ' + seuil + ' % NON ATTEINT : ne pas jouer la dernière minute.</p>' : '') +
      boules(dm.fusion, a.fusion && a.fusion.piege) +
      ligne('Couplé', n(dm.fusion.slice(0, 2))) + ligne('Trio en 4', n(dm.fusion.slice(0, 4))) +
      ligne('Les 2-3 derniers', n(dm.derniers)) +
      (ch ? ligne('Depuis le matin', (ch.baseOr ? 'Base Or ' + ch.baseOr.avant + ' → ' + ch.baseOr.apres + ' · ' : '') + (ch.entrent.length ? '+' + ch.entrent.join(' +') + ' / −' + ch.sortent.join(' −') : 'aucun changement')) : '') +
      '<p class="alerte">Analyse, pas certitude. Aucun gain garanti.</p>');
  }
  function carteDerniers(x) {
    var d = x.derniers, m = d.mesure;
    return carte('premium', 'LES 2-3 DERNIERS · 4e ET 5e PLACES',
      (d.chevaux.length ? boules(d.chevaux) : '<p>Pas assez de sources mesurées aujourd’hui.</p>') +
      (m.essais ? '<p class="mesure">Au moins un des 3 a fini 4e ou 5e dans <b>' + m.taux + ' %</b> des ' + m.essais + ' courses passées <small>(le hasard donne ' + m.hasard + ' %)</small></p>' : '') +
      '<h3>Sources qui trouvent les derniers</h3>' + (d.classement.length ? d.classement.map(function (s) {
        return '<div class="barre"><span>' + e(s.nom) + ' <small>(' + s.jours + ' courses)</small></span><i class="b' + Math.min(10, Math.round(s.taux / 10)) + '"></i><b>' + s.taux + ' %</b></div>';
      }).join('') : '<p>Historique insuffisant.</p>') +
      '<p><small>% de courses où la 4e ET la 5e place étaient dans la liste de la source.</small></p>');
  }
  function carteAssistant(x) {
    var icone = { ok: '✔', info: '➜', alerte: '⚠', jeu: '♥' };
    return carte('assistant premium', 'ASSISTANT PHENIX', x.assistant.map(function (l) {
      return '<p class="msg ' + l.type + '"><i>' + icone[l.type] + '</i>' + e(l.texte) + '</p>';
    }).join(''));
  }
  function carteObservations(x) {
    var o = x.obs;
    if (!o.ok) return carte('premium', 'OBSERVATIONS · CHEVAUX QUI SE SUIVENT', '<p>' + e(o.raison) + '</p>');
    function paire(p) { return '<span class="paire' + (p.signal ? ' net' : '') + '"><b>' + p.p.join('-') + '</b> ' + p.obs + '×</span>'; }
    var r = o.controle.rapport;
    return carte('premium', 'OBSERVATIONS · CHEVAUX QUI SE SUIVENT',
      '<p><small>' + o.n + ' arrivées étudiées (5 premiers), champ moyen ' + o.champ + ' partants. Une paire donnée sort ensemble ' + o.attendu.toFixed(1).replace('.', ',') + ' fois par hasard.</small></p>' +
      '<h3>Souvent ensemble</h3><p class="paires">' + o.ensemble.map(paire).join('') + '</p>' +
      '<h3>Presque jamais ensemble</h3><p class="paires">' + (o.jamais.length ? o.jamais.map(paire).join('') : 'Aucune paire nette.') + '</p>' +
      '<p>Numéros qui se suivent (ex. 5-6) dans les 5 : <b>' + o.suite.obs + ' %</b> des courses <small>(hasard ' + o.suite.hasard + ' %)</small>.</p>' +
      '<p class="verdict">' + (r === null ? '' : r >= 1.5 ? 'Contrôle : les paires repérées sur la 1re période sont revenues ' + String(r).replace('.', ',') + ' fois plus que le hasard sur la suivante. Piste à suivre.'
        : 'Contrôle : les paires repérées sur la 1re période ne reviennent pas plus que le hasard ensuite (×' + String(r).replace('.', ',') + '). À garder en observation, pas comme méthode.') + '</p>' +
      '<p><small>En gras : écart net au hasard. Un même numéro n’est pas le même cheval d’une course à l’autre.</small></p>');
  }

  function principal(a, unite, data, maintenant) {
    if (!O || !data) return bandeau(a) + fusion(a, null) + synth(a.qualifiee, 'blanc', 'SYNTHÈSE QUALIFIÉE ' + P.SEUIL + ' %') + synth(a.elargie, 'bleu', 'SYNTHÈSE ÉLARGIE') + sources(a) + mises(a, unite) + methodes(a);
    var x = O.etudier(data, a, maintenant || P.heure());
    return bandeau(a) + fusion(a, x) + derniereMinute(a, x) + carteDerniers(x) + carteAssistant(x) + carteObservations(x) +
      synth(a.qualifiee, 'blanc', 'SYNTHÈSE QUALIFIÉE ' + P.SEUIL + ' %') +
      synth(a.elargie, 'bleu', 'SYNTHÈSE ÉLARGIE' + (a.elargie.ok ? ' ' + a.elargie.nb + ' SOURCES' : '')) + fiables(a) + sources(a) + mises(a, unite) + methodes(a) + (data ? controle(a, data) + suivi(data) : '');
  }
  var api = { principal: principal, e: e, n: n, carte: carte, ligne: ligne, boules: boules };
  if (typeof module !== 'undefined') module.exports = api; else root.Vue = api;
})(this);
