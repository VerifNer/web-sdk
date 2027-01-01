# @verifner/web

[![npm](https://img.shields.io/npm/v/@verifner/web)](https://www.npmjs.com/package/@verifner/web)
[![CI](https://github.com/VerifNer/web-sdk/actions/workflows/ci.yml/badge.svg)](https://github.com/VerifNer/web-sdk/actions/workflows/ci.yml)
[![Licence : MIT](https://img.shields.io/badge/licence-MIT-blue)](./LICENSE)

[English](./README.md) · **Français**

La capture d'identité guidée dans le navigateur, pour l'API de vérification
VerifNer : recto du document (et verso pour une carte), selfie et défi de
vivacité par mouvements de tête, contrôles de qualité caméra ouverte,
compression pour les connexions lentes, envoi avec un jeton client de courte
durée. Sans framework, sans dépendance, un seul fichier.

Le guide complet est sur [docs.verifner.com/guides/web-sdk](https://docs.verifner.com/guides/web-sdk).
Les équivalents mobiles sont [`@verifner/react-native`](https://github.com/VerifNer/react-native-sdk),
[`verifner_flutter`](https://github.com/VerifNer/flutter-sdk) et le
[SDK Swift](https://github.com/VerifNer/swift-sdk).

## Comment ça marche

Trois acteurs, et une règle : **la clé secrète reste sur votre serveur**.

1. Votre **serveur** appelle `POST /v1/sessions` avec la clé secrète et reçoit
   `{ id, client_token }` (15 minutes par défaut, usage unique).
2. Votre **page** monte le SDK avec ces deux valeurs. Le SDK guide la
   personne, contrôle les photos et les envoie à
   `POST /v1/sessions/:id/verify`, puis appelle `onComplete`.
3. Votre **serveur** lit le verdict dans le webhook ou avec
   `GET /v1/sessions/:id`.

> **Ne décidez jamais depuis le navigateur.** Ce que la page reçoit sert à
> l'affichage : n'importe qui peut le modifier. La décision est celle que lit
> votre serveur.

Vous préférez ne rien intégrer ? Le `url` de la session ouvre la page de
capture hébergée par VerifNer, qui fait tourner ce SDK. Une appli mobile peut
l'ouvrir aussi et récupérer la personne avec `redirect_url` : voir
[Appli mobile : le lien de capture](https://docs.verifner.com/guides/app-link).

## Démarrage rapide

    <script src="https://cdn.verifner.com/web/0.8/verifner.iife.js"></script>
    <div id="kyc"></div>
    <script>
      VerifNer.create({
        sessionId, clientToken, apiUrl: 'https://api.verifner.com',
        lang: 'fr',                 // ou 'en' ; l'écran d'accueil a aussi un sélecteur
        documentType: 'cni',        // à omettre pour laisser la personne choisir
        // country: 'SEN',          // le pays émetteur choisi au départ (alpha-3 ou alpha-2 ; NER par défaut)
        // countries: ['NER', 'SEN', 'CIV'],   // les pays proposés (par défaut : tous) ; un seul masque le choix
        // flags: false,            // le code du pays dans un disque au lieu des drapeaux ronds de cdn.verifner.com
        layout: 'card',             // ou 'fullscreen' pour une page dédiée
        // font: false,             // la police de votre page au lieu de Satoshi
        // showVerdict: true,       // montre le verdict à la personne, sans les raisons (par défaut : « envoyé » seulement)
        // autoCapture: true,       // les documents se prennent seuls (par défaut : la personne appuie sur un déclencheur qui s'allume quand la vue est bonne)
        // precheck: false,         // pas de contrôle de la photo à l'écran de relecture (par défaut : le modèle de vision de VerifNer dit quoi corriger)
        // faceModel: false,        // selfie : lumière et netteté seulement, sans détection du visage
        // mrzCheck: false,         // ne lit pas la MRZ dans le navigateur avant d'allumer le déclencheur
        // liveness: false,         // sans défi de mouvements de tête (le verdict ne dépasse plus review)
        // headModel: false,        // des mouvements de tête rythmés par un minuteur au lieu de l'anneau qui suit la tête
        onComplete: (r) => console.log(r.verdict),
        onError: (e) => console.log(e.code),
      }).mount(document.getElementById('kyc'));
    </script>

Ou `npm install @verifner/web`, puis `import { create } from '@verifner/web'`.

## Chargement

`cdn.verifner.com/web/0.8/` contient toujours la dernière 0.8.x ; pour figer
une version exacte, avec Subresource Integrity, utilisez
`cdn.verifner.com/web/0.8.0/` (empreintes dans `cdn.verifner.com/web/index.json`).
Les mêmes fichiers sont sur npm et sur jsDelivr. Le SDK charge sa police, ses
drapeaux et son détecteur de visage depuis cdn.verifner.com ; une Content
Security Policy doit l'autoriser dans `font-src`, `img-src` et `connect-src`,
avec `api.verifner.com` dans `connect-src`.

## Écrans

Accueil (étapes, consentement, langue) → document : le pays émetteur (avec
recherche, la région d'abord, les noms dans la langue du parcours) et les
documents lus pour lui : le passeport de tous les pays ; les cartes d'identité
du Niger (carte AES, ancienne carte papier), du Mali et du Burkina Faso (carte
AES), du Sénégal et de Côte d'Ivoire (carte CEDEAO), du Ghana (Ghana Card) et
du Cameroun (carte verticale).
Sauté quand `documentType` vaut `passport`. La liste est dans
`src/countries.ts`, tenue à jour avec [les documents que lit l'API](https://docs.verifner.com/concepts/documents)
→ comment le préparer, avec conseils et illustration → caméra (le recto, puis
« retournez votre carte » et le verso pour une carte) → une liste de contrôle
pour relire chaque photo → conseils pour le selfie → selfie → le défi de
mouvements de tête → envoi → résultat. Le texte est en Satoshi, chargée depuis
cdn.verifner.com (`font` la change). Par défaut la personne voit « vérification
envoyée » ; `showVerdict: true` montre le verdict (vérifiée, en cours
d'examen, non confirmée), jamais ses raisons. Votre serveur décide d'après le
webhook dans tous les cas.

## Contrôles de qualité

Chaque image sous le cadre est notée : variance du laplacien (flou), part de
pixels brûlés (reflets) et luminance moyenne (sombre). Quand la vue reste
nette et stable, le déclencheur s'allume (ou, avec `autoCapture: true`, le
document se prend seul) ; le selfie se prend toujours avec le bouton. Les
photos sont recadrées sur le cadre, ramenées à 1600 px sur le grand côté et
réencodées vers 300 Ko environ. Sans caméra, le sélecteur de fichier prend le
relais, avec le même redimensionnement.

## Vivacité

Après le selfie, la personne tourne la tête à gauche et à droite, dans un
ordre tiré au hasard, pendant que le SDK prend quelques petites images. Elles
partent avec le selfie et l'API les juge ; rien n'est décidé dans le
navigateur et les images ne sont jamais conservées. `liveness: false` saute
le défi, et le verdict ne dépasse alors plus `review`.

Un anneau de graduations autour de l'ovale suit la tête : le côté demandé se
remplit à mesure que la personne tourne et passe au vert quand le mouvement
est tenu, puis vient l'autre côté. Aucun minuteur à suivre, les yeux restent
sur l'écran ; un conseil s'affiche si le mouvement est trop petit ou part du
mauvais côté. La tête est suivie dans le navigateur par le Face Landmarker de
MediaPipe (Google, licence Apache 2.0), chargé à l'exécution, jamais
embarqué : 6 Mo environ (moteur WebAssembly et modèle) téléchargés depuis
cdn.verifner.com pendant que la personne photographie son document, sans les
statistiques d'usage que la bibliothèque envoie à Google. `headModel` désigne
un dossier à vous contenant `vision_bundle.mjs`, `wasm/` et
`face_landmarker.task`, ou `false` pour s'en passer. Sans lui, ou s'il ne se
charge pas à temps, une flèche et un minuteur rythment les mouvements, comme
avant.

Avec une Content Security Policy, l'anneau demande `https://cdn.verifner.com`
dans `script-src` et `connect-src`, et `'wasm-unsafe-eval'` dans
`script-src` ; sans eux, le minuteur prend le relais.

## Détection du visage

Le guide du selfie trouve le visage avec un portage TypeScript de pico.js et
de sa cascade `facefinder`, tous deux de Nenad Markus sous licence MIT
(https://github.com/nenadmarkus/picojs). La cascade (240 Ko environ) est
servie par cdn.verifner.com ; `faceModel` permet de l'héberger vous-même, ou
`false` de couper les contrôles du visage.

## Lecture de la MRZ

Sur la page photo d'un passeport et au verso d'une carte, la caméra lit la
MRZ dans le navigateur (`src/mrz.ts`, un petit réseau de 30 Ko environ
embarqué dans le paquet) : le déclencheur s'allume quand tous les chiffres de
contrôle sont bons, et une photo où ils ne le sont pas reçoit un
avertissement à la relecture. Rien n'est envoyé ; l'API relit la MRZ.
[`tools/mrz/`](./tools/mrz) entraîne le réseau, jamais sur les documents de
vraies personnes. `mrzCheck: false` la coupe.

## Développer

    npm install
    npm run typecheck
    npm test                 # node:test, sans navigateur
    npm run build            # dist/verifner.js, dist/verifner.iife.js, dist/types
    VERIFNER_API_KEY=vn_test_… npm run example   # http://localhost:3000, face à une API VerifNer

Voir [CONTRIBUTING.md](./CONTRIBUTING.md) pour les règles et la publication.

## Licence

[MIT](./LICENSE). La cascade de visage de `test/fixtures/facefinder` est celle
de pico, MIT elle aussi.
