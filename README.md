# Gymnastic Yoga

App perso, centrée sur un seul but : atteindre les figures cibles (équilibre un bras, full planche, stalder, manna, le combo). Deux onglets : Séance et Progrès ; les réglages derrière la roue en haut. Le téléphone te filme et te dit quoi faire.

- **Progrès** : une carte par figure cible (l'étape en cours, la part du chemin faite, la date estimée) ; un toucher ouvre la fiche de l'étape avec le chrono. Puis les records et l'historique.
- **Séance** : la séance du jour d'un programme importé depuis un fichier (séries, cibles calculées sur le record, repos automatique). Le contenu des programmes n'est pas dans ce dépôt.
- **Musculation et cardio** : en fin de séance, en plus du temps réglé (`muscuBlocks` dans `js/seance.js`) : jambes 2 fois par semaine, haut du corps en séries longues 2 fois, cardio en fractionné 1 à 2 fois (rameur ou circuit au poids du corps). Les répétitions montent d'abord, puis le niveau de l'exercice, puis la charge (gilet lesté ou haltères, déclarés dans le matériel) ; on note les répétitions et les kilos réellement faits ; la zone douloureuse est épargnée. Désactivable dans les Réglages.
- **Chrono** : compte à rebours, bip à l'objectif, record enregistré et jalon validé automatiquement.
- **Fenêtre flottante** : pendant la séance guidée, l'icône à côté de la croix fait flotter la séance dans un petit cadre (personnage, chrono, consigne) par-dessus une vidéo ou une autre app. C'est l'image dans l'image du navigateur (Chrome sur Android) : on regarde le cadre, ses boutons Pause et Suivant pilotent la séance, les répétitions se notent dans l'app (`js/flottant.js`).
- **Coach caméra** : allumé par défaut (l'icône appareil photo le coupe). Sans caméra ou sans autorisation, la séance continue au chrono, à la main. Le téléphone posé au sol, de profil, reconnaît les équilibres, planches et équerres : le chrono part dès que tu es en position et s'arrête à la chute. Chute avant la cible : tu remontes pour refaire, ou tu restes debout 12 s et le temps est gardé. Pendant la tenue, une correction à la voix (épaules, bras, jambes, bassin). Il compte aussi les répétitions (pompes, dips, tirages, flexions, squats, pont fessier, montées en équilibre, descentes, élévations de jambes assis, décollages depuis la pince, levées de jambe debout) : il dit chaque nombre, et note la série 7 s après la dernière, ou dès la cible faite pour un nombre fixe ; des deux côtés, le côté le plus faible compte. L'image reste dans le téléphone : module de posture MediaPipe copié dans `vendor/mediapipe/` (Apache-2.0), son journal d'usage vers Google coupé (`js/coach.js`).
- **Journal** : historique des essais, jours d'affilée, séances sur 7 jours.
- **Hors ligne** : les données restent sur l'appareil (export / import dans Réglages).

## Application installable (PWA)

L'app s'installe depuis Chrome (« Installer l'application ») : plein écran, icône, raccourcis, ouverture immédiate et utilisation hors connexion.
Le service worker (`sw.js`) garde les fichiers sur l'appareil ; changer la constante `CACHE` à chaque version déclenche la proposition de mise à jour.

## Utilisation

Aucune installation : c'est une page statique. Ouvrir `index.html`, ou la publier avec GitHub Pages
(Settings → Pages → branche du dépôt, dossier racine) puis « Ajouter à l'écran d'accueil » sur le téléphone.

L'arbre est décrit dans `js/data.js` (`TREE` et `GOALS`) : c'est là qu'on ajuste jalons et objectifs.

Organisation du code (scripts classiques chargés dans l'ordre, sans étape de build) :

Les scripts se chargent dans cet ordre et partagent un même espace global ; rien ne s’exécute au chargement avant `main.js`, qui lance l’app.

| Fichier | Rôle |
|---|---|
| `index.html` | la page : les deux onglets (Séance, Progrès), la fenêtre des réglages et les autres fenêtres |
| `css/app.css` | l'apparence |
| `js/data.js` | arbre des figures (`TREE`), objectifs (`GOALS`), fiches détaillées, schémas de posture |
| `js/state.js` | sauvegarde sur l'appareil, migrations, outils (`el`, `chipRow`), **le journal** (`idOfLog`, `logsOf`, `daysWhere`), validation |
| `js/parcours.js` | plan par figure (`planFor`), dates (`planCalc`), douleur, plateau, matériel (`EQ_NOTE`, `PARA_ALT`), fiche plein écran |
| `js/sprites.js` | personnage 3D et animations des figures et des exercices |
| `js/cycle.js` | cycles de 4 semaines : semaine légère, jour de test, records, carnet vidéo des tentatives |
| `js/souple.js` | souplesse : repères mesurés, fin de séance active, séance douce |
| `js/cerveau.js` | **la micro-intelligence** : capacité estimée, forme du jour, pente de progression, raison de chaque charge |
| `js/views.js` | rendu des onglets (Séance, Progrès et ses cartes de figures cibles), fiche chrono d'une figure |
| `js/voice.js` | voix de la séance : choix de la voix française la plus naturelle, annonces |
| `js/drills.js` | exercices d'accompagnement : bibliothèque, choix par figure, bloc prêt à jouer |
| `js/seance.js` | programmes, séance du jour (`builtinBlocks`), séance guidée, fin de séance |
| `js/coach.js` | coach caméra : reconnaissance de la position, chrono automatique, chute, corrections à la voix |
| `js/flottant.js` | fenêtre flottante de la séance guidée (image dans l'image) |
| `js/bilan.js` | bilan de départ et profil : sécurité, objectif, matériel, âge, poids, fragilités, vérifications |
| `js/zen.js` | postures tenues et récupération utilisées par la séance |
| `js/main.js` | navigation, réglages, code d'accès, app installable (seul fichier qui lance l'app) |

À chaque nouvelle version, changer `CACHE` dans `sw.js` (et `SPV` dans `js/sprites.js` si une animation change).

L'app ne contient aucun contenu du programme d'origine (vidéos, textes) : uniquement des noms de jalons pour le suivi personnel.

## Images à générer

Les prompts Gemini des photos manquantes et des aquarelles du décor sont dans [tools/prompts-images.md](tools/prompts-images.md).
