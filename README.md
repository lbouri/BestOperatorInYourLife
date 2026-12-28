<p align="center"><img src="logo.svg" width="96" alt="Logo BestOperatorInYourLife"></p>

<h1 align="center">BestOperatorInYourLife</h1>

<p align="center"><strong>Quel opérateur mobile chez moi, au travail et ailleurs ?</strong><br>
Un comparateur qui part de vos lieux de vie et des antennes déclarées à l'ANFR.</p>

<p align="center">🌐 <a href="https://lbouri.github.io/BestOperatorInYourLife/"><strong>lbouri.github.io/BestOperatorInYourLife</strong></a></p>

![Aperçu du site sur ordinateur, avec des données fictives](docs/apercu.png)

<p align="center"><sub>Aperçu avec des données et des opérateurs fictifs.</sub></p>

## Fonctionnalités

- Plusieurs lieux, chacun avec sa priorité (1 à 10).
- Curseurs pour donner plus de poids à la couverture, au débit ou à la densité : vos lieux, les trajets en voiture et les territoires.
- Suggestions d'adresses ou position de l'appareil.
- Classement général et meilleur opérateur pour chaque lieu.
- Lieux « indispensables » qui écartent les opérateurs trop faibles.
- Débits mesurés par l'Arcep à proximité.
- Comparaison le long d'un trajet en voiture, avec jusqu'à 8 étapes et une carte (itinéraire et fond de carte IGN, affichage avec [Leaflet](leaflet/LICENSE)).
- Sous les résultats : le forfait qui donne le meilleur réseau pour votre budget, et un lien pour partager le résultat.
- Sous chaque lieu : la carte des antennes autour, par opérateur, et celles mises en service depuis un mois.
- Lien vers « J'alerte l'Arcep » en cas de mauvaise couverture.
- Guide pour changer d'opérateur en gardant son numéro (`changer.html`).
- Installable sur l'écran d'accueil (`manifest.webmanifest`).
- Comparaison en train, sur une ligne ou plusieurs qui se suivent, d'après les mesures de l'Arcep à bord.
- Comparaison par département, région ou intercommunalité, calculée commune par commune à la publication (`territoires.js`).
- Page d’accueil avec le classement en France métropolitaine et par région ; le comparateur est sur `comparer.html`.
- Page des forfaits mobiles (`forfaits.html`) en trois catégories, premium, éco et low cost ; les prix sont saisis à la main dans `forfaits.json`, avec la date et la source de chaque relevé.
- Marques (MVNO et marques économiques) utilisant chaque réseau.
- Distance de l'antenne 4G, 5G et 5G 3,5 GHz la plus proche.
- Adapté au téléphone, à la tablette et à l'ordinateur.
- Thème clair par défaut, thème sombre au choix (bouton en haut à droite).
- Aucun compte, aucun serveur applicatif.

## Comment ça marche

```mermaid
flowchart LR
  A[Export CSV ANFR] -->|build.py, chaque lundi| B[Tuiles JSON de 0,1 degré]
  M[Mesures de qualité Arcep] --> B
  B --> C[index.html dans le navigateur]
  D[Géocodage IGN] --> C
  C --> E[Classement des opérateurs]
```

Seules la 4G et la 5G sont notées. Pour chaque lieu, la note réunit la couverture (60 % par défaut), le débit (25 %) et la densité de sites (15 %), réglables. En mode « Auto », le profil passe progressivement de campagne (2 sites à moins de 2 km) à ville (14 sites). Les débits mesurés par l'Arcep sont affichés à part.

Seules les tuiles qui couvrent le rayon de recherche sont téléchargées.

## Essayer en local

Il faut Python 3 et l'export CSV de l'ANFR (l'adresse de téléchargement figure dans `.github/workflows/pages.yml`).

```sh
python3 build.py antennes.csv habitations.csv transports.csv   # mesures Arcep facultatives ; MIN_LIGNES=1 pour un essai
cp index.html site/
python3 -m http.server -d site
```

## Publier sa propre copie

1. Créer un fork du dépôt.
2. Onglet **Actions** : activer les workflows, puis le workflow « Publier le site ».
3. **Settings → Pages → Source** : choisir **GitHub Actions** (et non « Deploy from a branch », qui publierait le site sans les données).
4. **Actions → Publier le site → Run workflow**.

## Organisation

| Fichier | Rôle |
|---|---|
| `index.html` | Page, style et calcul |
| `build.py` | Préparation des données |
| `.github/workflows/pages.yml` | Publication sur GitHub Pages |
| `confidentialite.html` | Page sur les données et la vie privée |
| `logo.svg` | Logo |
| `logos/` | Facultatif : logos officiels `orange`, `sfr`, `bouygues`, `free` (.svg, .png ou .webp) |

## Limites

L'estimation est indicative. Elle ignore le relief, les murs et la saturation du réseau. Le « débit » est un indice relatif, pas une vitesse mesurée.

## Vie privée

Les lieux, le budget et le thème choisi sont mémorisés dans le navigateur. Les adresses saisies sont envoyées au service de géocodage de l'IGN. La position de l'appareil n'est demandée que sur clic et n'est pas envoyée à ce service ; les tuiles téléchargées indiquent toutefois à l'hébergeur la zone consultée.

## Crédits et licence

- Projet d'origine : [WalWarz/BestOperatorInYourLife](https://github.com/walwarz/BestOperatorInYourLife).
- Données des antennes : [ANFR](https://data.anfr.fr/). Mesures de débit : [Arcep, Mon Réseau Mobile](https://data.arcep.fr/mobile/mesures_qualite_arcep/index.html), Licence Ouverte. Géocodage : Géoplateforme de l'IGN.
- Les contributions de lbouri sont sous licence MIT. Le code d'origine n'a pas de licence à ce jour : voir [LICENSE](LICENSE) pour la portée exacte.
