# Arriva Driver PWA

PWA mobile-first per autisti Arriva Brescia. Funziona come Waze ma per le linee bus: mostra il percorso, traccia la posizione GPS, annuncia le fermate e calcola i ritardi in tempo reale.

## Stack

- React 18 + Vite
- Leaflet.js (mappe CARTO Voyager / Dark Matter)
- Tailwind CSS
- Web Speech API (italiano)
- Geolocation + DeviceOrientation API
- vite-plugin-pwa (manifest + service worker offline)
- localStorage per persistenza

## Funzionalità

- **NAVIGA**: navigazione stile Waze con auto-rotazione mappa, annunci vocali a 500m e 100m, calcolo ritardo, calibrazione fermate via long-press, segnalazione problemi
- **APPRENDI**: registrazione di nuove linee tracciando il percorso GPS, con suggerimento automatico di fermata quando il bus si ferma >15s
- **LINEE**: gestione delle linee salvate, anteprima su mappa, import/export JSON

## Sviluppo

```bash
npm install
npm run dev      # dev server su http://localhost:5173
npm run build    # produzione → dist/
npm run preview  # serve il build
```

## Installazione su Android

Apri l'app in Chrome → menu → "Aggiungi alla schermata Home". Funziona offline dopo il primo caricamento (tile mappa cachate).

## Privacy

Tutti i dati restano nel device (`localStorage`). Nessun backend, nessuna telemetria.
