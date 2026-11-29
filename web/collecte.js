// Recherche automatique : pronostics de presse + arrivées. Partagé par l'APK et le robot.
// Règles : rien d'inventé ; arrivée retenue seulement si deux sites concordent ;
// une course commencée ou passée ne voit jamais ses listes remplacées (pas de triche après coup).
(function (root) {
  var P = typeof module !== 'undefined' ? require('./core.js') : root.Phenix;
  var MOIS = ['janvier','février','mars','avril','mai','juin','juillet','août','septembre','octobre','novembre','décembre'];
  var JOURS = ['dimanche','lundi','mardi','mercredi','jeudi','vendredi','samedi'];
  function sansAccent(s) { return s.normalize('NFD').replace(/[̀-ͯ]/g, ''); }
  function parties(date) {
    var d = new Date(date + 'T12:00:00Z');
    return { j: JOURS[d.getUTCDay()], n: d.getUTCDate(), m: MOIS[d.getUTCMonth()], mm: date.slice(5, 7), a: d.getUTCFullYear() };
  }
  // Variantes du numéro de jour dans les adresses (5, 05, 1er).
  function variantes(date, modele) {
    var p = parties(date), n = [String(p.n)];
    if (p.n < 10) n.push('0' + p.n);
    if (p.n === 1) n.push('1er');
    return n.map(function (x) { return modele(p.j, x, sansAccent(p.m), p.a); });
  }
  function urlsRevue(date) {
    return variantes(date, function (j, n, m, a) { return 'https://frequence-turf.fr/pronostics-de-la-presse-pour-le-quinte-du-' + j + '-' + n + '-' + m + '-' + a + '/'; });
  }
  function urlsPresse(date) {
    return variantes(date, function (j, n, m, a) { return 'https://prono-turf-gratuit.fr/presse-pmu/meilleurs-pronostics-de-la-presse-quinte-du-' + j + '-' + n + '-' + m + '-' + a + '/'; });
  }
  function urlsArrivee(date) {
    var p = parties(date);
    return {
      a: ['https://www.quinturf.fr/resultats/resultats-quinte-' + String(p.n).padStart(2, '0') + '-' + p.mm + '-' + String(p.a).slice(2)],
      b: variantes(date, function (j, n, m, a) { return 'https://www.touslesresultats.com/quinte/resultats/resultats-quinte-arrivee-du-' + j + '-' + n + '-' + m + '-' + a + '.html'; })
    };
  }
  function texte(h) {
    return h.replace(/<[^>]+>/g, ' ').replace(/&nbsp;|&#160;/g, ' ').replace(/&rsquo;|&#8217;|&#039;|&#39;/g, '’').replace(/&eacute;/g, 'é').replace(/&#8211;|&ndash;/g, '–').replace(/\s+/g, ' ').trim();
  }
  // Liste « 9,10,11,12,13 » : remplissage probable, écartée.
  function suspecte(l) { return l.some(function (_, i) { return i + 4 < l.length && [1,2,3,4].every(function (k) { return l[i + k] === l[i] + k; }); }); }
  function ajoute(liste, nom, numeros) {
    var s = P.lireRevue(nom + ' ' + numeros.join('-')).sources[0];
    if (s && !suspecte(s.top) && !liste.some(function (x) { return x.id === s.id; })) liste.push(s);
  }
  // frequence-turf : un titre H3 par média suivi d'une liste ordonnée.
  function extraireRevue(html) {
    var sources = [], titres = [], re = /<h([23])\b[^>]*>([\s\S]*?)<\/h\1>/gi, t, dans = false;
    while ((t = re.exec(html))) titres.push(t);
    titres.forEach(function (t, i) {
      var nom = texte(t[2]);
      if (t[1] === '2') { dans = /pronostics quint[ée]\+? du jour/i.test(nom); return; }
      if (!dans) return;
      var ol = html.slice(t.index + t[0].length, i + 1 < titres.length ? titres[i + 1].index : html.length).match(/<ol\b[^>]*>([\s\S]*?)<\/ol>/i);
      if (!ol) return;
      var v = (ol[1].match(/<li\b[^>]*>[\s\S]*?<\/li>/gi) || []).map(function (li) { return texte(li).match(/^(?:n°\s*)?(\d{1,2})(?!\d)/i); });
      if (v.length && v.every(Boolean)) ajoute(sources, nom, v.map(function (x) { return x[1]; }));
    });
    return sources;
  }
  // prono-turf-gratuit : tableau « média | 8 numéros ».
  function extrairePresse(html) {
    var sources = [], i = html.search(/<td[^>]*>\s*(?:<strong>)?\s*Expert Equidia/i);
    if (i < 0) return sources;
    var debut = html.lastIndexOf('<table', i), table = html.slice(debut, html.indexOf('</table>', i));
    (table.match(/<tr\b[\s\S]*?<\/tr>/gi) || []).forEach(function (tr) {
      var c = (tr.match(/<td\b[\s\S]*?<\/td>/gi) || []).map(texte);
      if (c.length >= 4 && c.slice(1).every(function (x) { return /^\d{1,2}$/.test(x); })) ajoute(sources, c[0], c.slice(1));
    });
    return sources;
  }
  function extraireCourse(html) {
    var m = texte(html).match(/Hippodrome (?:de |d[’'])([^-–]{2,40}?) [-–] (Prix [^-–]{2,60}?) [-–] Quinté du .{0,60}?réunion PMU n[º°o]\s?(\d+), course n[º°o]\s?(\d+) à (\d{1,2})h(\d\d) [-–] (\d{1,2}) partants/i);
    return m ? { hippodrome: m[1].trim(), nom: m[2].trim(), code: 'R' + m[3] + 'C' + m[4], heure: m[5].padStart(2, '0') + ':' + m[6], partants: +m[7], type: '', distance: '', terrain: '' } : null;
  }
  // PMU Continent : partie GRATUITE seulement (« Notre Choix »), jamais les sections abonnés.
  function extrairePmuc(html, date) {
    var t = texte(html), p = date.split('-'), i = t.search(new RegExp('COURSE DU \\S+ ' + p[2] + '/' + p[1] + '/' + p[0], 'i'));
    if (i < 0) return null;
    var bloc = t.slice(i + 9), fin = bloc.search(/COURSE DU |PRONOSTICS GAGNANTS/i);
    bloc = fin < 0 ? bloc.slice(0, 600) : bloc.slice(0, fin);
    function liste(re) { var m = bloc.match(re), n = m && P.lire(m[1]); return n && n.length ? n : []; }
    var r = { choix: liste(/Notre Choix\s*:\s*([\d\s-]*\d)/i), synthese: liste(/La Synth[èe]se\s*:\s*([\d\s-]*\d)/i), tocards: liste(/Tocards du jour\s*:\s*([\d\s-]*\d)/i) };
    return r.choix.length ? r : null;
  }
  // Turfin : page du jour (provisoire avant 10h) ou page de course archivée (figée avant le départ). La date est contrôlée.
  function dateEcrite(t, date) { var p = parties(date); return new RegExp(p.j + ' (?:0?' + p.n + '|1er) ' + p.m + ' ' + p.a, 'i').test(t); }
  function turfinJour(html, date) {
    var t = texte(html.replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' ')), p = parties(date);
    if (!new RegExp('Pronostic du Quinté\\+ du ' + p.j + ' (?:0?' + p.n + '|1er) ' + p.m + ' ' + p.a, 'i').test(t)) return null;
    var re = /(?:^| )(\d)(?:er|e) (\d{1,2}) [^0-9]{1,60}?note Turfin \d{1,3}/g, m, l = [];
    while ((m = re.exec(t)) && l.length < 8) if (+m[1] === l.length + 1) l.push(+m[2]);
    var n = l.length >= 4 && P.lire(l.join('-'));
    return n || null;
  }
  function turfinArchive(html, date) {
    var t = texte(html.replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' '));
    if (!dateEcrite(t, date) || !/avant le départ/i.test(t)) return null;
    var m = t.match(/Couverture 7 \(élargie\) (\d{1,2}(?:-\d{1,2}){6})/), n = m && P.lire(m[1]);
    return n || null;
  }
  function turfinLien(html, date) {
    var m = html.match(new RegExp('href="(/course/' + date + '/[a-z0-9-]+)"'));
    return m ? 'https://turfin.fr' + m[1] : null;
  }
  function cinq(l) { var n = P.lire(l.join('-')); return n && n.length === 5 ? n : null; }
  // La page doit porter la bonne date, sinon rien n'est retenu.
  function arriveeQuinturf(html, date) {
    var p = parties(date), i = html.search(new RegExp('Arrivée du Quinté du 0?' + p.n + ' ' + p.m + ' ' + p.a, 'i'));
    var h2 = i < 0 ? -1 : html.indexOf('<h2', i);
    if (h2 >= 0) i = h2 - 1;
    var j = html.indexOf('arrivee-grid', html.search(new RegExp('<h2>Arrivée du Quinté du 0?' + p.n + ' ' + p.m + ' ' + p.a, 'i')));
    if (i < 0 || j < 0 || !new RegExp('<h2>Arrivée du Quinté du 0?' + p.n + ' ' + p.m + ' ' + p.a, 'i').test(html)) return null;
    var fin = html.indexOf('<h3', j), re = /class="horse-num">\s*(\d{1,2})\s*</g, m, l = [], bloc = html.slice(j, fin < 0 ? j + 1500 : fin);
    while ((m = re.exec(bloc)) && l.length < 5) l.push(m[1]);
    return cinq(l);
  }
  function arriveeTLR(html, date) {
    var p = parties(date);
    var m = html.match(new RegExp('name="description" content="Arrivée du Quinté\\+? du ' + p.j + ' (?:0?' + p.n + '|1er) ' + p.m + ' ' + p.a + '[^"]*?: (\\d{1,2}(?: - \\d{1,2}){4})\\.', 'i'));
    return m ? cinq(m[1].split(' - ')) : null;
  }

  function jourAvant(date, k) { var d = new Date(date + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() - k); return d.toISOString().slice(0, 10); }
  // telecharger(url) -> Promise<texte HTML ou null>. Retourne { data, journal, lus }.
  async function rechercher(data, telecharger, options) {
    var o = options || {}, aujourd = o.date || P.aujourdhui(), maintenant = o.heure || P.heure();
    var out = P.nettoyer(data), journal = [], lus = 0;
    var pageContinent;
    async function continent() {
      if (pageContinent === undefined) pageContinent = await premier(['https://pmu-continent.blogspot.com/?m=1']);
      return pageContinent;
    }
    var pageHisto;
    async function turfin(date, passe) {
      if (!passe) { var h = await premier(['https://turfin.fr/pronostic/quinte-du-jour']); return h ? turfinJour(h, date) : null; }
      if (pageHisto === undefined) pageHisto = await premier(['https://turfin.fr/pronostic/quinte/historique']);
      var u = pageHisto && turfinLien(pageHisto, date), c = u ? await premier([u]) : null;
      return c ? turfinArchive(c, date) : null;
    }
    async function premier(urls) {
      for (var i = 0; i < urls.length; i++) {
        var h = null;
        try { h = await telecharger(urls[i]); } catch (e) { h = null; }
        if (h) return h;
      }
      return null;
    }
    for (var k = o.jours === undefined ? 7 : o.jours; k >= 0; k--) {
      var date = jourAvant(aujourd, k), j = out.jours[date] || {};
      var passe = date < aujourd, commence = !!j.arrivee || (date === aujourd && j.course && j.course.heure && maintenant >= j.course.heure);
      if (!passe || (j.sources || []).length < 8) {
        var ft = await premier(urlsRevue(date)), ptg = await premier(urlsPresse(date));
        var a = ft ? extraireRevue(ft) : [], b = ptg ? extrairePresse(ptg) : [];
        var ecarts = b.filter(function (s) { return a.some(function (x) { return x.id === s.id && x.top.slice(0, 4).join() !== s.top.slice(0, 4).join(); }); });
        var neuves = a.concat(b.filter(function (s) { return !a.some(function (x) { return x.id === s.id; }); }));
        var pc = await continent(), gratuit = pc ? extrairePmuc(pc, date) : null;
        if (gratuit) {
          j.testPmuc = passe || commence ? j.testPmuc || gratuit : gratuit;
          neuves.push({ id: 'pmucontinent', nom: 'PMU Continent (gratuit) Notre Choix', top: gratuit.choix, statut: 'qualifiee' });
        }
        if (neuves.length) {
          var anciennes = j.sources || [];
          j.sources = anciennes.map(function (s) {
            var n = !passe && !commence && neuves.filter(function (x) { return x.id === s.id; })[0];
            return n ? { id: s.id, nom: s.nom, top: n.top, statut: s.statut } : s;
          }).concat(neuves.filter(function (x) { return !anciennes.some(function (s) { return s.id === x.id; }); }));
          lus += neuves.length;
          journal.push(date + ' : ' + neuves.length + ' source(s) lue(s)' + (ecarts.length ? ', ' + ecarts.length + ' en désaccord entre les deux sites (' + ecarts.map(function (s) { return s.nom; }).join(', ') + ')' : ''));
        } else if (!passe) journal.push(date + ' : aucune source lue');
        var c = ptg && extraireCourse(ptg);
        if (c && !j.course) j.course = c;
      }
      var deja = (j.sources || []).filter(function (s) { return s.id === 'turfin'; })[0];
      if (!deja || (!passe && !commence)) {
        var tf = await turfin(date, passe);
        if (tf) {
          j.sources = (j.sources || []).filter(function (s) { return s.id !== 'turfin'; }).concat([{ id: 'turfin', nom: 'Turfin', top: tf, statut: 'qualifiee' }]);
          if (!deja) lus++;
          journal.push(date + ' : Turfin ' + tf.join('-'));
        }
      }
      if (!j.arrivee) {
        var u = urlsArrivee(date), ha = await premier(u.a), hb = await premier(u.b);
        var x = ha ? arriveeQuinturf(ha, date) : null, y = hb ? arriveeTLR(hb, date) : null;
        if (x && y && x.join() === y.join()) { j.arrivee = x; journal.push(date + ' : arrivée ' + x.join('-') + ' (2 sites concordants)'); }
        else if (x || y) journal.push(date + ' : arrivée à vérifier (' + (x && y ? 'les sites se contredisent' : 'un seul site') + ')');
      }
      if (Object.keys(j).length) out.jours[date] = j;
    }
    // Photo du matin, dernière minute (4 h à 1 h avant le départ) puis photo figée avant le départ.
    var O = typeof module !== 'undefined' ? require('./observations.js') : root.Obs;
    out = O ? O.instantanes(out, aujourd, maintenant) : P.figer(out, aujourd, maintenant);
    return { data: P.nettoyer(out), journal: journal, lus: lus };
  }
  var HOTES = ['frequence-turf.fr', 'prono-turf-gratuit.fr', 'www.quinturf.fr', 'www.touslesresultats.com', 'pmu-continent.blogspot.com', 'turfin.fr'];
  var api = { rechercher: rechercher, urlsRevue: urlsRevue, urlsPresse: urlsPresse, urlsArrivee: urlsArrivee, extraireRevue: extraireRevue,
    extrairePresse: extrairePresse, extraireCourse: extraireCourse, extrairePmuc: extrairePmuc, turfinJour: turfinJour, turfinArchive: turfinArchive, turfinLien: turfinLien, arriveeQuinturf: arriveeQuinturf, arriveeTLR: arriveeTLR, HOTES: HOTES };
  if (typeof module !== 'undefined') module.exports = api; else root.Collecte = api;
})(this);
