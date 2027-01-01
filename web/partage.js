// Partage du pronostic : image signée « Phenix-Pronostic · © phenix-226 » + texte.
// APK : PhenixNative.partager (feuille de partage Android). Navigateur : navigator.share, sinon téléchargement de l'image.
(function (root) {
  var L = 1080, H = 1350;
  function rond(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
  function boule(c, x, y, r, n, piege, bleu) {
    var g = c.createRadialGradient(x - r * .35, y - r * .4, r * .1, x, y, r);
    if (piege) { g.addColorStop(0, '#fff'); g.addColorStop(.25, '#c4b5fd'); g.addColorStop(.65, '#7c3aed'); g.addColorStop(1, '#2e1065'); }
    else if (bleu) { g.addColorStop(0, '#fff'); g.addColorStop(.25, '#bae6fd'); g.addColorStop(.65, '#38bdf8'); g.addColorStop(1, '#0c4a6e'); }
    else { g.addColorStop(0, '#fff'); g.addColorStop(.25, '#ffd54f'); g.addColorStop(.65, '#ff7a1a'); g.addColorStop(1, '#8a2500'); }
    c.save(); c.shadowColor = 'rgba(0,0,0,.6)'; c.shadowBlur = 24; c.shadowOffsetY = 12;
    c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill(); c.restore();
    c.fillStyle = piege ? '#fff' : bleu ? '#04213a' : '#2b1200'; c.font = '900 ' + Math.round(r * .95) + 'px system-ui,Arial'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText(String(n), x, y + 3);
  }
  function texte(c, t, x, y, taille, couleur, poids, align) {
    c.fillStyle = couleur; c.font = (poids || 700) + ' ' + taille + 'px system-ui,Arial'; c.textAlign = align || 'left'; c.textBaseline = 'alphabetic'; c.fillText(t, x, y);
  }
  // p = { titre, date, course, prono, piege, lignes:[[clé, valeur]], fiab, seuil, bleu }
  function dessiner(p) {
    var cv = document.createElement('canvas'); cv.width = L; cv.height = H;
    var c = cv.getContext('2d');
    var fond = c.createLinearGradient(0, 0, 0, H); fond.addColorStop(0, '#1a1036'); fond.addColorStop(.5, '#0b1020'); fond.addColorStop(1, '#05070f');
    c.fillStyle = fond; c.fillRect(0, 0, L, H);
    var halo = c.createRadialGradient(L * .85, 140, 10, L * .85, 140, 520); halo.addColorStop(0, 'rgba(255,122,26,.35)'); halo.addColorStop(1, 'rgba(255,122,26,0)');
    c.fillStyle = halo; c.fillRect(0, 0, L, H);
    // Logo + marque
    var lg = c.createRadialGradient(110, 120, 6, 110, 120, 60); lg.addColorStop(0, '#ffd54f'); lg.addColorStop(.5, '#ff3d00'); lg.addColorStop(1, '#5a1300');
    c.fillStyle = lg; rond(c, 60, 70, 100, 100, 28); c.fill();
    var titreG = c.createLinearGradient(190, 0, 760, 0); titreG.addColorStop(0, '#ffd54f'); titreG.addColorStop(.6, '#ff7a1a'); titreG.addColorStop(1, '#ff3d00');
    texte(c, 'Phenix-Pronostic', 190, 135, 72, titreG, 900);
    texte(c, 'Quinté+ · ' + p.date, 192, 178, 32, '#aab3d6', 600);
    // Carte
    c.fillStyle = 'rgba(255,255,255,.07)'; rond(c, 50, 230, L - 100, 960, 40); c.fill();
    c.strokeStyle = p.bleu ? 'rgba(124,196,255,.55)' : 'rgba(255,213,79,.55)'; c.lineWidth = 3; rond(c, 50, 230, L - 100, 960, 40); c.stroke();
    texte(c, p.titre, 100, 310, 44, p.bleu ? '#7cc4ff' : '#ffd54f', 900);
    texte(c, p.course, 100, 362, 30, '#f3f5ff', 600);
    if (p.fiab !== null && p.fiab >= 0) {
      var ok = p.fiab >= p.seuil;
      c.lineWidth = 16; c.strokeStyle = 'rgba(255,255,255,.12)'; c.beginPath(); c.arc(L - 170, 330, 64, 0, Math.PI * 2); c.stroke();
      c.strokeStyle = ok ? '#34d399' : '#ffb347'; c.beginPath(); c.arc(L - 170, 330, 64, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * p.fiab / 100); c.stroke();
      texte(c, p.fiab + ' %', L - 170, 342, 36, '#fff', 900, 'center');
      texte(c, ok ? 'fiabilité' : 'sous ' + p.seuil + ' %', L - 170, 425, 24, ok ? '#34d399' : '#ffb347', 700, 'center');
    }
    var r = 70, gx = (L - 100 - 4 * 2 * r) / 5;
    p.prono.slice(0, 8).forEach(function (n, i) {
      boule(c, 50 + gx + r + (i % 4) * (2 * r + gx), 530 + Math.floor(i / 4) * 175, r, n, n === p.piege, p.bleu);
    });
    var y = 840;
    p.lignes.forEach(function (l) {
      c.fillStyle = 'rgba(255,255,255,.08)'; c.fillRect(100, y + 18, L - 200, 2);
      texte(c, l[0], 100, y, 32, '#aab3d6', 600); texte(c, l[1], L - 100, y, 34, '#f3f5ff', 800, 'right'); y += 62;
    });
    texte(c, 'Analyse, pas certitude. Aucun gain garanti.', L / 2, 1160, 30, '#ffb347', 700, 'center');
    // Jeu responsable + signature
    texte(c, '♥ Le jeu de hasard ne doit pas devenir une addiction : joue avec retenue.', L / 2, 1250, 28, '#ff8a8e', 700, 'center');
    texte(c, 'Phenix-Pronostic · © phenix-226', L / 2, 1305, 34, '#ffd54f', 900, 'center');
    return cv;
  }
  function message(p) {
    return p.titre + ' · ' + p.date + '\n' + p.course + '\nPronostic : ' + p.prono.join(' - ') + '\n' +
      p.lignes.map(function (l) { return l[0] + ' : ' + l[1]; }).join('\n') +
      '\nAnalyse, pas certitude. Aucun gain garanti.\nLe jeu de hasard ne doit pas devenir une addiction : joue avec retenue.\nPhenix-Pronostic · © phenix-226';
  }
  async function partager(p) {
    var cv = dessiner(p), txt = message(p), nom = 'phenix-pronostic-' + p.date.replace(/\//g, '-') + '.png';
    if (root.PhenixNative && root.PhenixNative.partager) {
      root.PhenixNative.partager(cv.toDataURL('image/png').split(',')[1], txt);
      return 'Choisis l’application pour partager.';
    }
    var blob = await new Promise(function (ok) { cv.toBlob(ok, 'image/png'); });
    var fichier = typeof File !== 'undefined' ? new File([blob], nom, { type: 'image/png' }) : null;
    if (fichier && navigator.canShare && navigator.canShare({ files: [fichier] })) {
      try { await navigator.share({ files: [fichier], text: txt, title: 'Phenix-Pronostic' }); return 'Partagé.'; }
      catch (e) { if (e && e.name === 'AbortError') return 'Partage annulé.'; }
    }
    var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = nom;
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 5000);
    try { if (navigator.clipboard) await navigator.clipboard.writeText(txt); } catch (e) { /* facultatif */ }
    return 'Image téléchargée (texte copié si possible).';
  }
  root.Partage = { dessiner: dessiner, message: message, partager: partager };
})(this);
