// Phenix 4 : dernière minute, les 2-3 derniers, fiabilité du jour, observations des paires, assistant.
// Règles : rien d'inventé ; tout pourcentage est MESURÉ sur des arrivées réelles (jamais promis) ;
// une observation n'est pas une certitude ; le jeu ne doit jamais devenir une addiction.
(function (root) {
  var P = typeof module !== 'undefined' ? require('./core.js') : root.Phenix;
  var H = typeof module !== 'undefined' ? require('./historique.js') : root.PHENIX_HISTO;
  var SEUIL_MATIN = 50, SEUIL_DM = 60, DM_MIN = 60, DM_MAX = 240; // dernière minute : de 4 h à 1 h avant le départ

  function minutes(h) { var m = /^(\d\d):(\d\d)$/.exec(h || ''); return m ? +m[1] * 60 + +m[2] : null; }
  function cle(x, y) { return x < y ? x + '-' + y : y + '-' + x; }
  function pct(a, b) { return b ? Math.round(100 * a / b) : 0; }

  // Courses avec arrivée avant la date : historique importé + jours vérifiés (les jours vérifiés priment).
  function courses(data, avant) {
    var m = {};
    ((H && H.courses) || []).forEach(function (c) {
      if (c.d < avant) m[c.d] = { date: c.d, arrivee: c.a, partants: 0, sources: Object.keys(c.s).map(function (id) { return { id: id, nom: (H.noms && H.noms[id]) || id, top: c.s[id] }; }) };
    });
    Object.keys((data && data.jours) || {}).forEach(function (d) {
      var j = data.jours[d];
      if (d < avant && j.arrivee) m[d] = { date: d, arrivee: j.arrivee, partants: (j.course && j.course.partants) || 0, sources: P.listeSources(j) };
    });
    return Object.keys(m).sort().map(function (k) { return m[k]; });
  }
  function champMoyen(cs) {
    var l = cs.filter(function (c) { return c.partants >= 8; });
    return l.length ? l.reduce(function (s, c) { return s + c.partants; }, 0) / l.length : 16;
  }

  // ---------- Paires de numéros : souvent ensemble / jamais ensemble dans les 5 premiers ----------
  function compter(cs) {
    var pc = {}, nc = {};
    cs.forEach(function (c) {
      var a = c.arrivee.slice(0, 5);
      a.forEach(function (x) { nc[x] = (nc[x] || 0) + 1; });
      for (var i = 0; i < 5; i++) for (var k = i + 1; k < 5; k++) { var p = cle(a[i], a[k]); pc[p] = (pc[p] || 0) + 1; }
    });
    return { pc: pc, nc: nc };
  }
  function paires(data, avant) {
    var cs = courses(data, avant), n = cs.length;
    if (n < 20) return { n: n, ok: false, raison: 'Il faut au moins 20 arrivées (' + n + ').' };
    var N = champMoyen(cs), c = compter(cs);
    var pPaire = 20 / (N * (N - 1)), attendu = n * pPaire;        // 2 numéros donnés tous deux dans les 5
    // Les plus fréquentes sont toujours montrées ; « signal » seulement si l'écart au hasard est net (x1,8).
    var ensemble = Object.keys(c.pc).map(function (p) { return { p: p.split('-').map(Number), obs: c.pc[p], att: attendu, signal: c.pc[p] >= Math.max(4, 1.8 * attendu) }; })
      .sort(function (x, y) { return y.obs - x.obs || x.p[0] - y.p[0]; }).slice(0, 8);
    // Jamais ensemble : deux numéros fréquents séparément, presque jamais réunis.
    var freq = Object.keys(c.nc).map(Number).filter(function (x) { return c.nc[x] >= n * 5 / N; }), jamais = [];
    freq.forEach(function (x, i) {
      freq.slice(i + 1).forEach(function (y) {
        var att = c.nc[x] * c.nc[y] / n * (4 / (N - 1)) / (5 / N), obs = c.pc[cle(x, y)] || 0;
        if (att >= 3 && obs <= att * 0.5) jamais.push({ p: x < y ? [x, y] : [y, x], obs: obs, att: att, signal: obs <= att * 0.25 });
      });
    });
    jamais.sort(function (x, y) { return x.obs / x.att - y.obs / y.att || y.att - x.att; });
    // Contrôle honnête : les paires repérées sur la 1re moitié se retrouvent-elles sur la 2e ?
    var moitie = Math.floor(n / 2), c1 = compter(cs.slice(0, moitie)), c2 = compter(cs.slice(moitie)), n2 = n - moitie;
    var rep = Object.keys(c1.pc).filter(function (p) { return c1.pc[p] >= Math.max(3, 1.8 * moitie * pPaire); });
    var obs2 = rep.reduce(function (s, p) { return s + (c2.pc[p] || 0); }, 0), att2 = rep.length * n2 * pPaire;
    // Numéros qui se suivent (ex. 5-6) : fréquence réelle comparée au hasard.
    var suite = cs.filter(function (c0) { var a = c0.arrivee; return a.some(function (x) { return a.indexOf(x + 1) >= 0; }); }).length;
    var Ni = Math.round(N), hasard = 1 - comb(Ni - 4, 5) / comb(Ni, 5);
    return { n: n, ok: true, champ: Math.round(N), attendu: attendu, ensemble: ensemble, jamais: jamais.slice(0, 10),
      controle: { paires: rep.length, rapport: att2 ? Math.round(10 * obs2 / att2) / 10 : null },
      suite: { obs: pct(suite, n), hasard: Math.round(100 * hasard) } };
  }
  function comb(n, k) { if (k > n || k < 0) return 0; var r = 1; for (var i = 1; i <= k; i++) r = r * (n - k + i) / i; return r; }
  // Paires du pronostic du jour concernées par une observation.
  function pairesDuJour(obs, prono) {
    if (!obs || !obs.ok || !prono) return { ensemble: [], jamais: [] };
    function dedans(x) { return prono.indexOf(x.p[0]) >= 0 && prono.indexOf(x.p[1]) >= 0; }
    function net(x) { return x.signal; }
    return { ensemble: obs.ensemble.filter(dedans).filter(net), jamais: obs.jamais.filter(dedans).filter(net) };
  }

  // ---------- Les 2-3 derniers (4e et 5e places) : sources qui les trouvent le plus souvent ----------
  function statDerniers(cs) {
    var s = {};
    cs.forEach(function (c) {
      var d = c.arrivee.slice(3, 5);
      c.sources.forEach(function (x) {
        if (x.id === 'nadiya' || x.top.length < 6) return;
        var t = s[x.id] || (s[x.id] = { id: x.id, nom: x.nom, jours: 0, deux: 0 });
        t.jours++;
        if (d.every(function (n) { return x.top.indexOf(n) >= 0; })) t.deux++;
      });
    });
    Object.keys(s).forEach(function (k) { s[k].taux = pct(s[k].deux, s[k].jours); });
    return s;
  }
  // Choix des derniers pour une course : chevaux en places 4 à 10 des meilleures sources, hors base Trio.
  function choisirDerniers(sources, stats, exclus) {
    var meilleures = sources.filter(function (x) { return stats[x.id] && stats[x.id].jours >= 10 && x.top.length >= 6; })
      .sort(function (x, y) { return stats[y.id].taux - stats[x.id].taux; }).slice(0, 3);
    var pts = {};
    meilleures.forEach(function (x) {
      x.top.slice(3, 10).forEach(function (n, i) { if (exclus.indexOf(n) < 0) pts[n] = (pts[n] || 0) + (7 - i) * stats[x.id].taux / 100; });
    });
    var chevaux = Object.keys(pts).map(Number).sort(function (x, y) { return pts[y] - pts[x] || x - y; }).slice(0, 3);
    return { chevaux: chevaux, sources: meilleures.map(function (x) { return stats[x.id]; }) };
  }
  // Mesure sur le passé, sans tricher : pour chaque course, seules les courses d'avant servent au calcul.
  // Réussite = au moins 1 des 3 chevaux finit 4e ou 5e. Comparée au hasard (3 chevaux tirés parmi les partants).
  function mesureDerniers(cs) {
    var essais = 0, ok = 0, hasard = 0;
    cs.forEach(function (c, i) {
      if (i < 15) return;
      var st = statDerniers(cs.slice(0, i)), exclus = P.classer(c.sources.filter(function (x) { return x.id !== 'nadiya'; })).slice(0, 3).map(function (x) { return x.n; });
      var ch = choisirDerniers(c.sources, st, exclus).chevaux;
      if (ch.length < 3) return;
      essais++;
      if (ch.some(function (n) { return c.arrivee.slice(3, 5).indexOf(n) >= 0; })) ok++;
      var N = c.partants >= 8 ? c.partants : 16;
      hasard += 1 - comb(N - 2, 3) / comb(N, 3);
    });
    return { essais: essais, taux: pct(ok, essais), hasard: essais ? Math.round(100 * hasard / essais) : 0 };
  }
  function derniers(data, a) {
    var cs = courses(data, a.date), st = statDerniers(cs), exclus = a.fusion ? a.fusion.trioBase : [];
    var r = choisirDerniers(a.sources, st, exclus), m = mesureDerniers(cs);
    return { chevaux: r.chevaux, sources: r.sources, mesure: m, classement: Object.keys(st).map(function (k) { return st[k]; }).filter(function (x) { return x.jours >= 10; }).sort(function (x, y) { return y.taux - x.taux; }) };
  }

  // ---------- Fiabilité du jour : moyenne des indices mesurés des sources qualifiées ----------
  function fiabilite(a) {
    var v = a.sources.filter(function (s) { return s.id !== 'nadiya' && a.qualifiees.indexOf(s.id) >= 0 && a.evals[s.id].indice !== null; })
      .map(function (s) { return a.evals[s.id].indice; });
    if (!v.length) return { indice: null, texte: 'OBSERVATION (pas assez d’arrivées vérifiées)' };
    var g = Math.round(v.reduce(function (x, y) { return x + y; }, 0) / v.length);
    return { indice: g, nb: v.length, statut: P.echelle(g) };
  }

  // ---------- Dernière minute : nouveau calcul de 4 h à 1 h avant le départ ----------
  function fenetre(jour, maintenant) {
    var h = minutes(jour && jour.course && jour.course.heure), t = minutes(maintenant);
    if (h === null || t === null) return { etat: 'inconnue' };
    var reste = h - t;
    if (reste > DM_MAX) return { etat: 'avant', ouvre: hm(h - DM_MAX), ferme: hm(h - DM_MIN) };
    if (reste >= DM_MIN) return { etat: 'ouverte', ferme: hm(h - DM_MIN) };
    return { etat: 'fermee', ferme: hm(h - DM_MIN) };
  }
  function hm(m) { return String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'); }
  // Enregistre la photo du matin (premier pronostic) puis la dernière minute ; appelé par le robot et l'APK.
  function instantanes(data, date, maintenant) {
    var j = data.jours[date];
    if (!j || j.arrivee) return P.figer(data, date, maintenant);
    var a = P.analyser(data, date);
    if (a.fusion) {
      if (!j.matin) j.matin = { quand: date + ' ' + maintenant, fusion: a.fusion.prono8, nb: a.sources.length };
      if (fenetre(j, maintenant).etat === 'ouverte') {
        var f = fiabilite(a), d = derniers(data, a);
        j.dm = { quand: date + ' ' + maintenant, fusion: a.fusion.prono8, nb: a.sources.length, derniers: d.chevaux, fiab: f.indice === null ? -1 : f.indice };
      }
    }
    return P.figer(data, date, maintenant);
  }
  function changements(avant, apres) {
    if (!avant || !apres) return null;
    return { entrent: apres.filter(function (n) { return avant.indexOf(n) < 0; }), sortent: avant.filter(function (n) { return apres.indexOf(n) < 0; }),
      baseOr: avant[0] !== apres[0] ? { avant: avant[0], apres: apres[0] } : null };
  }

  // ---------- Assistant : explique le pronostic en clair (règles, aucune IA, aucune API) ----------
  function assistant(a, x) {
    var l = [], f = a.fusion, fi = x.fiab, j = a.jour;
    function dit(type, t) { l.push({ type: type, texte: t }); }
    if (!f) { dit('alerte', 'Pas encore de pronostic pour ce jour : les sources ne sont pas publiées. Reviens après la mise à jour.'); }
    else {
      dit('info', 'Statut ' + (a.statut === 'DEFINITIF' ? 'DÉFINITIF' : 'PRÉLIMINAIRE') + ' : ' + a.sources.length + ' source(s) analysée(s), dont ' + a.qualifiees.length + ' qualifiée(s).' + (j.nadiya ? '' : ' Nadiya manque : le pronostic ne peut pas être définitif.'));
      dit('info', 'Base Or ' + f.or + ' : citée 1re ou 2e par ' + f.orPresence + ' source(s) sur ' + f.nbSources + '. Base Argent ' + f.argent + '.');
      if (fi.indice === null) dit('alerte', 'Fiabilité pas encore mesurable : prudence, mise minimale.');
      else if (fi.indice < SEUIL_MATIN) dit('alerte', 'Fiabilité ' + fi.indice + ' % : sous le seuil de ' + SEUIL_MATIN + ' %. Conseil : ne pas jouer ou petit Couplé seulement.');
      else dit('ok', 'Fiabilité ' + fi.indice + ' % (' + fi.statut + ') : moyenne mesurée de ' + fi.nb + ' source(s) qualifiée(s).');
      if (f.piege) dit('info', 'Cheval piège ' + f.piege + ' : toujours gardé dans les 8, ne jamais l’éliminer.');
      var pj = x.paires;
      pj.ensemble.forEach(function (p) { dit('info', 'Observation : ' + p.p.join(' et ') + ' sont souvent arrivés ensemble (' + p.obs + ' fois, le hasard en donne ' + p.att.toFixed(1).replace('.', ',') + ').'); });
      pj.jamais.forEach(function (p) { dit('alerte', 'Observation : ' + p.p.join(' et ') + ' ne sont presque jamais arrivés ensemble (' + p.obs + ' fois pour ' + p.att.toFixed(1).replace('.', ',') + ' attendues) : éviter de les associer seuls dans un Couplé.'); });
      var dr = x.derniers;
      if (dr.chevaux.length) dit('info', 'Pour les 4e et 5e places, ' + dr.sources.map(function (s) { return s.nom + ' (' + s.taux + ' %)'; }).join(', ') + ' propose(nt) ' + dr.chevaux.join(' - ') + '.' +
        (dr.mesure.essais ? ' Sur ' + dr.mesure.essais + ' courses, au moins un des 3 a fini 4e ou 5e dans ' + dr.mesure.taux + ' % des cas (hasard : ' + dr.mesure.hasard + ' %).' : ''));
      var w = x.fenetre;
      if (w.etat === 'avant') dit('info', 'Dernière minute disponible de ' + w.ouvre + ' à ' + w.ferme + ' : actualise à ce moment pour voir les changements.');
      else if (w.etat === 'ouverte') dit('ok', 'Dernière minute ouverte jusqu’à ' + w.ferme + ' : actualise pour les dernières sources.');
      var ch = x.changements;
      if (ch && (ch.entrent.length || ch.baseOr)) dit('alerte', 'Changement depuis le matin : ' + (ch.baseOr ? 'Base Or ' + ch.baseOr.avant + ' → ' + ch.baseOr.apres + '. ' : '') + (ch.entrent.length ? 'Entrent ' + ch.entrent.join('-') + ', sortent ' + ch.sortent.join('-') + '.' : ''));
    }
    dit('jeu', 'Le jeu de hasard ne doit pas devenir une addiction. Fixe ton budget avant de jouer et ne cherche jamais à te refaire.');
    return l;
  }

  // Tout ce qu'il faut pour l'affichage d'un jour.
  function etudier(data, a, maintenant) {
    var x = { fiab: fiabilite(a), paires: null, derniers: derniers(data, a), fenetre: fenetre(a.jour, maintenant), obs: paires(data, a.date) };
    x.paires = pairesDuJour(x.obs, a.fusion && a.fusion.prono8);
    x.changements = a.jour.matin && a.jour.dm ? changements(a.jour.matin.fusion, a.jour.dm.fusion) : null;
    x.assistant = assistant(a, x);
    return x;
  }

  var api = { SEUIL_MATIN: SEUIL_MATIN, SEUIL_DM: SEUIL_DM, courses: courses, paires: paires, pairesDuJour: pairesDuJour, statDerniers: statDerniers,
    derniers: derniers, mesureDerniers: mesureDerniers, fiabilite: fiabilite, fenetre: fenetre, instantanes: instantanes, changements: changements,
    assistant: assistant, etudier: etudier };
  if (typeof module !== 'undefined') module.exports = api; else root.Obs = api;
})(this);
