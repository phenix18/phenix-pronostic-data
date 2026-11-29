// Licences signées ECDSA P-256, vérifiées hors ligne. L'application ne contient que la clé publique.
(function (root) {
  var ALPHA = '0123456789ABCDEFGHJKMNPQRSTVWXYZ', EPOCH = Date.UTC(2026, 0, 1), JOUR = 86400000;
  function b32(bytes) {
    var bits = 0, v = 0, s = '';
    for (var i = 0; i < bytes.length; i++) {
      v = ((v << 8) | bytes[i]) & 0xffffff; bits += 8;
      while (bits >= 5) { s += ALPHA[(v >>> (bits - 5)) & 31]; bits -= 5; }
    }
    if (bits) s += ALPHA[(v << (5 - bits)) & 31];
    return s;
  }
  function unb32(s) {
    var bits = 0, v = 0, out = [];
    for (var i = 0; i < s.length; i++) {
      var k = ALPHA.indexOf(s[i]);
      if (k < 0) throw new Error('caractère invalide');
      v = ((v << 5) | k) & 0xffffff; bits += 5;
      if (bits >= 8) { out.push((v >>> (bits - 8)) & 255); bits -= 8; }
    }
    return new Uint8Array(out);
  }
  function normaliser(s) {
    return String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '').replace(/^PHENIX/, '').replace(/O/g, '0').replace(/[IL]/g, '1');
  }
  async function idAppareil(graine) {
    var h = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode('phenix:' + graine)));
    var s = b32(h.slice(0, 5));
    return 'PHENIX-' + s.slice(0, 4) + '-' + s.slice(4);
  }
  function jourNum(ms) { return Math.floor((ms - EPOCH) / JOUR); }
  function dateDe(n) { return new Date(EPOCH + n * JOUR).toISOString().slice(0, 10); }
  var ALG = { name: 'ECDSA', namedCurve: 'P-256' }, SIG = { name: 'ECDSA', hash: 'SHA-256' };

  async function creer(clePrivee, appareil, plan, jours, maintenant) {
    var dev = unb32(normaliser(appareil));
    if (dev.length !== 5 || normaliser(appareil).length !== 8) throw new Error('Identifiant appareil invalide');
    var d = jourNum(maintenant || Date.now()), fin = d + jours - 1, serie = crypto.getRandomValues(new Uint8Array(2));
    var p = new Uint8Array([1, plan.charCodeAt(0)].concat(Array.from(dev), [d >> 8, d & 255, fin >> 8, fin & 255], Array.from(serie)));
    var sig = new Uint8Array(await crypto.subtle.sign(SIG, clePrivee, p));
    var tout = new Uint8Array(p.length + sig.length); tout.set(p); tout.set(sig, p.length);
    return { code: 'PHENIX-' + b32(tout).match(/.{1,4}/g).join('-'), fin: dateDe(fin) };
  }
  async function verifier(code, clePublique, appareil, maintenant) {
    try {
      var b = unb32(normaliser(code));
      if (b.length !== 77 || b[0] !== 1) return { ok: false, raison: 'Code incomplet ou invalide.' };
      var p = b.slice(0, 13), cle = await crypto.subtle.importKey('jwk', clePublique, ALG, false, ['verify']);
      if (!(await crypto.subtle.verify(SIG, cle, b.slice(13), p))) return { ok: false, raison: 'Signature refusée.' };
      if (b32(p.slice(2, 7)) !== normaliser(appareil)) return { ok: false, raison: 'Ce code appartient à un autre appareil.' };
      var debut = (p[7] << 8) | p[8], fin = (p[9] << 8) | p[10], n = jourNum(maintenant || Date.now());
      if (n > fin) return { ok: false, raison: 'Licence expirée le ' + dateDe(fin) + '.' };
      if (n < debut - 1) return { ok: false, raison: 'Date du téléphone incorrecte.' };
      return { ok: true, plan: String.fromCharCode(p[1]), fin: dateDe(fin), reste: fin - n + 1 };
    } catch (e) { return { ok: false, raison: 'Code invalide.' }; }
  }
  var api = { b32: b32, unb32: unb32, normaliser: normaliser, idAppareil: idAppareil, creer: creer, verifier: verifier, ALG: ALG };
  if (typeof module !== 'undefined') module.exports = api; else root.Licence = api;
})(this);
