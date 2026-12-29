"""Genera data/pla.json: el pla de 13 setmanes (21/12/2026 - 20/03/2027).

La setmana 1 és d'inici: el pla comença el dijous 24/12/2026 i els dies d'abans surten en gris.

Executa'l des de l'arrel del repositori:  python3 tools/genera_pla.py
Si vols canviar el pla, canvia aquest fitxer i torna'l a executar.
"""
import json
from datetime import date, timedelta
from pathlib import Path

INICI = date(2026, 12, 21)        # dilluns de la setmana 1
COMENCA = date(2026, 12, 24)      # primer dia amb sessions
NOMES_CROL_FINS = date(2026, 12, 31)
TEST_CROL = date(2027, 1, 5)
SENSE_BARRA_FINS = date(2026, 12, 31)  # fins aquest dia no hi ha estació de dominades ni politja            # primer dia de piscina després del crol continu   # fins aquest dia, a la piscina només crol (sense apnea, salvament, surar ni remolc)
PROVA = date(2027, 3, 20)         # data prevista de la prova física
DIES = ["Dilluns", "Dimarts", "Dimecres", "Dijous", "Divendres", "Dissabte", "Diumenge"]

# Fases (setmanes, ambdues incloses)
FASES = [
    (1, 4, "Base i tècnica"),
    (5, 8, "Força"),
    (9, 10, "Específic"),
    (11, 12, "Afinament"),
]
DESCARREGA = {4, 8}


def fase(s):
    for a, b, nom in FASES:
        if a <= s <= b:
            return nom
    return ""


def sessio(tipus, dur, titol, detall, passos=None, test=False):
    return {"tipus": tipus, "dur": bool(dur), "titol": titol, "detall": detall,
            "passos": passos or [], "test": test}


def ex(id, nom, series, objectiu, pas, unitat="reps", costat=None, tipus="principal", pes=True, segons=None):
    """Un exercici de força per al comptador guiat de l'app."""
    d = {"id": id, "nom": nom, "series": series, "objectiu": objectiu, "pas": pas,
         "unitat": unitat, "tipus": tipus, "pes": pes}
    if costat:
        d["costat"] = costat
    if segons:
        d["segons"] = segons
    return d


def series(*exs):
    return {"mode": "series", "exercicis": list(exs)}


def circuit(voltes, descans, *exs, cronometra=False, nota=""):
    return {"mode": "circuit", "voltes": int(voltes), "descansVolta": descans, "cronometra": cronometra,
            "nota": nota, "exercicis": list(exs)}


def amb(s, estructura):
    s["forca"] = estructura
    return s


def circuit_calaix(voltes, descans, pas_unic=False):
    p = (lambda n: 0) if pas_unic else (lambda n: n)
    return circuit(voltes, descans,
                   ex("discos", "Transport de 2 discos de 10 kg", 1, "40 m", p(1), unitat="dist", pes=False),
                   ex("calaix", "Pujades al calaix", 1, "10", p(1), pes=False),
                   ex("granger", "Transport de 2 manuelles a la mà", 1, "40 m", p(2), unitat="dist", pes=False),
                   ex("calaix", "Pujades al calaix", 1, "10", p(2), pes=False),
                   ex("gateig", "Gateig", 1, "10 m", p(3) if not pas_unic else 0, unitat="dist", pes=False),
                   ex("esprint", "Esprint", 1, "9 m", p(3) if not pas_unic else 0, unitat="dist", pes=False),
                   cronometra=True, nota="Amb l'armilla de 10 kg posada tota l'estona")


ESC_CURSA = "Escalfament · 15′: trot suau en Z1 i 4 acceleracions de 15″"
CALMA = "Tornada a la calma · 10′ suau i estiraments"
ESC_PISCINA = "Escalfament · 400 m suaus"
CALMA_PISCINA = "Tornada a la calma · 200 m suaus"


def vo2_llarg(s):
    sets = {1: "5 × 3′", 2: "5 × 3′", 3: "6 × 3′", 4: "4 × 3′", 5: "5 × 4′", 6: "5 × 4′",
            7: "5 × 4′", 8: "4 × 3′", 9: "4 × 4′ + 4 × 1′ fort", 10: "4 × 4′ + 4 × 1′ fort",
            11: "4 × 3′", 12: "3 × 2′ a ritme de prova"}[s]
    return sessio("cursa", True, "VO2 llarg", f"{sets} a 170-180 ppm, rec. 2-3′ de trot",
                  [ESC_CURSA, f"Part principal · {sets} a 170-180 ppm (Z4 alta-Z5), 2-3′ de trot entre sèries", CALMA])


def z2(s, llarg=False):
    if llarg:
        mins = {4: "50′", 8: "50′", 12: "—"}.get(s, "70-80′")
        return sessio("cursa", False, "Z2 llarg", f"{mins} de cursa o 90′ de bici, 130-145 ppm",
                      ["Escalfament · 10′ en Z1", f"Part principal · {mins} a 130-145 ppm, mai per sobre de 150", "Tornada a la calma · 5′ caminant"])
    mins = {4: "40′", 8: "40′", 12: "30′"}.get(s, "50-60′")
    return sessio("cursa", False, f"Z2 {mins}", "130-145 ppm, mai per sobre de 150",
                  ["Escalfament · 10′ en Z1 i mobilitat", f"Part principal · {mins} a 130-145 ppm", "Tornada a la calma · 5′ caminant"])


def vo2_curt(s):
    if s in (1, 5):
        return sessio("cursa", True, "Test exercici 1", "Exercici 1 sencer, descansat i cronometrat",
                      ["Escalfament · 15′ i 3 rectes de 20 m amb gir",
                       "Test · 8 rectes + 16 llançaments, 10 + 20, 12 + 24, sense parar. Apunta el temps",
                       "Tornada a la calma · 10′ suau"], test=True)
    if s in (9, 10):
        return sessio("cursa", True, "Exercici 1 sencer", "1-2 cops a ritme de prova, 6′ de descans",
                      [ESC_CURSA, "Part principal · exercici 1 sencer, 1-2 cops", CALMA])
    reps = {4: "1 × 10", 8: "1 × 10", 11: "2 × 8", 12: "1 × 6"}.get(s, "2 × 10")
    return sessio("cursa", True, "VO2 curt", f"{reps} × 30″ fort / 30″ suau en rectes de 20 m",
                  [ESC_CURSA, f"Part principal · {reps} × (30″ fort + 30″ suau), en rectes de 20 m girant al con. 3′ entre sèries", CALMA])


def piscina_z2(s):
    m = {4: "1.200 m", 8: "1.200 m", 12: "1.000 m"}.get(s, "1.800 m" if s < 5 else "2.000 m")
    return sessio("piscina", False, "Z2 + tècnica", f"{m} · tocar paret, salvament, surar",
                  [ESC_PISCINA,
                   "6 × 100 m crol còmode, 20″ de descans, tocant la paret amb la mà (sense tombarella)",
                   "4 × 25 m de crol de salvament amb el cap fora",
                   "4 × 30-45″ surant amb el cap i les mans fora (batedora)" + ("" if s < 5 else " · + 4 × 25 m de remolc"),
                   CALMA_PISCINA])


def piscina_int(s):
    if s == 1:
        return sessio("piscina", True, "Test 100 m crol", "100 m sense impuls + 6 × 50 m ràpids",
                      [ESC_PISCINA, "Test · 100 m de crol tocant la paret amb la mà, sense impuls. Apunta el temps",
                       "6 × 50 m ràpids, 1′ de descans", CALMA_PISCINA], test=True)
    if s in (9, 10):
        return sessio("piscina", True, "Exercici 3 cronometrat", "Exercici 3 complet + 6 × 50 m",
                      [ESC_PISCINA, "Exercici 3 complet, cronometrant cada fase (sempre amb algú vigilant)",
                       "6 × 50 m ràpids, 1′ de descans", CALMA_PISCINA], test=(s == 9))
    n = {4: "6", 8: "6", 12: "4"}.get(s, "8" if s < 5 else "10")
    return sessio("piscina", True, "Intensitat", f"{n} × 50 m ràpids + apnea + remolc",
                  [ESC_PISCINA, f"{n} × 50 m ràpids, 1′ de descans (objectiu: de 70″ a 60″)",
                   "4-6 × 12-15 m d'apnea, 1′ de descans. Sempre amb algú vigilant i sense hiperventilar",
                   "4 × 25 m de remolc amb una ampolla plena o un pes petit", CALMA_PISCINA])


def forca(s, quina):
    if s <= 4:
        reps, sr = "3-4 × 8-10", (3 if s <= 2 else 4, "8-10")
    elif s <= 8:
        reps, sr = "4 × 5-6, més pes", (4, "5-6")
    elif s <= 10:
        reps, sr = "3 × 5", (3, "5")
    else:
        reps, sr = "lleugera, 2 × 5", (2, "5")
    if s in DESCARREGA:
        reps, sr = "2 × 8, pes moderat", (2, "8")
    n, obj = sr
    if quina == "A":
        return amb(sessio("forca", True, "Força A · Calaix i cames", reps,
                          ["Pujades al calaix amb armilla i 2 manuelles (de 2 × 10 a 2 × 12 kg) · 4 × 10 per cama",
                           f"Esquat búlgar amb manuelles · {reps}",
                           f"Pes mort romanès amb manuelles · {reps}",
                           "Passeig del granger amb 2 manuelles pesades · 4 × 40 m",
                           "Planxa · 3 × 45″"]),
                   series(ex("calaix", "Pujades al calaix amb armilla i 2 manuelles", 4, "10 per cama", 0, costat="cama"),
                          ex("bulgar", "Esquat búlgar amb manuelles", n, obj, 1, costat="cama"),
                          ex("pesmort", "Pes mort romanès amb manuelles", n, obj, 2),
                          ex("granger", "Passeig del granger amb 2 manuelles pesades", 4, "40 m", 3, unitat="dist"),
                          ex("planxa", "Planxa", 3, "45″", 4, unitat="temps", segons=45, tipus="accessori", pes=False)))
    if quina == "B":
        return amb(sessio("forca", False, "Força B · Braços", reps,
                          ["Dominades · 4 sèries de 2 menys del màxim (o negatives de 5″)",
                           f"Jaló al pit a la politja · {reps}",
                           f"Rem amb manuella · {reps} per braç",
                           f"Press banca amb manuelles o fons · {reps}",
                           "Rotació externa d'espatlla a la politja · 2 × 15"]),
                   series(ex("dominades", "Dominades", 4, "2 menys del màxim (o negatives de 5″)", 0, pes=False),
                          ex("jalo", "Jaló al pit a la politja", n, obj, 1),
                          ex("rem", "Rem amb manuella", n, obj, 2, costat="braç"),
                          ex("press", "Press banca amb manuelles", n, obj, 3),
                          ex("rotacio", "Rotació externa d'espatlla a la politja", 2, "15", 4, costat="braç", tipus="accessori")))
    if quina == "B2":
        voltes = "2" if s in DESCARREGA or s >= 11 else "3"
        return amb(sessio("forca", False, "Força B2 · Braços (resistència)", f"Circuit, {voltes} voltes",
                          [f"Circuit {voltes} voltes, 2′ entre voltes:",
                           "12 jalons amb braços estirats a la politja (gest de la braçada)",
                           "15 extensions de tríceps a la politja",
                           "12 rems amb manuella · 10 flexions · 30″ de planxa lateral per costat"]),
                   circuit(voltes, 120,
                           ex("jalobracos", "Jalons amb els braços estirats a la politja", 1, "12", 1),
                           ex("triceps", "Extensions de tríceps a la politja", 1, "15", 2),
                           ex("rem", "Rems amb manuella", 1, "12 per braç", 3, costat="braç"),
                           ex("flexions", "Flexions", 1, "10", 3, pes=False),
                           ex("planxalat", "Planxa lateral", 1, "30″ per costat", 3, unitat="temps", segons=30, costat="costat", pes=False)))
    # C: circuit de calaix
    if s in (9, 10):
        return amb(sessio("forca", True, "Força C · Circuit sencer", "Exercici 2 sense trineu, 2 cops cronometrat",
                          ["Amb l'armilla de 10 kg: 40 m discos + 10 calaix + 40 m manuelles + 10 calaix + 10 m gateig + esprint 9 m",
                           "2 cops, 4′ de descans. Apunta el temps de cada volta"]),
                   circuit_calaix(2, 240, pas_unic=True))
    voltes = {4: "3", 8: "3", 11: "2", 12: "0"}.get(s, "4")
    if voltes == "0":
        return sessio("descans", False, "Descans", "Afinament: res dur")
    return amb(sessio("forca", True, "Força C · Circuit calaix", f"Exercici 2 sense trineu, {voltes} voltes",
                      [f"Amb l'armilla de 10 kg, {voltes} voltes amb 3′ de descans:",
                       "40 m amb 2 discos de 10 kg sota les aixelles · 10 pujades al calaix",
                       "40 m amb 2 manuelles a la mà · 10 pujades al calaix",
                       "10 m de gateig · esprint de 9 m. Cronometra cada volta"]),
               circuit_calaix(voltes, 180))


def mobilitat():
    """Mobilitat de malucs, turmells i espatlles + core, guiada pel comptador (tot per temps, sense pes)."""
    s = sessio("mobilitat", False, "Mobilitat i core", "20′",
               ["Cercles de maluc · 20″ cada sentit",
                "Balanceig de cama endavant i enrere · 30″ per cama",
                "Estirament del flexor del maluc (genoll a terra) · 40″ per costat",
                "Esquat profund aguantat · 45″",
                "Turmell: genoll a la paret · 30″ per cama",
                "Pont de glutis · 45″",
                "Espatlles: pas del pal per sobre del cap · 45″",
                "Planxa · 3 × 40″",
                "Planxa lateral · 2 × 30″ per costat",
                "Bird-dog · 2 × 40″"])
    t = lambda id, nom, series, segons, pas, costat=None, descans=None: {
        **ex(id, nom, series, f"{segons}″", pas, unitat="temps", segons=segons, costat=costat, tipus="mobilitat", pes=False),
        **({"descans": descans} if descans else {})}
    s["forca"] = {"mode": "series", "auto": True, "clauDesc": "mob", "descansExercici": 15,
                  "nota": "Tot va per temps: cada exercici comença sol. Moviments lents i sense dolor.",
                  "exercicis": [
                      t("cerclesmaluc", "Cercles de maluc", 1, 20, 0, costat="sentit"),
                      t("balanceig", "Balanceig de cama endavant i enrere", 1, 30, 1, costat="cama"),
                      t("flexormaluc", "Estirament del flexor del maluc", 1, 40, 2, costat="costat"),
                      t("esquatprofund", "Esquat profund aguantat", 1, 45, 3),
                      t("turmell", "Turmell: genoll a la paret", 1, 30, 4, costat="cama"),
                      t("pont", "Pont de glutis", 1, 45, 5),
                      t("pal", "Pas del pal per sobre del cap", 1, 45, 6),
                      t("planxa", "Planxa", 3, 40, 7, descans=20),
                      t("planxalat", "Planxa lateral", 2, 30, 8, costat="costat", descans=20),
                      t("birddog", "Bird-dog", 2, 40, 9, descans=20),
                  ]}
    return s


def descans():
    return sessio("descans", False, "Descans", "")


def simulacre():
    return sessio("prova", True, "Simulacre complet", "Els 3 exercicis encadenats, 15′ entre cadascun",
                  ["Escalfament · 15′", "Exercici 1 → 15′ → exercici 2 (circuit) → 15′ → exercici 3. Apunta els tres temps"], test=True)


def setmana(s):
    d = {
        0: (vo2_llarg(s), forca(s, "A")),
        1: (piscina_z2(s), forca(s, "B")),
        2: (z2(s), mobilitat()),
        3: (piscina_int(s), forca(s, "B2")),
        4: (vo2_curt(s), forca(s, "C")),
        5: (z2(s, llarg=True), descans()),
        6: (descans(), descans()),
    }
    if s in (9, 11):   # setmanes de simulacre: el dijous i el divendres, suaus
        d[3] = (piscina_z2(s), forca(s, "B2"))
        d[4] = (sessio("cursa", False, "Z2 30′ + acceleracions", "Suau, per arribar fresc al simulacre",
                       ["Part principal · 30′ a 130-145 ppm", "4 acceleracions de 15″", "Estiraments suaus"]), descans())
        d[5] = (simulacre(), descans())
    if s == 12:   # setmana de la prova
        d[0] = (vo2_llarg(s), mobilitat())
        d[1] = (piscina_z2(s), descans())
        d[2] = (z2(s), descans())
        d[3] = (piscina_int(s), descans())
        d[4] = (descans(), descans())
        d[5] = (sessio("prova", True, "PROVA FÍSICA", "Escalfa bé, menja 3 h abans i porta banyador i casquet"), descans())
    return d


def nomes_crol(s):
    """Fins a NOMES_CROL_FINS: piscina = crol continu, sense sèries ni fases."""
    return sessio("piscina", False, "Crol continu", "1.500 m de crol seguits, a ritme còmode",
                  ["1.500 m de crol continu a ritme còmode (Z2). Tocant la paret amb la mà, sense tombarella"])


def forca_casa(s):
    """Força B i B2 només amb manuelles i banc (sense estació de dominades ni politja)."""
    if s["titol"].startswith("Força B2"):
        return amb(sessio("forca", False, "Força B2 · Braços (resistència)", "Circuit, 3 voltes · només manuelles",
                          ["Circuit 3 voltes, 2′ entre voltes:",
                           "12 pullovers amb manuella al banc (gest de la braçada)",
                           "12 extensions de tríceps per sobre del cap amb manuella",
                           "12 rems amb manuella · 10 flexions · 30″ de planxa lateral per costat"]),
                   circuit(3, 120,
                           ex("pullover", "Pullovers amb manuella al banc", 1, "12", 1),
                           ex("tricepscap", "Extensions de tríceps per sobre del cap", 1, "12", 2),
                           ex("rem", "Rems amb manuella", 1, "12 per braç", 3, costat="braç"),
                           ex("flexions", "Flexions", 1, "10", 3, pes=False),
                           ex("planxalat", "Planxa lateral", 1, "30″ per costat", 3, unitat="temps", segons=30, costat="costat", pes=False)))
    if s["titol"].startswith("Força B"):
        return amb(sessio("forca", False, "Força B · Braços", "3-4 × 8-10 · només manuelles",
                          ["Rem inclinat amb dues manuelles · 4 × 8-10",
                           "Pullover amb manuella al banc · 3 × 10",
                           "Rem amb manuella recolzat al banc · 3 × 8-10 per braç",
                           "Press banca amb manuelles · 3 × 8-10",
                           "Ocells inclinat amb manuelles, pes lleuger · 2 × 15"]),
                   series(ex("reminclinat", "Rem inclinat amb dues manuelles", 4, "8-10", 0),
                          ex("pullover", "Pullover amb manuella al banc", 3, "10", 1),
                          ex("rem", "Rem amb manuella recolzat al banc", 3, "8-10", 2, costat="braç"),
                          ex("press", "Press banca amb manuelles", 3, "8-10", 3),
                          ex("ocells", "Ocells inclinat amb manuelles", 2, "15", 4, tipus="accessori")))
    return s


def setmana_inici():
    """Setmana 1 (21-27 des): de dilluns a dimecres, abans de començar; de dijous a diumenge, entrada suau."""
    abans = sessio("descans", False, "Abans de començar", "")
    return {
        0: (abans, abans), 1: (abans, abans), 2: (abans, abans),
        3: (piscina_z2(1), forca(1, "B")),
        4: (z2(1), mobilitat()),
        5: (z2(1, llarg=True), descans()),
        6: (descans(), descans()),
    }


def main():
    setmanes = []
    num = 1
    dia = INICI
    while dia <= PROVA:
        c = num - 1                     # setmana de contingut (la 1 del pla de 12 setmanes = la 2 del calendari)
        plantilla = setmana_inici() if num == 1 else setmana(c)
        dies = []
        for i, (mati, tarda) in plantilla.items():
            data = dia + timedelta(days=i)
            if data > PROVA + timedelta(days=1):
                break
            if data <= NOMES_CROL_FINS and mati["tipus"] == "piscina":
                mati = nomes_crol(mati)
            elif data == TEST_CROL and mati["tipus"] == "piscina":   # el test de 100 m passa a la primera piscina de gener
                mati = {**mati, "titol": "Test 100 m crol + Z2", "test": True,
                        "passos": [mati["passos"][0], "Test · 100 m de crol tocant la paret amb la mà, sense impuls. Apunta el temps"] + mati["passos"][1:]}
            if data <= SENSE_BARRA_FINS and tarda["tipus"] == "forca":
                tarda = forca_casa(tarda)
            dies.append({"data": data.isoformat(), "nom": DIES[i], "mati": mati, "tarda": tarda,
                         "abans": data < COMENCA})
        setmanes.append({"num": num, "inici": dia.isoformat(), "fase": "Inici" if num == 1 else fase(c),
                         "descarrega": c in DESCARREGA, "dies": dies})
        num += 1
        dia += timedelta(days=7)

    pla = {
        "versio": 1,
        "prova": PROVA.isoformat(),
        "comenca": COMENCA.isoformat(),
        "zones": {"Z1": [0, 120], "Z2": [121, 150], "Z3": [151, 165], "Z4": [166, 179], "Z5": [180, 999]},
        "barem": {  # temps màxim (segons) per a cada nota, «resta de persones»
            "ex1": [[10, 200], [9.5, 216], [9, 227], [8.5, 233], [8, 239], [7.5, 245], [7, 251], [6.5, 257], [6, 263], [5.5, 269], [5, 275],
                    [4.5, 281], [4, 287], [3.5, 293], [3, 299], [2.5, 305], [2, 311], [1.5, 317], [1, 323], [0.5, 329]],
            "ex2": [[10, 86], [9.5, 102], [9, 113], [8.5, 119], [8, 125], [7.5, 131], [7, 137], [6.5, 143], [6, 149], [5.5, 155], [5, 161],
                    [4.5, 167], [4, 173], [3.5, 179], [3, 185], [2.5, 191], [2, 197], [1.5, 203], [1, 209], [0.5, 215]],
            "ex3": [[10, 128], [9.5, 144], [9, 155], [8.5, 161], [8, 167], [7.5, 173], [7, 179], [6.5, 185], [6, 191], [5.5, 197], [5, 203],
                    [4.5, 209], [4, 215], [3.5, 221], [3, 227], [2.5, 233], [2, 239], [1.5, 245], [1, 251], [0.5, 257]],
        },
        # Curses de l'Strava abans de començar el pla (ritme mitjà, segons per km)
        "historic": [["2026-10-30", 469], ["2026-11-02", 476], ["2026-11-04", 472], ["2026-11-06", 452],
                     ["2026-11-09", 436], ["2026-11-11", 429], ["2026-11-16", 406], ["2026-11-20", 389],
                     ["2026-11-23", 381], ["2026-11-27", 375], ["2026-12-02", 424], ["2026-12-12", 427],
                     ["2026-12-14", 428], ["2026-12-16", 410], ["2026-12-21", 399], ["2026-12-23", 359]],
        "setmanes": setmanes,
    }
    out = Path(__file__).resolve().parent.parent / "data" / "pla.json"
    out.parent.mkdir(exist_ok=True)
    out.write_text(json.dumps(pla, ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"{out}: {len(setmanes)} setmanes")


if __name__ == "__main__":
    main()
