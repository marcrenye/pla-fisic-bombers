# Pla físic · Bombers 81/26

Calendari d'entrenament per a la prova física de l'oposició de Bombers de la Generalitat (convocatòria 81/26).

**Web:** https://marcrenye.github.io/pla-fisic-bombers/

## Què fa

- **Setmana:** el pla de 13 setmanes (del 21/12/2026 al 20/03/2027; comença el 24/12, els dies d'abans surten en gris), amb el matí (cursa o piscina) i la tarda (força) de cada dia.
  Cada sessió es pot **canviar** (fa sol → cursa, plou → piscina), **intercanviar** amb una altra de la setmana o saltar. També es poden **arrossegar**: mantenint premuda una sessió (o l'apnea) es mou a un altre dia o, deixant-la un moment sobre «Setmana següent/anterior», a una altra setmana. Es pot anul·lar tot un dia, només el matí o només la tarda (queda amb una creu vermella) i recuperar-ho després.
  L'app avisa si queden dues sessions dures de cames en dies seguits.
- **Sessió del dia:** els passos per marcar, el registre (durada, distància, FC mitjana, sensacions, notes) i la FC en repòs.
- **Apnea:** pla d'apnea en sec per fer a casa (taules de CO₂ i d'O₂, apnea caminant i després d'esforç), dins del mateix calendari (franja «Apnea · nit», amb capçalera verda) i temporitzador guiat amb so i vibració. Els tests de les setmanes 1, 4, 7 i 10 ajusten els temps de les taules.
- **Evolució:** ritme de les curses suaus, FC en repòs, tests dels 3 exercicis amb la nota del barem, marques i compliment per setmana.
- **Dades:** sincronització amb Google Drive, còpia manual i, més endavant, Strava.

## Estructura

| Fitxer | Què hi ha |
| --- | --- |
| `index.html` | La pàgina |
| `css/app.css` | Estils |
| `js/app.js` | Vistes i lògica |
| `js/store.js` | Dades de l'usuari (navegador) i fusió entre dispositius |
| `js/drive.js` | Sincronització amb Google Drive |
| `js/exercicis.js` | Dibuixos (figura de pals, inici → final) i consells de cada exercici de força |
| `js/arrossega.js` | Arrossegar sessions entre dies i setmanes (tàctil i ratolí) |
| `js/apnea.js` | Pla d'apnea en sec i temporitzador |
| `js/strava.js` | Connexió amb l'Strava (a través de `worker/strava-worker.js`) |
| `js/config.js` | Client de Google i nom del fitxer de Drive |
| `data/pla.json` | El pla (generat) |
| `tools/genera_pla.py` | Genera `data/pla.json`. Per canviar el pla, edita'l i executa `python3 tools/genera_pla.py` |

En cada versió nova cal pujar el número `VERSIO` de `js/app.js` i els `?v=` d'`index.html`.

## Dades

Les dades es guarden al navegador i, si s'hi connecta, en un fitxer `pla-fisic-bombers-dades.json` del Google Drive de l'usuari
(abast `drive.file`: l'app només veu aquest fitxer). Cada registre porta l'hora de l'última modificació i, en fusionar dispositius,
guanya el més recent.
