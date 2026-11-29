// Réglages modifiables sans toucher au reste.
var PHENIX_CONFIG = {
  // Adresse HTTPS du data.json publié par le robot (branche « donnees »). Vide = pas de synchronisation.
  urlDonnees: 'https://raw.githubusercontent.com/phenix18/phenix-pronostic-data/donnees/web/data.json',
  // Texte affiché au client pour payer (ex : "Orange Money ... / WhatsApp ...").
  paiement: 'Contacte ton vendeur Phenix avec ton identifiant appareil.',
  essaiJours: 7,
  tarifs: [
    { code: 'S', nom: '1 semaine', jours: 7, xof: '300', usdt: '0,6', badge: '' },
    { code: 'M', nom: '1 mois', jours: 30, xof: '1 000', usdt: '2', badge: '' },
    { code: 'T', nom: '3 mois', jours: 90, xof: '2 500', usdt: '5', badge: 'POPULAIRE' },
    { code: 'A', nom: '1 an', jours: 365, xof: '10 000', usdt: '20', badge: 'MEILLEUR PRIX' }
  ]
};
