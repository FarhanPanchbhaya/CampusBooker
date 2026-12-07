# Campus Booker — Reactivate York

An interactive campus map and directory that helps York University students discover and book available common rooms, study rooms, lounges, workshops, meeting spaces, and courtyards across Keele Campus.

Live deployment: [reactivateyork-booker.vercel.app](https://reactivateyork-booker.vercel.app/)

## Features

- **Interactive Campus Map**: Category-coded map pins, clickable college overview hubs when zoomed out, hover synchronization with the directory list, and a Campus / Clean / Detailed map layer switcher.
- **Smart Filtering & Search**: Filter by college/building, space category (`Common Room`, `Lounge`, `Study`, `Meeting & Event`, `Workshop`, `Courtyard`), `Walk-in OK`, `Food allowed`, and live `Open now` status (evaluated in `America/Toronto` time).
- **Actionable Booking Drawer**: Direct booking form links, one-click prefilled booking email drafts, copyable college emails, shareable room URLs (`?space=<id>`), and Google Maps directions.
- **Normalized, Validated JSON Data**: Zero duplicated booking info blocks or comment-hack entries, backed by an automated schema validator.

## Tech Stack

- React 18 + Vite
- Leaflet + React Leaflet
- Normalized JSON data files + Node validation script

## Data Structure (`src/data/`)

The data layer is split into three clean files joined by `src/data/index.js`:

1. **`src/data/buildings.json`** — Allowed campus buildings/colleges, short names, codes, and center coordinates.
2. **`src/data/bookingChannels.json`** — Reusable booking workflows (TUUS, Bethune Self-Service, Calumet & Stong MachForm, SCLD Service Request, York Libraries, etc.) so shared links and instructions are updated in one place.
3. **`src/data/rooms.json`** — Strictly typed list of bookable spaces referencing `buildingId` and `bookingChannelId`.

### Example Space Entry

```json
{
  "id": "bethune-112",
  "roomNumber": "Room 112",
  "buildingId": "BETHUNE",
  "category": "Lounge",
  "name": "Bethune JACS",
  "position": [43.772983, -79.50906],
  "capacity": { "min": 92, "max": 92 },
  "hours": { "open": "09:00", "close": "21:00" },
  "accessibility": ["Near elevator"],
  "foodAllowed": true,
  "walkInAllowed": false,
  "description": "Large student lounge filled with couches, pool tables, and ping-pong tables.",
  "imageUrl": null,
  "ownerEmail": "bethune@yorku.ca",
  "bookingChannelId": "tuus",
  "bookingNotes": []
}
```

### Validating Data

Run the built-in validator after editing any JSON file (also runs automatically during `npm run build`):

```bash
npm run validate:data
```

It checks unique IDs, valid building/channel references, valid categories, 24-hour time formats, valid email addresses, non-overlapping map coordinates, and existing local image paths.

## Run Locally

```bash
npm install
npm run dev
```

## Build

```bash
npm run build
```
