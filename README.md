# BestOperatorInYourLife

Compare les opérateurs mobiles selon vos lieux de vie, à partir des antennes déclarées à l'ANFR.

## Fonctionnement

- `build.py` découpe l'export CSV de l'ANFR en tuiles JSON de 0,1 degré (`site/data/`).
- `index.html` géocode les adresses (service de l'IGN) puis calcule le classement dans le navigateur.
- `.github/workflows/pages.yml` publie le site à chaque envoi sur `main` et chaque lundi.

## Essai en local

```sh
MIN_LIGNES=1 python3 build.py antennes.csv
cp index.html site/
python3 -m http.server -d site
```

## Limites

L'estimation ignore le relief, les murs et la saturation du réseau. Le « débit » est un indice relatif, pas une vitesse mesurée.
