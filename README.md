# SkyWatch – lietadlá v okolí

Živá mapa lietadiel v okolí s upozornením do prehliadača, keď prelet smeruje blízko tvojej polohy. Osobný učebný projekt v Node.js.

**Živá ukážka:** https://skywatch.mesiarm.sk

## Čo vie

- mapa a tabuľka lietadiel v okruhu 50 km (Žilina, Trenčín, Viedeň, Freistadt), obnovuje sa každých 10 sekúnd, lietadlá sa hýbu plynule
- po kliknutí na lietadlo výška, rýchlosť, stúpanie, trasa a majiteľ ([adsbdb](https://www.adsbdb.com/))
- aerolinka (orientačne podľa callsignu), registrácia, typ a smer letu
- zvýraznenie Airbusu A380
- upozornenie cez Web Push, keď má A380, Boeing 747, vojenský či iný vzácny stroj alebo lietadlo v núdzi v najbližšej minúte preletieť do 30 km od teba, aj pri zatvorenej stránke (na iPhone treba stránku najprv pridať na plochu)
- voliteľne upozornenie aj cez [ntfy](https://ntfy.sh) na jedno pevné miesto

## Ako je to postavené

- **Server:** Node.js bez webového frameworku (vstavaný `http` modul). Odpovede zo zdroja dát drží 9 sekúnd v pamäti.
- **Frontend:** čisté HTML, CSS a JavaScript, mapa v Leaflet s podkladom OpenStreetMap.
- **Upozornenia:** server z polohy, rýchlosti a smeru lietadla počíta, ako blízko preletí. Blízkych odberateľov obslúži jedným dotazom na zdroj dát.
- **Dáta o lietadlách:** [adsb.fi](https://adsb.fi/) (osobné nekomerčné použitie), záložne [adsb.lol](https://www.adsb.lol/).
- **Nasadenie:** Docker za nginx.

## Spustenie

Potrebný je Node.js 24.

```bash
npm install
npm start
```

Aplikácia beží na http://localhost:3001.

### Upozornenia

Bez nastavenia sú vypnuté. Kľúče pre Web Push vygeneruješ príkazom:

```bash
npx web-push generate-vapid-keys
```

Do súboru `.env` (nepatrí do gitu) doplň:

| Premenná | Význam |
|---|---|
| `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` | kľúče pre Web Push |
| `NOTIFY_RADIUS_KM` | ako blízko musí lietadlo preletieť (predvolene 30) |
| `NTFY_TOPIC` | voliteľné, téma v ntfy |
| `HOME_LAT`, `HOME_LON` | voliteľné, miesto pre ntfy upozornenia |

a spusti server s týmto súborom:

```bash
node --env-file=.env --use-system-ca apps/server/src/main.js
```

### Testy

```bash
npm test
```

## Súkromie

Pri zapnutí upozornení server uloží odber prehliadača a polohu zaokrúhlenú na približne 100 m. Po vypnutí upozornení ich zmaže. Upozornenia fungujú len na Slovensku a v okolí.

## Nasadenie

`deploy/deploy.sh` nahrá aplikáciu cez SSH na server, kde už je Docker, nginx a certbot, a spustí ju cez Docker Compose. Cieľ sa nastavuje premennými `SERVER` a `KEY`.
