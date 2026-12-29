<p align="center"><img src="logo.svg" width="96" alt="Logo BestOperatorInYourLife"></p>

<h2 align="center">BestOperatorInYourLife</h2>

<p align="center">
  <a href="https://github.com/lbouri/BestOperatorInYourLife/actions/workflows/pages.yml"><img src="https://github.com/lbouri/BestOperatorInYourLife/actions/workflows/pages.yml/badge.svg" alt="État de la publication du site"></a>
  <a href="#crédits-et-licence"><img src="https://img.shields.io/badge/donn%C3%A9es-ANFR%20%C2%B7%20Arcep-2456d6" alt="Données ANFR et Arcep"></a>
  <img src="https://img.shields.io/badge/mise%20%C3%A0%20jour-chaque%20lundi-2456d6" alt="Mise à jour chaque lundi">
  <a href="LICENSE"><img src="https://img.shields.io/badge/licence-MIT%20%28contributions%29-lightgrey" alt="Licence MIT pour les contributions de lbouri"></a>
</p>

<p align="center"><strong>Quel opérateur mobile chez moi, au travail et ailleurs ?</strong><br>
Un comparateur qui part de vos lieux de vie et des antennes déclarées à l'ANFR.</p>

<p align="center">🌐 <a href="https://lbouri.github.io/BestOperatorInYourLife/"><strong>Ouvrir le site</strong></a></p>

<p align="center">
  <img src="docs/lieux.gif" width="260" alt="Saisie d'une adresse, classement des opérateurs, forfaits selon le budget et carte des antennes">
</p>

<details>
<summary>Voir aussi la comparaison sur un trajet en voiture</summary>
<p align="center">
  <img src="docs/trajet.gif" width="260" alt="Couverture de chaque opérateur le long d'un trajet en voiture">
</p>
</details>

<p align="center"><sub>Captures du site en ligne le 28 décembre 2026 : Rennes, puis le trajet Rennes → Laval → Le Mans.</sub></p>

## Fonctionnalités

**Quatre façons de comparer**

- **Mes lieux** : maison, travail, loisirs… chacun avec sa priorité de 1 à 10, « indispensable » pour écarter les réseaux trop faibles, et l'épaisseur des murs pour juger la réception à l'intérieur.
- **En voiture** : couverture le long du trajet, jusqu'à 8 étapes, sur une carte.
- **En train** : une ligne ou plusieurs qui se suivent, d'après les mesures de l'Arcep à bord.
- **Territoire** : département, région ou intercommunalité.

**Comprendre le résultat**

- Classement général et détail par lieu : distance des antennes 4G, 5G et 5G 3,5 GHz, débits mesurés par l'Arcep à proximité.
- Curseurs pour favoriser la couverture, le débit ou la densité (lieux, voiture, territoires).
- Carte des antennes autour d'un lieu, filtrable par opérateur, avec les nouveautés depuis un mois.
- Forfait qui donne le meilleur réseau pour votre budget.
- Lien pour partager un résultat.

**Aussi**

- Bandeau toujours visible : raccourcis, thème et recherche d'une ville ou d'une adresse, sans toucher aux lieux enregistrés.
- Page d'accueil avec le classement en France métropolitaine et par région.
- [Forfaits mobiles](https://lbouri.github.io/BestOperatorInYourLife/forfaits.html) en trois catégories (premium, éco, low cost) et marques présentes sur chaque réseau, avec curseurs de données et de prix, prix de la carte SIM et frais de résiliation.
- [Guide pour changer d'opérateur](https://lbouri.github.io/BestOperatorInYourLife/changer.html) en gardant son numéro.
- Adapté au téléphone et à l'ordinateur, installable sur l'écran d'accueil, thème clair ou sombre.
- Aucun compte, aucun serveur applicatif.

## Comment ça marche

```mermaid
flowchart LR
  A[Antennes : ANFR] --> B[build.py, à chaque publication]
  M[Mesures : Arcep] --> B
  B --> T[Tuiles JSON de 0,1 degré]
  T --> C[comparer.html dans le navigateur]
  T --> R[territoires.js]
  R --> P[France, régions et territoires]
  I[IGN : adresses, itinéraires, cartes] --> C
```

Le site est republié chaque lundi et à chaque modification de `main`. Le navigateur ne télécharge que les tuiles utiles à la recherche.

Seules la 4G et la 5G sont notées. Pour chaque lieu, l'option « Murs » (fins, moyens ou épais) réduit la portée des antennes pour estimer la réception à l'intérieur. La note réunit la couverture (60 % par défaut), le débit (25 %) et la densité de sites (15 %). En zone « Auto », le profil passe progressivement de campagne (2 sites à moins de 2 km) à ville (14 sites). Les débits mesurés par l'Arcep sont affichés à part.

## Essayer en local

Il faut Python 3 et l'export CSV des antennes de l'ANFR ; les adresses de téléchargement figurent dans [`pages.yml`](.github/workflows/pages.yml). Les deux fichiers de mesures de l'Arcep sont facultatifs.

```sh
python3 build.py antennes.csv habitations.csv transports.csv
node territoires.js   # facultatif (Node 18+) : chiffres de la France et des territoires
cp index.html comparer.html forfaits.html changer.html confidentialite.html \
   forfaits.json style.css calcul.js commun.js autour.js manifest.webmanifest site/
cp -r leaflet icones site/
python3 -m http.server -d site
```

Puis ouvrir <http://localhost:8000>. Pour un essai avec un petit extrait, préfixer la première commande par `MIN_LIGNES=1`.

## Publier sa propre copie

1. Créer un fork du dépôt.
2. Onglet **Actions** : activer les workflows.
3. **Settings → Pages → Source** : choisir **GitHub Actions** (avec « Deploy from a branch », le site serait publié sans les données).
4. **Actions → Publier le site → Run workflow**.
5. Remplacer `lbouri.github.io/BestOperatorInYourLife` dans les balises `og:image` des pages, et le lien du dépôt dans `confidentialite.html`.

## Organisation

| Fichier | Rôle |
|---|---|
| `index.html` | Page d'accueil : la France et les régions |
| `comparer.html` | Comparateur : lieux, voiture, train, territoire |
| `calcul.js` | Calcul de la note |
| `commun.js` | Éléments communs : thème, classement, forfaits selon le budget |
| `autour.js` | Carte des antennes et nouveautés |
| `style.css` | Style commun des pages |
| `forfaits.html`, `forfaits.json` | Forfaits ; les prix sont saisis à la main, avec leur date et leur source |
| `changer.html` | Guide de changement d'opérateur |
| `confidentialite.html` | Données et vie privée |
| `build.py`, `territoires.js` | Préparation des données dans `site/` |
| `.github/workflows/pages.yml` | Publication sur GitHub Pages |
| `manifest.webmanifest`, `icones/`, `logo.svg` | Installation, icônes et logo |
| `leaflet/` | Bibliothèque de cartes ([licence](leaflet/LICENSE)) |
| `logos/` | Facultatif : logos officiels `orange`, `sfr`, `bouygues`, `free` (.svg, .png ou .webp) |

## Limites

L'estimation est indicative. Elle ignore le relief, les tunnels et la saturation du réseau. Les murs ne comptent que si vous les indiquez, en ordre de grandeur. Le « débit » noté est un indice relatif, pas une vitesse mesurée. Les prix des forfaits peuvent avoir changé depuis leur relevé.

## Vie privée

Pas de cookie, pas de publicité, pas de mesure d'audience.

- Les lieux, les réglages, le budget et le thème restent dans le navigateur.
- L'IGN reçoit les adresses saisies, les points d'un trajet et la zone des cartes affichées.
- L'hébergeur (GitHub) voit l'adresse IP et la zone approximative des tuiles demandées.
- Un lien de partage contient les lieux comparés.

Le détail est sur la page [Confidentialité et données](https://lbouri.github.io/BestOperatorInYourLife/confidentialite.html).

## Crédits et licence

- Projet d'origine : [WalWarz/BestOperatorInYourLife](https://github.com/walwarz/BestOperatorInYourLife).
- Données des antennes : [ANFR](https://data.anfr.fr/). Mesures de débit : [Arcep, Mon Réseau Mobile](https://data.arcep.fr/mobile/mesures_qualite_arcep/index.html), Licence Ouverte. Géocodage : Géoplateforme de l'IGN.
- Les contributions de lbouri sont sous licence MIT. Le code d'origine n'a pas de licence à ce jour : voir [LICENSE](LICENSE) pour la portée exacte.
