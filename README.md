<div align="center">
  <img src="public/logo_Transparent.png" alt="SideSense logo" width="420" />
  <h1>Bus SideSense</h1>
  <p><strong>Find the shadier side of your bus journey.</strong></p>
  <p>Plan a trip, choose a departure time, and compare the sun exposure on the left and right sides of the bus.</p>
</div>

---
## Live version

[bus-sidesense.vercel.app
](https://bus-sidesense.vercel.app)

---
## How It Works

1. **Enter your origin and destination** using map links or coordinates.
2. **Pick your travel date and departure time** (evaluated in your departure location's local time zone).
3. **Compare route options** to see a route map preview, trip distance, and estimated duration.
4. **Check your recommended side** - **Left**, **Right**, or **Either** - along with a clear breakdown of sun exposure across the trip.
5. **Expand the 5-minute timeline** if you want to see how the sun shifts along the way.

Bus SideSense checks the sun's angle and strength relative to the direction the bus is heading, then recommends the side with less direct sun. If exposure is negligible (such as at night), mostly from the front or back, or nearly equal on both sides, it tells you so instead of forcing a guess.

---

## Supported Locations

You can paste any of the following into the **From** and **To** fields:

- **Google Maps links:** Place links, directions links, or mobile short links (`maps.app.goo.gl/...`)
- **OpenStreetMap links:** Standard links, pinned markers, place searches, or short links (`osm.org/go/...`)
- **Coordinates:** Latitude and Longitude (`30....., 31.....`)

---

## Getting Started

No accounts or API keys are required to run Bus SideSense on your computer.

### Option 1: One-click launch

- **Windows:** Double-click `run.bat` (runs via WSL).
- **macOS / Linux:** Run the launch script from the project folder:
  ```bash
  ./run.sh
  ```

The script checks for Node.js, installs dependencies if needed, builds the app, starts the server, and opens it in your browser. Optional flags: `./run.sh --dev` (development mode) or `./run.sh --rebuild` (force a fresh build).

### Option 2: Manual setup

**Requirements:** Node.js 20.9 or newer and `npm`.

```bash
git clone https://github.com/iMasry-Git/bus-sidesense.git
cd bus-sidesense
npm ci
npm run dev
```

Then open `http://localhost:3000` in your browser.

---

## Optional Configuration & Hosting

By default, Bus SideSense uses free public OpenStreetMap services (OSRM for routing, Nominatim for place-name lookup, and OSM map tiles), so no `.env.local` file is needed locally.

If you deploy the app publicly (for example, on Vercel):

- Set `OSM_USER_AGENT` in your hosting environment variables (for example, `BusSideSense/1.0 (you@example.com)`), as Nominatim blocks requests without an app contact identifier.
- Keep in mind that public OSRM and Nominatim servers are rate-limited and meant for light/personal use. For heavier traffic, self-host them and point `OSRM_BASE_URL` and `NOMINATIM_BASE_URL` to your own instances. See [`.env.example`](.env.example) for all available overrides.

---

## Good to Know (Limitations)

Bus SideSense is designed as practical comfort guidance rather than an exact measurement or UV/medical guarantee:

- **Clear-sky estimate:** Cloud cover, haze, rain, and weather forecasts are not factored in.
- **No physical shade:** Buildings, trees, hills, tunnels, and roadside barriers are not modeled.
- **Window tint:** Glass tinting and reflections vary by coach and are not included.
- **No live traffic:** Travel times come from free-flow road estimates and do not account for traffic delays or intermediate bus stops.
- **Vehicle direction, not seat numbers:** **Left** and **Right** always refer to the sides of the bus when facing forward, not a specific operator's seat map.
