// Robot gratuit : recherche les pronostics et arrivées puis met à jour web/data.json. Rien n'est inventé.
// Variables facultatives : DATE (AAAA-MM-JJ), NADIYA (8 numéros), ARRIVEE (5 numéros).
import { readFileSync, writeFileSync, appendFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
const require = createRequire(import.meta.url);
const P = require('../web/core.js'), C = require('../web/collecte.js');

// Saisie de secours depuis GitHub : prioritaire sur la recherche.
export function appliquer(data, date, { nadiya = '', arrivee = '' }) {
  const out = P.nettoyer(data), j = out.jours[date] || {};
  if (nadiya.trim()) {
    const n = P.lire(nadiya);
    if (!n || n.length !== 8) throw new Error('NADIYA : 8 numéros différents (2 bases, 5 pronos, 1 surprise).');
    j.nadiya = { base: n.slice(0, 2), pronos: n.slice(2, 7), surprise: n[7] };
  }
  if (arrivee.trim()) {
    const a = P.lire(arrivee);
    if (!a || a.length !== 5) throw new Error('ARRIVEE : 5 numéros différents.');
    j.arrivee = a;
  }
  if (Object.keys(j).length) out.jours[date] = j;
  return P.nettoyer(out);
}

async function telecharger(url) {
  await new Promise(r => setTimeout(r, 500));
  const r = await fetch(url, { headers: { 'user-agent': 'PhenixPronostics/3.5' }, signal: AbortSignal.timeout(20000) });
  console.log(r.status, url);
  return r.ok ? r.text() : null;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const date = (process.env.DATE || '').trim() || P.aujourdhui();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Error('DATE au format AAAA-MM-JJ.');
  const fichier = new URL('../web/data.json', import.meta.url);
  const avant = P.nettoyer(JSON.parse(readFileSync(fichier, 'utf8')));
  const saisi = appliquer(avant, date, { nadiya: process.env.NADIYA || '', arrivee: process.env.ARRIVEE || '' });
  const r = await C.rechercher(saisi, telecharger);
  const bilan = r.journal.join('\n') || 'Rien de nouveau.';
  console.log(bilan);
  if (!r.lus) console.log('::warning::Aucune source lue (pages absentes, bloquées ou format changé). Données gardées.');
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, bilan + '\n');
  if (JSON.stringify(r.data) !== JSON.stringify(avant)) writeFileSync(fichier, JSON.stringify(r.data, null, 1));
}
