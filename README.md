<p align="center"><img src="logo.svg" width="96" alt="Logo BestOperatorInYourLife"></p>

<h1 align="center">BestOperatorInYourLife</h1>

<p align="center"><strong>Quel opérateur mobile chez moi, au travail et ailleurs ?</strong><br>
Un comparateur qui part de vos lieux de vie et des antennes déclarées à l'ANFR.</p>

<p align="center">🌐 <a href="https://lbouri.github.io/BestOperatorInYourLife/"><strong>lbouri.github.io/BestOperatorInYourLife</strong></a></p>

![Aperçu du site sur ordinateur, avec des données fictives](docs/apercu.png)

<p align="center"><sub>Aperçu avec des données et des opérateurs fictifs.</sub></p>

## Fonctionnalités

- Plusieurs lieux, chacun avec sa priorité (1 à 10).
- Suggestions d'adresses ou position de l'appareil.
- Classement général et meilleur opérateur pour chaque lieu.
- Distance de l'antenne 4G, 5G et 5G 3,5 GHz la plus proche.
- Adapté au téléphone, à la tablette et à l'ordinateur.
- Thème clair par défaut, thème sombre au choix (bouton en haut à droite).
- Aucun compte, aucun serveur applicatif.

## Comment ça marche

```mermaid
flowchart LR
  A[Export CSV ANFR] -->|build.py, chaque lundi| B[Tuiles JSON de 0,1 degré]
  B --> C[index.html dans le navigateur]
  D[Géocodage IGN] --> C
  C --> E[Classement des opérateurs]
```

Pour chaque lieu, chaque opérateur reçoit une note selon la distance, l'orientation et la fréquence de ses antennes : 70 % pour la couverture, 30 % pour le débit. La zone « Auto » est considérée comme une ville à partir de 8 sites à moins de 2 km. Le classement pondère les lieux par leur priorité.

Seules les tuiles qui couvrent le rayon de recherche sont téléchargées.

## Essayer en local

Il faut Python 3 et l'export CSV de l'ANFR (l'adresse de téléchargement figure dans `.github/workflows/pages.yml`).

```sh
python3 build.py antennes.csv      # MIN_LIGNES=1 pour un petit jeu d'essai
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
| `logo.svg` | Logo |

## Limites

L'estimation est indicative. Elle ignore le relief, les murs et la saturation du réseau. Le « débit » est un indice relatif, pas une vitesse mesurée.

## Vie privée

Les lieux et le thème choisi sont mémorisés dans le navigateur. Les adresses saisies sont envoyées au service de géocodage de l'IGN. La position de l'appareil n'est demandée que sur clic et n'est pas envoyée à ce service ; les tuiles téléchargées indiquent toutefois à l'hébergeur la zone consultée.

## Crédits et licence

- Projet d'origine : [WalWarz/BestOperatorInYourLife](https://github.com/walwarz/BestOperatorInYourLife).
- Données des antennes : [ANFR](https://data.anfr.fr/). Géocodage : Géoplateforme de l'IGN.
- Les contributions de lbouri sont sous licence MIT. Le code d'origine n'a pas de licence à ce jour : voir [LICENSE](LICENSE) pour la portée exacte.
