export type Lang = 'fr' | 'en';

// French is the master copy. Titles are instructions in the second person,
// one sentence of help per screen, and every error says what to do next.
const S = {
  // Welcome
  welcomeTitle: ['Vérifiez votre identité', 'Verify your identity'],
  welcomeHelp: ['Deux étapes rapides, depuis ce téléphone.', 'Two quick steps, from this phone.'],
  duration: ['Environ 1 minute', 'About 1 minute'],
  stepDoc: ['Votre pièce d’identité', 'Your ID document'],
  stepDocSub: ['Carte d’identité ou passeport', 'ID card or passport'],
  stepSelfie: ['Un selfie', 'A selfie'],
  stepSelfieSub: ['Pour vérifier que c’est bien vous', 'To check that it is really you'],
  consent: [
    'En continuant, vous acceptez que vos photos servent uniquement à vérifier votre identité.',
    'By continuing, you agree that your photos are used only to verify your identity.',
  ],
  // When the org allows model improvement (the session says `training`).
  consentTraining: [
    'En continuant, vous acceptez que vos photos servent à vérifier votre identité. VerifNer peut aussi garder une copie pseudonymisée de votre document, jamais votre selfie, pour améliorer son service. Vous pouvez vous y opposer.',
    'By continuing, you agree that your photos are used to verify your identity. VerifNer may also keep a pseudonymised copy of your document, never your selfie, to improve its service. You can object.',
  ],
  learnMore: ['En savoir plus', 'Learn more'],
  // A branded flow names the organisation ({app}) and links its privacy policy.
  consentBrand: [
    'En continuant, vous acceptez que {app} vérifie votre identité avec VerifNer, y compris par comparaison faciale.',
    'By continuing, you agree that {app} verifies your identity with VerifNer, including by face comparison.',
  ],
  trainingExtra: [
    'VerifNer peut aussi garder une copie pseudonymisée de votre document, jamais votre selfie, pour améliorer son service.',
    'VerifNer may also keep a pseudonymised copy of your document, never your selfie, to improve its service.',
  ],
  privacyPolicy: ['Politique de confidentialité', 'Privacy policy'],
  doneHelpApp: ['C’est terminé. Vous pouvez fermer cette page, {app} vous informera du résultat.', 'All done. You can close this page; {app} will let you know the result.'],
  start: ['Commencer', 'Start'],
  testMode: ['Mode test', 'Test mode'],

  // Document choice
  docTitle: ['Choisissez votre document', 'Choose your document'],
  docHelp: ['L’original, en cours de validité.', 'The original, still valid.'],
  countryLabel: ['Pays du document', 'Issuing country'],
  countryChange: ['Changer', 'Change'],
  countryTitle: ['Choisissez le pays', 'Choose the country'],
  countryHelp: ['Celui qui a délivré votre document.', 'The one that issued your document.'],
  countrySearch: ['Rechercher un pays', 'Search for a country'],
  countryNearby: ['Dans la région', 'In the region'],
  countryAll: ['Tous les pays', 'All countries'],
  countryNone: ['Aucun pays ne correspond. Essayez son nom en français ou en anglais.', 'No country matches. Try its name in English or French.'],
  passportOnly: ['Pour ce pays, nous acceptons le passeport. Les cartes d’identité arrivent bientôt.', 'For this country, we accept the passport. Identity cards are coming soon.'],
  typeLabel: ['Type de document', 'Document type'],
  cni: ['Carte d’identité', 'ID card'],
  cniSub: ['Carte AES ou carte plastique : recto et verso', 'AES or plastic card: front and back'],
  cniSubAes: ['Carte AES : recto et verso', 'AES card: front and back'],
  cniSubEcowas: ['Carte biométrique CEDEAO : recto et verso', 'ECOWAS biometric card: front and back'],
  cniSubGhana: ['Ghana Card : recto et verso', 'Ghana Card: front and back'],
  cniSubCmr: ['Carte verticale : recto et verso', 'Upright card: front and back'],
  cniOld: ['Ancienne carte d’identité', 'Older ID card'],
  cniOldSub: ['Carte papier : une seule page', 'Paper card: a single page'],
  passport: ['Passeport', 'Passport'],
  passportSub: ['La page avec votre photo', 'The page with your photo'],
  continue: ['Continuer', 'Continue'],

  // Preparing the document
  prepTitle: ['Préparez votre document', 'Get your document ready'],
  prepHelpCni: ['Vous allez photographier le recto, puis le verso.', 'You will photograph the front, then the back.'],
  prepHelpPassport: ['Vous allez photographier la page avec votre photo.', 'You will photograph the page with your photo.'],
  prepHelpOld: ['Tenez la carte ouverte : toute la page, photo et empreinte comprises, doit être visible.', 'Hold the card open: the whole page, photo and fingerprint included, must be visible.'],
  shootOld: ['Photographier la carte', 'Photograph the card'],
  tipLight: ['Un endroit bien éclairé', 'A well-lit place'],
  tipFlat: ['Posé à plat, sur une surface sombre', 'Lying flat, on a dark surface'],
  tipHold: ['Tenu ouvert : vos doigts au bord, pas sur la photo ni le texte', 'Held open: fingers on the edge, not on the photo or the text'],
  tipCorners: ['Les quatre coins bien visibles', 'All four corners visible'],
  tipGlare: ['Aucun reflet sur la photo', 'No glare on the photo'],
  shootFront: ['Photographier le recto', 'Photograph the front'],
  shootPassport: ['Photographier la page', 'Photograph the page'],
  uploadTile: ['Importer une photo', 'Upload a photo'],
  uploadSub: ['Depuis votre galerie · JPG, PNG ou WebP', 'From your gallery · JPG, PNG or WebP'],

  // Camera
  camFront: ['Recto de la carte', 'Front of the card'],
  camBack: ['Verso de la carte', 'Back of the card'],
  camPassport: ['Page avec votre photo', 'Page with your photo'],
  camOld: ['Carte d’identité', 'ID card'],
  camSelfie: ['Selfie', 'Selfie'],
  placeCard: ['Placez la carte dans le cadre', 'Place the card in the frame'],
  placeBack: ['Les lignes de chiffres en bas doivent être nettes', 'The lines of characters at the bottom must be sharp'],
  placeCardUpright: ['Tenez la carte debout dans le cadre', 'Hold the card upright in the frame'],
  placeBackSide: ['Les lignes de chiffres sur le côté doivent être nettes', 'The lines of characters along the side must be sharp'],
  placePassport: ['Placez la page dans le cadre', 'Place the page in the frame'],
  placeOld: ['Placez toute la page dans le cadre', 'Place the whole page in the frame'],
  placeFace: ['Placez votre visage dans l’ovale', 'Place your face in the oval'],
  hold: ['Ne bougez plus…', 'Hold still…'],
  autoShot: ['Parfait, la photo se prend toute seule', 'Perfect, the photo takes itself'],
  selfieReady: ['Parfait, appuyez sur le bouton', 'Perfect, tap the button'],
  readyShoot: ['C’est net : appuyez pour prendre la photo', 'Sharp: tap to take the photo'],
  // The side has an MRZ and it does not read yet.
  mrzHint: ['Gardez les lignes du bas (<<<) entières et nettes dans le cadre', 'Keep the bottom lines (<<<) whole and sharp inside the frame'],
  mrzBad: [
    'Les lignes du bas (<<<) ne se lisent pas sur cette photo. Reprenez-la, sans reflet sur ces lignes.',
    'The bottom lines (<<<) cannot be read on this photo. Retake it, with no glare on those lines.',
  ],
  // The selfie's face checks (face.ts).
  noFace: ['Placez votre visage dans l’ovale', 'Place your face in the oval'],
  manyFaces: ['Une seule personne devant la caméra', 'Only one person in front of the camera'],
  faceFar: ['Rapprochez-vous un peu', 'Come a little closer'],
  faceClose: ['Reculez un peu', 'Move back a little'],
  faceOffCenter: ['Centrez votre visage dans l’ovale', 'Centre your face in the oval'],
  blur: ['Image floue : approchez-vous et tenez le téléphone stable', 'Blurry: move closer and hold the phone steady'],
  glare: ['Reflet : inclinez légèrement le document', 'Glare: tilt the document slightly'],
  dark: ['Trop sombre : trouvez plus de lumière', 'Too dark: find more light'],
  gallery: ['Galerie', 'Gallery'],
  shutter: ['Prendre la photo', 'Take the photo'],
  starting: ['Ouverture de la caméra…', 'Opening the camera…'],

  // Review
  reviewTitle: ['Vérifiez la photo', 'Check the photo'],
  reviewHelp: ['Si un point n’est pas bon, reprenez-la.', 'If something is off, take it again.'],
  chkSharp: ['Le texte est net et lisible', 'The text is sharp and readable'],
  chkCorners: ['Les quatre coins sont visibles', 'All four corners are visible'],
  chkGlare: ['Aucun reflet ne cache le texte', 'No glare hides the text'],
  chkFace: ['Votre visage est net et bien éclairé', 'Your face is sharp and well lit'],
  chkAlone: ['Vous êtes seul sur la photo', 'You are alone in the photo'],
  retake: ['Reprendre', 'Retake'],
  confirm: ['Valider', 'Confirm'],
  pcChecking: ['Vérification de la photo…', 'Checking the photo…'],
  pcOk: ['Photo lisible', 'The photo is readable'],
  pcNotDocument: ['Nous ne distinguons pas bien la pièce d’identité : vérifiez la photo', 'We cannot make out the identity document: check the photo'],
  pcWrongFront: ['On dirait le verso : le recto est le côté avec votre photo', 'This looks like the back: the front is the side with your photo'],
  pcWrongBack: ['On dirait le recto : le verso est le côté avec les lignes de caractères', 'This looks like the front: the back is the side with the lines of characters'],
  pcCutOff: ['Le document semble coupé : vérifiez que les quatre coins sont sur la photo', 'The document looks cut off: check that all four corners are in the photo'],
  pcObstructed: ['Quelque chose semble cacher une partie du document : vérifiez vos doigts', 'Something seems to cover part of the document: check your fingers'],
  pcGlare: ['Un reflet semble gêner la lecture : inclinez un peu la pièce', 'Glare seems to hamper reading: tilt the document a little'],
  pcIllegible: ['Le texte semble difficile à lire : si c’est le cas, reprenez plus près', 'The text looks hard to read: if so, retake closer'],

  // Back of the card
  flipTitle: ['Retournez votre carte', 'Turn your card over'],
  flipHelp: ['Photographiez maintenant le verso, avec ses lignes de chiffres en bas.', 'Now photograph the back, with its lines of characters at the bottom.'],
  flipHelpSide: ['Photographiez maintenant le verso, la carte toujours debout, avec ses lignes de chiffres sur le côté.', 'Now photograph the back, the card still upright, with its lines of characters along the side.'],
  shootBack: ['Photographier le verso', 'Photograph the back'],

  // Selfie
  selfieTitle: ['Préparez votre selfie', 'Get ready for your selfie'],
  selfieHelp: ['Nous comparons votre visage à la photo du document.', 'We compare your face with the photo on the document.'],
  tipFaceLight: ['Face à la lumière', 'Facing the light'],
  tipNoGlasses: ['Sans lunettes, ni chapeau', 'No glasses, no hat'],
  tipAlone: ['Seul, le visage dégagé', 'Alone, face uncovered'],
  tipLook: ['Regard vers l’objectif', 'Looking at the camera'],
  takeSelfie: ['Prendre le selfie', 'Take the selfie'],
  // The head-turn challenge after the selfie (liveness.ts). The preview is mirrored, so "your left" is on the person's left.
  liveIntro: ['Regardez l’écran, la tête droite. Un petit mouvement suffira', 'Look at the screen, head straight. A small movement will do'],
  liveLeft: ['Tournez doucement la tête vers votre gauche', 'Gently turn your head to your left'],
  liveRight: ['Tournez doucement la tête vers votre droite', 'Gently turn your head to your right'],
  liveUp: ['Levez lentement la tête', 'Slowly lift your head'],
  // The ring (headpose.ts): hints when the head does not get there, then the way back.
  liveMore: ['Encore un peu, les yeux sur l’écran', 'A little more, eyes on the screen'],
  liveWrongWay: ['De l’autre côté', 'The other way'],
  liveFace: ['Gardez votre visage dans l’ovale', 'Keep your face in the oval'],
  liveFrontal: ['Regardez l’écran bien en face', 'Face the screen'],
  liveBack: ['C’est bon, revenez face à l’écran', 'Good, now face the screen again'],
  liveWait: ['Un instant…', 'One moment…'],
  liveDone: ['Merci, c’est tout', 'Thank you, that is all'],
  chkMoved: ['Vous avez suivi la flèche', 'You followed the arrow'],

  // Sending
  sending: ['Vérification en cours…', 'Verifying…'],
  sendingHelp: ['Cela prend quelques secondes. Ne fermez pas cette page.', 'This takes a few seconds. Do not close this page.'],
  sendPhotos: ['Envoi des photos', 'Sending the photos'],
  analyse: ['Lecture du document et comparaison du visage', 'Reading the document and matching the face'],
  network: ['Connexion perdue, nouvelle tentative…', 'Connection lost, retrying…'],
  busy: ['Beaucoup de demandes en ce moment, merci de patienter…', 'Many requests right now, please wait…'],

  // Result
  doneTitle: ['Vérification envoyée', 'Verification sent'],
  doneHelp: ['C’est terminé. Vous pouvez fermer cette page.', 'All done. You can close this page.'],
  verified: ['Identité vérifiée', 'Identity verified'],
  verifiedHelp: ['Merci, votre identité est confirmée.', 'Thank you, your identity is confirmed.'],
  review: ['Vérification en cours', 'Verification pending'],
  reviewHint: ['Un agent va examiner votre dossier. Vous serez informé du résultat.', 'An agent will review your file. You will be told the result.'],
  rejected: ['Vérification non aboutie', 'Verification unsuccessful'],
  rejectedHelp: ['Votre identité n’a pas pu être confirmée. Contactez votre interlocuteur.', 'Your identity could not be confirmed. Contact the company that sent you here.'],

  // Errors
  errUnreadableTitle: ['Document illisible', 'Document unreadable'],
  errUnreadable: ['Reprenez la photo dans un endroit bien éclairé, sans reflet.', 'Take the photo again in a well-lit place, without glare.'],
  errExpiredTitle: ['Lien expiré', 'Link expired'],
  errExpired: ['Ce lien n’est plus valable. Demandez-en un nouveau.', 'This link is no longer valid. Ask for a new one.'],
  errNetworkTitle: ['Pas de connexion', 'No connection'],
  errNetwork: ['Vérifiez votre connexion internet, puis réessayez.', 'Check your internet connection, then try again.'],
  errCameraTitle: ['Caméra inaccessible', 'Camera unavailable'],
  errCamera: ['Autorisez la caméra dans les réglages du navigateur, ou importez une photo.', 'Allow the camera in your browser settings, or upload a photo.'],
  errFileTitle: ['Fichier non reconnu', 'File not recognised'],
  errFile: ['Choisissez une photo au format JPG, PNG ou WebP.', 'Choose a JPG, PNG or WebP photo.'],
  errFailedTitle: ['Une erreur est survenue', 'Something went wrong'],
  // The organisation cannot run live verifications now (402 empty balance, 403 business not yet verified): nothing the person can fix.
  errUnavailableTitle: ['Service momentanément indisponible', 'Service temporarily unavailable'],
  errUnavailable: ['La vérification ne peut pas aboutir pour le moment. Réessayez plus tard ou contactez l’organisation qui vous a envoyé ce lien.', 'The verification cannot go through right now. Try again later or contact the organisation that sent you this link.'],
  // The service stayed busy (503) through the automatic retries; the session is still open.
  errBusy: ['Le service est très sollicité. Patientez une minute puis réessayez : vos photos sont conservées.', 'The service is very busy. Wait a minute, then try again: your photos are kept.'],
  retry: ['Réessayer', 'Try again'],

  // Chrome
  back: ['Retour', 'Back'],
  privacy: ['Vos données servent uniquement à vérifier votre identité', 'Your data is only used to verify your identity'],
  privacyTraining: ['Vos données servent à vérifier votre identité', 'Your data is used to verify your identity'],
  secured: ['Sécurisé par', 'Secured by'],
} as const;

export type Key = keyof typeof S;

export function t(lang: Lang, k: Key): string {
  return S[k][lang === 'fr' ? 0 : 1];
}
