# AClimate SDK JS

## 🏷️ Version and Tags

**Current version:** `v0.1.0`  
**Tags:** `aclimate`, `climate`, `agriculture`, `javascript`, `typescript`, `sdk`, `api`

---

## 📌 Introduction

AClimate SDK JS is a JavaScript/TypeScript client for consuming endpoints from the AClimate v3 API. It provides typed methods for countries, administrative regions, locations, historical climate data, climatology, agroclimatic indicators, GeoServer data (point values, raster export, rasters clipped by a polygon, administrative areas and layer styles), and available periods.

The SDK is **framework-agnostic**: it only uses `fetch` and returns promises, so the same package works without changes in React, Angular, Vue, Svelte or Node. It has no runtime dependencies and ships as ESM and CommonJS with TypeScript declarations.

It is the JavaScript counterpart of [`aclimatesdkpy`](https://github.com/CIAT-DAPA/aclimatesdkpy).

---

## ✅ Prerequisites

- A browser, or Node `18` or higher (both provide `fetch`).
- A valid access token for the AClimate API, issued by Keycloak.

---

## 📦 Installation

Install it from GitHub:

```bash
npm install github:CIAT-DAPA/aclimatesdkjs
```

The package is built automatically when it is installed this way.

## 📦 Uninstall

```bash
npm uninstall aclimatesdkjs
```

---

## 🔐 Authentication

The SDK **never logs in and never handles client secrets**: the application gets the access token and gives it to the client. This keeps secrets out of frontend code, where anyone could read them.

Use `getToken` when the application renews the token over time. It is called before every request and can be async:

```ts
import { AClimateClient } from "aclimatesdkjs";

const client = new AClimateClient({
  baseUrl: "https://api.aclimate.org",
  getToken: () => keycloak.token, // e.g. with keycloak-js
});
```

Or use a fixed token, and replace it later with `setToken`:

```ts
const client = new AClimateClient({ token: "YOUR_ACCESS_TOKEN" });

client.setToken("RENEWED_ACCESS_TOKEN");
```

If the API answers `401` and a `getToken` function is configured, the SDK asks for the token again and retries the request once when the function returns a different token. This gives the application the chance to renew an expired token.

Client options:

| Option | Default | Description |
|---|---|---|
| `baseUrl` | `https://api.aclimate.org` | Base URL of the API |
| `token` | - | Fixed access token |
| `getToken` | - | Function that returns the current access token (sync or async) |
| `timeoutMs` | `30000` | Request timeout in milliseconds (`0` disables it) |
| `retries` | `2` | Extra attempts after a network failure (API errors are not retried) |
| `retryDelayMs` | `500` | Base wait between attempts; it doubles on every attempt |
| `fetch` | global `fetch` | `fetch` implementation to use |

---

## ⚙️ Basic Usage

```ts
import { AClimateClient, AClimateApiError } from "aclimatesdkjs";

const client = new AClimateClient({ getToken: () => keycloak.token });

try {
  const countries = await client.getCountries();
  console.log(countries);
} catch (error) {
  if (error instanceof AClimateApiError) {
    console.error(error.status, error.detail);
  }
}
```

### Errors

| Error | When |
|---|---|
| `AClimateApiError` | The API answered with an error status. It has `status` (HTTP code) and `detail` (message of the API) |
| `AClimateAuthError` | There is no token to send (`token` and `getToken` are missing or returned nothing) |

Network failures and timeouts are thrown as the original `fetch` error after the retries are exhausted.

---

## 🧩 Using it with a framework

Create the client once and share it. The calls are the same in every framework.

**React**

```tsx
import { useEffect, useState } from "react";
import type { Country } from "aclimatesdkjs";
import { client } from "./aclimate"; // new AClimateClient({...})

export function Countries() {
  const [countries, setCountries] = useState<Country[]>([]);

  useEffect(() => {
    client.getCountries().then(setCountries);
  }, []);

  return <ul>{countries.map((country) => <li key={country.id}>{country.name}</li>)}</ul>;
}
```

**Angular**

```ts
import { Injectable } from "@angular/core";
import { AClimateClient, type Country } from "aclimatesdkjs";

@Injectable({ providedIn: "root" })
export class AClimateService {
  private readonly client = new AClimateClient({ getToken: () => this.auth.token });

  constructor(private readonly auth: AuthService) {}

  getCountries(): Promise<Country[]> {
    return this.client.getCountries();
  }
}
```

**Vue**

```vue
<script setup lang="ts">
import { onMounted, ref } from "vue";
import type { Country } from "aclimatesdkjs";
import { client } from "./aclimate";

const countries = ref<Country[]>([]);
onMounted(async () => {
  countries.value = await client.getCountries();
});
</script>
```

---

## 🌎 Supported Interfaces

| SDK method | API endpoint |
|---|---|
| `validateToken` | `/auth/token/validate` |
| `getCountries` | `/countries` |
| `getCountriesByName` | `/countries/by-name` |
| `getAdmin1ByCountryIds` | `/admin1/by-country-ids` |
| `getAdmin1ByName` | `/admin1/by-name` |
| `getAdmin2ByCountryIds` | `/admin2/by-country-ids` |
| `getAdmin2ByName` | `/admin2/by-name` |
| `getLocationsByMachineName` | `/locations/by-machine-name` |
| `getLocationsByName` | `/locations/by-name` |
| `getLocationsBySearch` | `/locations/search` |
| `getLocationsById` | `/locations/by-id` |
| `getLocationsByCountryIdsWithData` | `/locations/by-country-ids-with-data` |
| `getClimateMeasuresByCountry` | `/countries/{country_id}/climate-measures` |
| `getClimateMeasuresConfigurationByCountry` | `/countries/{country_id}/climate-measures/configuration` |
| `getHistoricalDailyMinMaxByLocation` | `/historical-daily/minmax-by-location` |
| `getHistoricalDailyByDateRangeAllMeasures` | `/historical-daily/by-date-range-all-measures` |
| `getHistoricalMonthlyByDateRangeAllMeasures` | `/historical-monthly/by-date-range-all-measures` |
| `getHistoricalMonthlyMinMaxByLocation` | `/historical-monthly/minmax-by-location` |
| `getClimatologyMinMaxByLocation` | `/climatology/minmax-by-location` |
| `getClimatologyByMonthRangeLocationIdsAllMeasures` | `/climatology/by-month-range-location-ids-all-measures` |
| `getIndicatorByLocationId` | `/indicator/by-location-id` |
| `getIndicatorByLocationDatePeriod` | `/indicator/by-location-date-period` |
| `getIndicatorMinMaxByLocation` | `/indicator/minmax-by-location` |
| `getAllIndicatorCategories` | `/indicator-mng/all-categories` |
| `getIndicatorsByCategoryId` | `/indicator-mng/by-category-id` |
| `getIndicatorsByCountry` | `/indicator-mng/by-country` |
| `getIndicatorCategoriesByCategory` | `/indicator-category-mng/by-category` |
| `getIndicatorCategoriesByCountry` | `/indicator-category-mng/by-country` |
| `getIndicatorFeaturesByIndicatorAndCountry` | `/indicator-features/by-indicator-and-country` |
| `postGeoserverPointData` | `/geoserver/point-data` |
| `postGeoserverPolygonData` | `/geoserver/polygon-data` |
| `postGeoserverRasterExport` | `/geoserver/raster-export` |
| `getGeoserverAdminLayers` | `/geoserver/admin-areas/layers` |
| `getGeoserverAdminAreaPolygon` | `/geoserver/admin-areas/polygon` |
| `getGeoserverLayerStyles` | `/geoserver/styles-layers` |
| `getAvailablePeriods` | `/periods/available` |

The generic `client.get(path, query)` and `client.post(path, body)` methods are also public, for endpoints that do not have a dedicated method yet.

---

## Parameter and response conventions

- Parameters named `locationIds` or `countryIds` accept a number, an array such as `[1, 2, 3]` or a comma-separated string.
- Date parameters accept `YYYY-MM-DD` strings or `Date` objects (formatted with their local date).
- Response objects keep the field names of the API (`short_name`, `conf_climate`, ...), so they match the API documentation. Dates in responses are strings.
- Endpoints that return files (`postGeoserverPolygonData`, `postGeoserverRasterExport`) return a `Blob`.

---

## 🧪 Examples

### Get countries with their climate and indicator configuration

```ts
const countries = await client.getCountries();

for (const country of countries) {
  // Climate measures configured for the country
  for (const measure of country.conf_climate ?? []) {
    console.log(measure.short_name, measure.unit, measure.location_climate_conf);
    // Store/workspace to request the rasters of each temporality
    for (const conf of measure.spatial_climate_conf ?? []) {
      console.log(conf.temporality, conf.workspace, conf.store);
    }
  }

  // Indicators configured for the country
  for (const indicator of country.conf_indicator ?? []) {
    console.log(indicator.short_name, indicator.type, indicator.temporality, indicator.category_name);
  }
}
```

### Get daily historical climate data

```ts
const records = await client.getHistoricalDailyByDateRangeAllMeasures([101, 102], "2025-05-01", "2025-05-26");
```

### Get point values from GeoServer rasters

```ts
const response = await client.postGeoserverPointData({
  coordinates: [[-86.25, 12.13], [-85.5, 13.1]], // [lon, lat]
  start_date: "2024-01-01",
  end_date: "2024-01-03",
  workspace: "climate_historical_daily",
  store: "climate_historical_daily_ni_prec",
  temporality: "daily",
});

for (const item of response.data) {
  console.log(item.date, item.coordinate, item.value);
}
```

For the `"climatology"` temporality there is one raster per month and no year, so `start_date` and `end_date` are months in `MM` format (`"01"` to `"12"`) and each result is identified by its month:

```ts
const climatology = await client.postGeoserverPointData({
  coordinates: [[-86.25, 12.13]],
  start_date: "01",
  end_date: "12",
  workspace: "climate_historical_climatology",
  store: "climate_historical_climatology_ni_prec",
  temporality: "climatology",
});
```

If GeoServer has no raster for the workspace, store and range requested, the API answers `404` (`AClimateApiError`). An empty `data` means the rasters exist but the coordinates are outside them or over pixels without data.

### Get the polygon of an administrative area

```ts
const layers = await client.getGeoserverAdminLayers();
// e.g. { layer: "colombia_adm1", prefix: "colombia", level: 1 }

const area = await client.getGeoserverAdminAreaPolygon("colombia_adm1", "Valle del Cauca");
for (const feature of area.features) {
  console.log(feature.properties);
}
```

The description is searched in every text attribute of the layer (partial match, case-insensitive) and all the polygons that match are returned as a GeoJSON `FeatureCollection` in EPSG:4326.

### Get rasters clipped by a polygon

`postGeoserverPolygonData` returns a `Blob` with a ZIP file that has one GeoTIFF per date (`{date}.tif`, or `{MM}.tif` for climatology). The polygon is a GeoJSON object in EPSG:4326 (`Polygon`, `MultiPolygon`, `Feature` or `FeatureCollection`), so the result of `getGeoserverAdminAreaPolygon` can be used directly:

```ts
const zip = await client.postGeoserverPolygonData({
  polygon: area,
  start_date: "2024-01-01",
  end_date: "2024-01-03",
  workspace: "climate_historical_daily",
  store: "climate_historical_daily_co_prec",
});

// Browser: offer the file as a download
const url = URL.createObjectURL(zip);
const link = document.createElement("a");
link.href = url;
link.download = "polygon_rasters.zip";
link.click();
URL.revokeObjectURL(url);
```

The SDK does not unzip the file or read the rasters. Use libraries such as `jszip` and `geotiff` in the application if you need the pixel values.

### Get the styles of a layer

```ts
const result = await client.getGeoserverLayerStyles(
  "climate_historical_monthly",
  "climate_historical_monthly_ni_prec",
);

for (const style of result.styles) {
  console.log(style.name, style.title, style.is_default, style.color_map_type);
  for (const entry of style.color_map) {
    console.log(entry.color, entry.quantity, entry.label, entry.opacity);
  }
}
```

- The default style of the layer is always the first one (`is_default: true`).
- `name` is the value to send as `STYLES` in WMS requests.
- `color_map_type` says how to apply the breaks: `"ramp"` (gradient), `"intervals"` (one flat color per range) or `"values"` (exact values). Styles without a color map have an empty `color_map`.

### Build multilingual LLM-readable context

The `ContextBuilder` turns API responses into narrative text in English or Spanish. English is the default.

```ts
import { ContextBuilder } from "aclimatesdkjs";

const builder = new ContextBuilder("en");
console.log(builder.dailyClimateSummary(records));

// Spanish output
const builderEs = new ContextBuilder("es");
console.log(builderEs.dailyClimateSummary(records));

// Or switch the language in place
builder.setLanguage("es");
```

| Builder method | Input |
|---|---|
| `countriesSummary` | `getCountries` |
| `locationsSummary` | `getLocationsByName`, `getLocationsBySearch`, ... |
| `currentConditionsSummary` | `getLocationsByCountryIdsWithData` |
| `dailyClimateSummary` | `getHistoricalDailyByDateRangeAllMeasures` |
| `monthlyClimateSummary` | `getHistoricalMonthlyByDateRangeAllMeasures` |
| `climatologyNarrative` | `getClimatologyByMonthRangeLocationIdsAllMeasures` |
| `minmaxDailySummary` | `getHistoricalDailyMinMaxByLocation` |
| `minmaxClimatologySummary` | `getClimatologyMinMaxByLocation` |
| `indicatorNarrative` | `getIndicatorByLocationId`, `getIndicatorByLocationDatePeriod` |
| `indicatorExtremesNarrative` | `getIndicatorMinMaxByLocation` |
| `recommendationsNarrative` | `getIndicatorFeaturesByIndicatorAndCountry` |
| `indicatorsCatalogSummary` | `getIndicatorsByCountry` |

The texts are the same as the ones produced by the Python SDK; a test compares both outputs.

---

## 🧱 Project Structure

```text
aclimatesdkjs/
├── package.json
├── package-lock.json
├── tsconfig.json
├── tsup.config.ts
├── vitest.config.ts
├── eslint.config.js
├── .env.example
├── README.md
├── src/
│   ├── index.ts
│   ├── client.ts
│   ├── context-builder.ts
│   ├── errors.ts
│   ├── models.ts
│   └── utils.ts
├── tests/
│   ├── helpers.ts
│   ├── client.test.ts
│   ├── context-builder.test.ts
│   ├── utils.test.ts
│   └── fixtures/
│       └── context-builder-parity.json
└── examples/
    └── basic-usage.mjs
```

---

## 🧰 Development

```bash
git clone https://github.com/CIAT-DAPA/aclimatesdkjs.git
cd aclimatesdkjs
npm install
```

Run tests (they use a mocked `fetch`, so they never reach the network):

```bash
npm test
```

Check types and code style:

```bash
npm run typecheck
npm run lint
```

Build the package (ESM, CommonJS and type declarations in `dist/`):

```bash
npm run build
```

Run the example against the real API. Copy `.env.example` to `.env`, set `ACLIMATE_TOKEN` and run:

```bash
npm run example
```

The environment variables are only used by the example; the SDK itself reads none.

---

## 📄 License

MIT License.
