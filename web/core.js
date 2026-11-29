// Calculs Phenix : partagés par l'application, la construction et les tests.
(function (root) {
  var TZ = 'Africa/Ouagadougou', SEUIL = 50, MIN_HISTO = 3;
  var ATTENDUES = ['Canalturf','Equidia Notre Choix','Geny / Presse','Prono Turf Gratuit','Fréquence Turf','Turfoo','PMUB Canal','PMU Continent (gratuit)'];

  function aujourdhui(d) {
    return new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).format(d || new Date());
  }
  function heure(d) {
    return new Intl.DateTimeFormat('fr-FR', { timeZone: TZ, hour: '2-digit', minute: '2-digit' }).format(d || new Date());
  }
  function dateLongue(iso) {
    var s = new Intl.DateTimeFormat('fr-FR', { timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(iso + 'T12:00:00Z'));
    return s.charAt(0).toUpperCase() + s.slice(1);
  }
  // "8-5-4" -> [8,5,4]. Refuse hors 1..20 et doublons (retourne null).
  function lire(txt) {
    var t = String(txt || '').trim();
    if (!t) return [];
    var n = t.split(/[^0-9]+/).filter(Boolean).map(Number);
    if (!n.length || n.some(function (x) { return x < 1 || x > 20; }) || new Set(n).size !== n.length) return null;
    return n;
  }
  function nums(a, max) {
    var out = [];
    (Array.isArray(a) ? a : []).forEach(function (x) {
      if (Number.isInteger(x) && x >= 1 && x <= 20 && out.indexOf(x) < 0 && out.length < (max || 10)) out.push(x);
    });
    return out;
  }
  function texte(v, n) { return typeof v === 'string' ? v.slice(0, n || 80) : ''; }

  // Nettoie toute donnée venant d'une synchronisation ou d'un collage.
  function nettoyer(data) {
    var out = { version: 1, jours: {}, declares: {} };
    if (!data || typeof data.jours !== 'object' || !data.jours) throw new Error('Format de données invalide');
    Object.keys(data.declares || {}).slice(0, 30).forEach(function (k) {
      var v = data.declares[k];
      if (/^[a-z0-9]{1,30}$/.test(k) && typeof v === 'number' && v >= 0 && v <= 100) out.declares[k] = v;
    });
    Object.keys(data.jours).forEach(function (d) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) return;
      var j = data.jours[d] || {}, r = {};
      if (j.course) {
        r.course = {};
        ['hippodrome','code','nom','type','distance','terrain','heure'].forEach(function (k) { r.course[k] = texte(j.course[k]); });
        r.course.partants = Number.isInteger(j.course.partants) ? j.course.partants : 0;
      }
      if (j.nadiya) {
        var base = nums(j.nadiya.base, 2), pronos = nums(j.nadiya.pronos, 8), s = nums([j.nadiya.surprise], 1)[0] || 0;
        if (base.length) r.nadiya = { base: base, pronos: pronos, surprise: s };
      }
      if (Array.isArray(j.sources)) {
        r.sources = j.sources.slice(0, 20).map(function (s) {
          return { id: texte(s && s.id, 30), nom: texte(s && s.nom, 50), top: nums(s && s.top), statut: s && s.statut === 'observation' ? 'observation' : 'qualifiee' };
        }).filter(function (s) { return s.id && s.nom && s.top.length; });
      }
      if (j.testPmuc) r.testPmuc = { choix: nums(j.testPmuc.choix, 8), synthese: nums(j.testPmuc.synthese, 8), tocards: nums(j.testPmuc.tocards, 4) };
      var a = nums(j.arrivee, 5);
      if (a.length === 5) r.arrivee = a;
      out.jours[d] = r;
    });
    return out;
  }
  function fusionnerDonnees() {
    var out = { version: 1, jours: {}, declares: {} };
    Array.prototype.slice.call(arguments).forEach(function (d) {
      if (!d) return;
      Object.assign(out.declares, d.declares);
      Object.keys(d.jours).forEach(function (k) { out.jours[k] = Object.assign({}, out.jours[k], d.jours[k]); });
    });
    return out;
  }

  function completNadiya(n) {
    if (!n) return [];
    var out = [];
    n.base.concat(n.pronos, n.surprise ? [n.surprise] : []).forEach(function (x) { if (out.indexOf(x) < 0) out.push(x); });
    return out;
  }
  function listeSources(jour) {
    var l = [];
    if (jour && jour.nadiya) l.push({ id: 'nadiya', nom: 'Nadiya (Méthode 1)', top: completNadiya(jour.nadiya), statut: 'qualifiee' });
    return l.concat((jour && jour.sources) || []);
  }

  // Indice Trio : au moins 2 chevaux du Trio dans les 5 premiers. Indice Quarté : au moins 3 du Quarté.
  // Global = moyenne des deux. filtre = { cle: 'type'|'terrain'|'hippodrome'|'distance', valeur }
  function fiabilites(data, avant, filtre) {
    var f = {};
    function dans(top, a) { return top.filter(function (n) { return a.indexOf(n) >= 0; }).length; }
    Object.keys(data.jours).sort().forEach(function (d) {
      var j = data.jours[d];
      if (d >= avant || !j.arrivee) return;
      if (filtre && (!j.course || j.course[filtre.cle] !== filtre.valeur)) return;
      listeSources(j).forEach(function (s) {
        if (s.top.length < 3) return;
        var x = f[s.id] || (f[s.id] = { nom: s.nom, courses: 0, trioOk: 0, quarteOk: 0, quarteN: 0 });
        x.courses++;
        if (dans(s.top.slice(0, 3), j.arrivee) >= 2) x.trioOk++;
        if (s.top.length >= 4) { x.quarteN++; if (dans(s.top.slice(0, 4), j.arrivee) >= 3) x.quarteOk++; }
      });
    });
    Object.keys(f).forEach(function (k) {
      var x = f[k], t = 100 * x.trioOk / x.courses, q = x.quarteN ? 100 * x.quarteOk / x.quarteN : null;
      x.trio = Math.round(t); x.quarte = q === null ? null : Math.round(q);
      x.global = Math.round((q === null ? t : (t + q) / 2) * 10) / 10;
    });
    return f;
  }
  function echelle(g) {
    return g >= 90 ? 'EXCELLENT' : g >= 80 ? 'TRÈS BON' : g >= 70 ? 'BON' : g >= 60 ? 'MOYEN +' : g >= SEUIL ? 'LIMITE' : 'ÉLIMINÉ';
  }
  // Calculé dès 3 jours vérifiés ; sinon indice déclaré dans le dossier ; sinon observation.
  function evaluer(data, s, f) {
    var x = f[s.id], jours = x ? x.courses : 0, decl = data.declares && data.declares[s.id];
    if (jours >= MIN_HISTO) return { indice: x.global, origine: 'calculé', jours: jours, statut: echelle(x.global), qualifiee: x.global >= SEUIL };
    if (typeof decl === 'number') return { indice: decl, origine: 'déclaré', jours: jours, statut: echelle(decl), qualifiee: decl >= SEUIL };
    return { indice: null, origine: '', jours: jours, statut: 'OBSERVATION', qualifiee: false };
  }
  // Points 4-3-2-1. Égalité : nombre de sources, puis rang Nadiya, puis numéro.
  function classer(sources, poids) {
    var m = {}, nad = (sources.filter(function (s) { return s.id === 'nadiya'; })[0] || { top: [] }).top;
    sources.forEach(function (s) {
      s.top.slice(0, 4).forEach(function (n, i) {
        var x = m[n] || (m[n] = { n: n, pts: 0, nb: 0 });
        x.pts += (4 - i) * (poids ? poids(s) : 1); x.nb++;
      });
    });
    function rang(n) { var i = nad.indexOf(n); return i < 0 ? 99 : i; }
    return Object.keys(m).map(function (k) { return m[k]; }).sort(function (a, b) {
      return b.pts - a.pts || b.nb - a.nb || rang(a.n) - rang(b.n) || a.n - b.n;
    });
  }
  function synthese(sources, min) {
    var s = sources.slice(0, 10);
    var complets = s.filter(function (x) { return x.top.length >= 4; }).length;
    if (complets < 2) return { ok: false, raison: 'Refusée : moins de 2 sources avec un Top 4 vérifié (' + complets + ').' };
    if (s.length < min) return { ok: false, raison: 'Refusée : ' + s.length + ' sources, il en faut au moins ' + min + '.' };
    var c = classer(s);
    return { ok: true, classement: c, ordre: c.map(function (x) { return x.n; }), nb: s.length, noms: s.map(function (x) { return x.nom; }) };
  }

  function analyser(data, date) {
    var jour = data.jours[date] || {}, f = fiabilites(data, date), sources = listeSources(jour);
    // Les plus fiables d'abord : la synthèse élargie ne garde que 10 sources.
    var rang = function (s) { if (s.id === 'nadiya') return 1000; var v = evaluer(data, s, f); return v.indice === null ? -1 : v.indice; };
    sources = sources.map(function (s, i) { return [s, rang(s), i]; }).sort(function (a, b) { return b[1] - a[1] || a[2] - b[2]; }).map(function (x) { return x[0]; });
    var evals = {};
    sources.forEach(function (s) {
      var v = evaluer(data, s, f);
      if (s.id === 'nadiya') v.qualifiee = true; // officielle : jamais remplacée
      else if (s.statut === 'observation' && v.origine !== 'calculé') v.qualifiee = false;
      evals[s.id] = v;
    });
    var qual = sources.filter(function (s) { return evals[s.id].qualifiee; });
    var q = synthese(qual, 2), e = synthese(sources, 3);
    if (e.ok) e.provisoire = qual.length < sources.length;
    var nad = jour.nadiya || null, piege = nad && nad.surprise ? nad.surprise : 0;
    var statut = !sources.length ? 'MANQUANT' : nad && qual.length >= 2 ? 'DEFINITIF' : 'PRELIMINAIRE';

    var fusion = null, ref = e.ok ? e : q.ok ? q : null;
    if (ref || nad) {
      var ordre = (ref ? ref.ordre : completNadiya(nad)).filter(function (n) { return n !== piege; }).slice(0, 7);
      if (ref && ref.ordre.indexOf(piege) >= 0 && ref.ordre.indexOf(piege) < 7) ordre = ref.ordre.slice(0, 8);
      var cite = {};
      sources.forEach(function (s) { s.top.forEach(function (n) { cite[n] = (cite[n] || 0) + 1; }); });
      var nadOrdre = completNadiya(nad);
      function r(n) { var i = nadOrdre.indexOf(n); return i < 0 ? 99 : i; }
      Object.keys(cite).map(Number).sort(function (a, b) { return cite[b] - cite[a] || r(a) - r(b) || a - b; }).forEach(function (n) {
        var place = piege && ordre.indexOf(piege) < 0 ? 7 : 8;
        if (ordre.length < place && ordre.indexOf(n) < 0 && n !== piege) ordre.push(n);
      });
      if (piege && ordre.indexOf(piege) < 0) ordre.push(piege);
      var or = ordre[0], argent = ordre[1];
      fusion = {
        prono8: ordre, trioBase: ordre.slice(0, 3), quarteBase: ordre.slice(0, 4),
        or: or, argent: argent, couple: ordre.slice(0, 2), trio4: ordre.slice(0, 4), quarte5: ordre.slice(0, 5),
        champ: ordre.slice(1, 5), piege: piege,
        orPresence: sources.filter(function (s) { var i = s.top.indexOf(or); return i === 0 || i === 1; }).length,
        nbSources: sources.length, source: ref ? 'synthèse' : 'Nadiya seule'
      };
    }

    var validees = nad ? nad.base.filter(function (n) {
      return qual.some(function (s) { return s.id !== 'nadiya' && s.top.slice(0, 4).indexOf(n) >= 0; });
    }) : [];
    var seuilReg = Math.max(2, Math.ceil(qual.length / 2));
    var reguliers = classer(qual).filter(function (x) { return x.nb >= seuilReg; }).map(function (x) { return x.n; });

    var contextes = [];
    ['type', 'terrain', 'hippodrome', 'distance'].forEach(function (cle) {
      var v = jour.course && jour.course[cle];
      if (v) contextes.push({ cle: cle, valeur: v, fiab: fiabilites(data, date, { cle: cle, valeur: v }) });
    });
    var histo = Object.keys(data.jours).filter(function (d) { return d < date && data.jours[d].arrivee && listeSources(data.jours[d]).length; }).length;
    var appr = histo ? classer(sources, function (s) {
      var vals = contextes.slice(0, 2).map(function (c) { return c.fiab[s.id]; }).filter(function (x) { return x && x.courses >= MIN_HISTO; }).map(function (x) { return x.global; });
      var g = vals.length ? vals.reduce(function (a, b) { return a + b; }, 0) / vals.length : evals[s.id].indice;
      return 0.5 + (g === null ? 0.5 : g / 100);
    }).slice(0, 8).map(function (x) { return x.n; }) : [];

    return { date: date, jour: jour, sources: sources, qualifiees: qual.map(function (s) { return s.id; }), fiab: f, evals: evals, contextes: contextes,
      qualifiee: q, elargie: e, fusion: fusion, statut: statut, validees: validees, reguliers: reguliers,
      apprentissage: appr, histo: histo,
      manquantes: ATTENDUES.filter(function (n) {
        var cle = n.split(/[ /(]/)[0].toLowerCase();
        return !sources.some(function (s) { return s.nom.toLowerCase().indexOf(cle) === 0; });
      }) };
  }

  function comb(n, k) { if (k > n) return 0; var r = 1; for (var i = 1; i <= k; i++) r = r * (n - k + i) / i; return Math.round(r); }
  function mises(fusion, unite) {
    if (!fusion || fusion.prono8.length < 5) return [];
    var l = [
      ['Couplé', fusion.couple, comb(fusion.couple.length, 2)],
      ['Trio en 4', fusion.trio4, comb(4, 3)],
      ['Quarté en 5', fusion.quarte5, comb(5, 4)],
      ['Tiercé base ' + fusion.or, fusion.champ, comb(fusion.champ.length, 2)]
    ].map(function (x) { return { nom: x[0], chevaux: x[1], combis: x[2], total: x[2] * unite }; });
    l.push({ nom: 'Couplé + Trio', chevaux: [], combis: l[0].combis + l[1].combis, total: l[0].total + l[1].total });
    return l;
  }
  function score(prono, arrivee) {
    var top5 = prono.slice(0, 8).filter(function (n) { return arrivee.indexOf(n) >= 0; }).length;
    return { dans8: top5, bases: prono.slice(0, 2).filter(function (n) { return arrivee.slice(0, 3).indexOf(n) >= 0; }).length };
  }

  var MOTS = { un:1, deux:2, trois:3, quatre:4, cinq:5, six:6, sept:7, huit:8, neuf:9, dix:10, onze:11, douze:12, treize:13, quatorze:14, quinze:15, seize:16,
    one:1, two:2, three:3, four:4, five:5, seven:7, eight:8, nine:9, ten:10, eleven:11, twelve:12, thirteen:13, fourteen:14, fifteen:15, sixteen:16 };
  // Lit une transcription à partir du mot "base". Le résultat doit toujours être relu.
  function extraireNadiya(txt) {
    var t = String(txt || '').toLowerCase().replace(/\d{1,2}[:h]\d{2}(:\d{2})?/g, ' ').replace(/\d+[\/.]\d+([\/.]\d+)?/g, ' ')
      .replace(/dix[- ]sept/g, ' 17 ').replace(/dix[- ]huit/g, ' 18 ').replace(/dix[- ]neuf/g, ' 19 ');
    var i = t.indexOf('base');
    if (i < 0) return null;
    var out = [];
    (t.slice(i).match(/[a-zéè]+|\d+/g) || []).forEach(function (m) {
      var n = /^\d+$/.test(m) ? +m : MOTS[m];
      if (n >= 1 && n <= 20 && out.indexOf(n) < 0 && out.length < 8) out.push(n);
    });
    if (out.length < 8) return null;
    return { base: out.slice(0, 2), pronos: out.slice(2, 7), surprise: out[7] };
  }

  // Saisie rapide, ex : « 12-1 / 10-3-6-9-15 surprise 4 » (2 bases, 5 pronos, 1 surprise). Tout ou rien.
  function lireNadiyaCourt(txt) {
    var t = String(txt || '').slice(0, 200).replace(/^[^\d]*:/, ' ');
    var n = (t.match(/\d+/g) || []).map(Number);
    if (n.length !== 8 || n.some(function (x, i) { return x < 1 || x > 20 || n.indexOf(x) !== i; })) return null;
    return { base: n.slice(0, 2), pronos: n.slice(2, 7), surprise: n[7] };
  }

  // Revue de presse collée : une source par ligne (« Equidia 8-2-11-9 » ou ligne de tableau). Rien n'est complété.
  var MEDIAS = [['zeturf','ZEturf','ze ?turf(?: \\([^)]*\\))?'],['canalturf','Canalturf','canal ?turf(?:\\.com)?'],['equidia','Equidia Notre Choix','(?:expert )?equidia(?: notre choix)?'],['redequidia','Rédaction Equidia','r[ée]daction equidia'],
    ['leparisien','Le Parisien','le parisien'],['neoturf','Néo Turf IA','n[ée]o[- ]?turf(?: ia)?'],['sudouest','Sud Ouest','sud[- ]ouest'],['alsace','L’Alsace','l[’\']alsace'],
    ['genybet','Geny / Presse (Genybet)','geny(?: ?bet| ?/ ?presse)?'],['turfoo','Turfoo','turfoo'],['europe1','Europe 1','europe ?1'],['zoneturf','Zone-Turf','zone[- ]?turf(?:\\.fr)?'],
    ['ouestfrance','Ouest-France','ouest[- ]france'],['turfomania','Turfomania','turfomania(?: \\([^)]*\\))?'],['rdj','Rue des Joueurs','rdj(?: \\([^)]*\\))?|rue des joueurs'],
    ['ptg','Prono Turf Gratuit','prono[- ]turf[- ]gratuit'],['ft','Fréquence Turf','fr[ée]quence[- ]turf'],['pmucontinent','PMU Continent (gratuit) Notre Choix','pmu[- ]continent'],['pmubcanal','PMUB Canal','pmub(?: canal)?']];
  function lireRevue(txt) {
    var sources = [], arrivee = [], ignorees = [];
    String(txt || '').slice(0, 5000).split(/\n/).forEach(function (brut) {
      var l = brut.replace(/^[\s|*#>•-]+|[\s|*.]+$/g, '').replace(/\*/g, '');
      if (!l) return;
      function suite(motif) {
        var m = l.match(new RegExp('^(?:' + motif + ')(?![a-z0-9])', 'i'));
        if (!m) return null;
        var reste = l.slice(m[0].length);
        return /^[\s|:·,;–—-]*\d[\d\s|:·,;–—-]*$/.test(reste) ? lire(reste) : null;
      }
      var a = suite('arriv[ée]e(?: officielle)?');
      if (a && a.length === 5) { arrivee = a; return; }
      for (var i = 0; i < MEDIAS.length; i++) {
        var m = MEDIAS[i], n = suite(m[2]);
        if (n && n.length >= 3 && n.length <= 10) {
          sources = sources.filter(function (s) { return s.id !== m[0]; }).concat([{ id: m[0], nom: m[1], top: n, statut: 'observation' }]);
          return;
        }
      }
      ignorees.push(brut.trim().slice(0, 60));
    });
    return { sources: sources, arrivee: arrivee, ignorees: ignorees };
  }

  var api = { lireRevue: lireRevue, TZ: TZ, SEUIL: SEUIL, aujourdhui: aujourdhui, heure: heure, dateLongue: dateLongue, lire: lire, nettoyer: nettoyer,
    fusionnerDonnees: fusionnerDonnees, completNadiya: completNadiya, listeSources: listeSources, fiabilites: fiabilites, echelle: echelle,
    analyser: analyser, mises: mises, score: score, extraireNadiya: extraireNadiya, lireNadiyaCourt: lireNadiyaCourt };
  if (typeof module !== 'undefined') module.exports = api; else root.Phenix = api;
})(this);
