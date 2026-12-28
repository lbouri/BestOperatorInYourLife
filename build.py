"""Découpe le CSV ANFR en petites tuiles JSON de 0,1 degré (site/data/).

Format compact d'une tuile : une ligne par antenne d'un site,
[opérateur, id du support, latitude, longitude, azimuts, [systèmes]].
"""
import csv, json, math, os, re, sys
from collections import defaultdict
from datetime import date

BANDES = re.compile(r"\b(700|800|900|1800|2100|2600|3500|26000)\b")

tuiles, lues = defaultdict(dict), 0
with open(sys.argv[1], encoding="utf-8-sig", newline="") as f:
    sep = ";" if ";" in f.readline() else ","
    f.seek(0)
    for r in csv.DictReader(f, delimiter=sep):
        lues += 1
        if (r["statut"] or "").lower() not in ("en service", "techniquement opérationnel"):
            continue
        systeme = r["emr_lb_systeme"] or ""
        # La page ignore la 2G et les systèmes hors bandes mobiles : inutile de les envoyer
        if systeme.startswith("GSM") or not BANDES.search(systeme):
            continue
        try:
            lat, lon = map(float, r["coordonnees"].split(","))
        except ValueError:
            continue
        nom = f"{math.floor(lat * 10)}_{math.floor(lon * 10)}"
        cle = (r["adm_lb_nom"], r["sup_id"], round(lat, 5), round(lon, 5), r["list_azimut"] or "")
        tuiles[nom].setdefault(cle, []).append(systeme)

mini = int(os.environ.get("MIN_LIGNES", 500000))
if lues < mini or not tuiles:
    sys.exit(f"Export incomplet ou format inattendu : {lues} lignes, {len(tuiles)} tuiles")
os.makedirs("site/data", exist_ok=True)
for nom, antennes in tuiles.items():
    with open(f"site/data/{nom}.json", "w", encoding="utf-8") as f:
        json.dump([[*cle, systemes] for cle, systemes in antennes.items()], f, ensure_ascii=False, separators=(",", ":"))
with open("site/data/meta.json", "w", encoding="utf-8") as f:
    json.dump({"date": date.today().isoformat()}, f)
print(lues, "lignes,", len(tuiles), "tuiles")
