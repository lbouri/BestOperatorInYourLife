"""Découpe les données ANFR et Arcep en petites tuiles JSON de 0,1 degré (site/data/).

Usage : python3 build.py antennes.csv [mesures.csv] [transports.csv]
Tuile d'antennes : [opérateur, id du support, latitude, longitude, azimuts, [systèmes]].
Tuile de mesures (data/qos/) : [opérateur, latitude, longitude, débit médian en Mbit/s, nombre].
Tuile des nouveautés (data/nouveau/) : [opérateur, id du support, latitude, longitude, date, système, 1 si le site est neuf].
"""
import csv, glob, json, math, os, re, shutil, sys
from collections import defaultdict
from datetime import date, timedelta
from statistics import median

BANDES = re.compile(r"\b(700|800|900|1800|2100|2600|3500|26000)\b")

AUJOURDHUI = date.today().isoformat()
DEPUIS = (date.today() - timedelta(days=31)).isoformat()


def jour(texte):
    """Date ANFR (AAAA-MM-JJ ou JJ/MM/AAAA) au format ISO, ou chaîne vide."""
    texte = (texte or "").strip()[:10]
    if re.fullmatch(r"\d\d/\d\d/\d{4}", texte):
        return f"{texte[6:]}-{texte[3:5]}-{texte[:2]}"
    return texte if re.fullmatch(r"\d{4}-\d\d-\d\d", texte) else ""


tuiles, lues = defaultdict(dict), 0
# Première mise en service de chaque site, toutes technologies ; les émetteurs récents
premiere, recents, dates_lues = {}, [], False
with open(sys.argv[1], encoding="utf-8-sig", newline="") as f:
    sep = ";" if ";" in f.readline() else ","
    f.seek(0)
    for r in csv.DictReader(f, delimiter=sep):
        lues += 1
        if (r["statut"] or "").lower() not in ("en service", "techniquement opérationnel"):
            continue
        systeme = r["emr_lb_systeme"] or ""
        mise = jour(r.get("emr_dt"))
        dates_lues = dates_lues or bool(mise)
        support = (r["adm_lb_nom"], r["sup_id"])
        # Une date manquante vaut « ancien » : la chaîne vide précède toutes les dates
        premiere[support] = min(mise, premiere.get(support, mise))
        # Seules la 4G et la 5G sont notées : la 2G et la 3G sont en cours d'arrêt
        if not systeme.startswith(("LTE", "5G")) or not BANDES.search(systeme):
            continue
        try:
            lat, lon = map(float, r["coordonnees"].split(","))
        except ValueError:
            continue
        nom = f"{math.floor(lat * 10)}_{math.floor(lon * 10)}"
        cle = (r["adm_lb_nom"], r["sup_id"], round(lat, 5), round(lon, 5), r["list_azimut"] or "")
        tuiles[nom].setdefault(cle, []).append(systeme)
        if DEPUIS <= mise <= AUJOURDHUI:
            recents.append((nom, support, [r["adm_lb_nom"], r["sup_id"], round(lat, 5), round(lon, 5), mise, systeme]))

mini = int(os.environ.get("MIN_LIGNES", 500000))
if lues < mini or not tuiles:
    sys.exit(f"Export incomplet ou format inattendu : {lues} lignes, {len(tuiles)} tuiles")
os.makedirs("site/data", exist_ok=True)
for nom, antennes in tuiles.items():
    with open(f"site/data/{nom}.json", "w", encoding="utf-8") as f:
        json.dump([[*cle, systemes] for cle, systemes in antennes.items()], f, ensure_ascii=False, separators=(",", ":"))


neuves = defaultdict(list)
for nom, support, emetteur in recents:
    neuves[nom].append([*emetteur, int(premiere[support] >= DEPUIS)])
os.makedirs("site/data/nouveau", exist_ok=True)
for nom, liste in neuves.items():
    with open(f"site/data/nouveau/{nom}.json", "w", encoding="utf-8") as f:
        json.dump(liste, f, ensure_ascii=False, separators=(",", ":"))


def operateur(nom):
    for mot, code in (("orange", "ORANGE"), ("sfr", "SFR"), ("bouygues", "BOUYGUES TELECOM"), ("free", "FREE MOBILE")):
        if mot in nom.lower():
            return code


def mesures(chemin):
    """Débits descendants mesurés par l'Arcep, résumés par point d'environ 100 m."""
    points, annee = defaultdict(list), None
    with open(chemin, encoding="utf-8-sig", errors="replace", newline="") as f:
        sep = ";" if ";" in f.readline() else ","
        f.seek(0)
        for r in csv.DictReader(f, delimiter=sep):
            if (r.get("protocole") or "").upper() not in ("DOWNLOAD", "DLH"):
                continue
            try:
                lat = float(r["latitude_start"].replace(",", "."))
                lon = float(r["longitude_start"].replace(",", "."))
                debit = float(r["bitrate_dl"].replace(",", "."))
            except (KeyError, ValueError, AttributeError):
                continue
            op = operateur(r.get("operator") or "")
            if not op or not (math.isfinite(debit) and debit >= 0):
                continue
            points[(op, round(lat, 3), round(lon, 3))].append(debit)
            if not annee:
                trouve = re.search(r"20\d\d", r.get("date_start") or "")
                annee = trouve and trouve.group()
    cases = defaultdict(list)
    for (op, lat, lon), debits in points.items():
        cases[f"{math.floor(lat * 10)}_{math.floor(lon * 10)}"].append([op, lat, lon, round(median(debits), 1), len(debits)])
    os.makedirs("site/data/qos", exist_ok=True)
    for nom, liste in cases.items():
        with open(f"site/data/qos/{nom}.json", "w", encoding="utf-8") as f:
            json.dump(liste, f, separators=(",", ":"))
    return {"annee": annee, "points": len(points)}


TRAINS = ("tgv", "tgv_internationaux", "intercites_ter", "transiliens_rer", "metros")


def lignes_de_train(chemin):
    """Résultats mesurés à bord, par ligne et par opérateur.

    data/trains.json : [{type, nom, ops: {opérateur: [% de pages en moins de 5 s, tests, débit médian, tests]}}]
    """
    lignes = defaultdict(lambda: defaultdict(lambda: [0, 0, []]))
    annee, inconnues = None, set()
    with open(chemin, encoding="utf-8-sig", errors="replace", newline="") as f:
        sep = ";" if ";" in f.readline() else ","
        f.seek(0)
        for r in csv.DictReader(f, delimiter=sep):
            axe = (r.get("axis") or "").strip().lower()
            nom = (r.get("axis_name") or "").strip()
            protocole = (r.get("protocole") or "").upper()
            op = operateur(r.get("operator") or "")
            if axe not in TRAINS or not nom or not op:
                continue
            if protocole == "WEB":
                brut = (r.get("loaded_in_less_5_secondes") or "").strip().lower()
                if brut in ("1", "1.0", "true", "vrai", "oui"):
                    reussi = 1
                elif brut in ("0", "0.0", "false", "faux", "non"):
                    reussi = 0
                else:
                    inconnues.add(brut[:20])
                    continue
                cumul = lignes[(axe, nom)][op]
                cumul[0] += reussi
                cumul[1] += 1
            elif protocole in ("DOWNLOAD", "DLH"):
                try:
                    debit = float(r["bitrate_dl"].replace(",", "."))
                except (KeyError, ValueError, AttributeError):
                    continue
                if math.isfinite(debit) and debit >= 0:
                    lignes[(axe, nom)][op][2].append(debit)
            else:
                continue
            if not annee:
                trouve = re.search(r"20\d\d", r.get("date_start") or r.get("date_time_start") or "")
                annee = trouve and trouve.group()
    liste = [{"type": axe, "nom": nom, "ops": {
        op: [round(100 * ok / n) if n else None, n, round(median(d), 1) if d else None, len(d)]
        for op, (ok, n, d) in ops.items()}} for (axe, nom), ops in sorted(lignes.items())]
    os.makedirs("site/data", exist_ok=True)
    with open("site/data/trains.json", "w", encoding="utf-8") as f:
        json.dump(liste, f, ensure_ascii=False, separators=(",", ":"))
    tests = [sum(o[i] for ligne in liste for o in ligne["ops"].values()) for i in (1, 3)]
    return {"annee": annee, "lignes": len(liste), "pages": tests[0], "debits": tests[1], "inconnues": sorted(inconnues)[:5]}


meta = {"date": AUJOURDHUI, "logos": []}
if dates_lues:
    meta["nouveau"] = {"depuis": DEPUIS}
    print(len(recents), "émetteurs mis en service depuis le", DEPUIS)
else:
    print("::warning::Aucune date de mise en service lue : nouveautés non publiées")
# Les mesures sont un complément : leur absence n'empêche pas la publication
if len(sys.argv) > 2 and os.path.exists(sys.argv[2]):
    meta["qos"] = mesures(sys.argv[2])
    print(meta["qos"]["points"], "points de mesure Arcep")
if len(sys.argv) > 3 and os.path.exists(sys.argv[3]):
    meta["trains"] = lignes_de_train(sys.argv[3])
    print("Trains :", meta["trains"])
# Logos officiels des opérateurs, s'ils ont été déposés dans logos/
for chemin in glob.glob(os.path.join(os.path.dirname(os.path.abspath(__file__)), "logos", "*")):
    if chemin.lower().endswith((".svg", ".png", ".webp")):
        os.makedirs("site/logos", exist_ok=True)
        shutil.copy(chemin, "site/logos/")
        meta["logos"].append(os.path.basename(chemin))
with open("site/data/meta.json", "w", encoding="utf-8") as f:
    json.dump(meta, f)
print(lues, "lignes,", len(tuiles), "tuiles")
