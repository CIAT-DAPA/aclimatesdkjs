import { describe, expect, it, vi } from "vitest";

import { AClimateApiError, AClimateAuthError, AClimateClient, DEFAULT_BASE_URL } from "../src";
import { createClient, createFakeFetch, jsonResponse, queryOf } from "./helpers";

const POLYGON = {
  type: "Polygon",
  coordinates: [[[-86.6, 12.9], [-86.1, 12.9], [-86.1, 13.4], [-86.6, 13.4], [-86.6, 12.9]]],
};

describe("AClimateClient configuration", () => {
  it("uses the default base URL and removes trailing slashes", () => {
    const { fetch: fakeFetch } = createFakeFetch([]);

    expect(new AClimateClient({ token: "t", fetch: fakeFetch }).baseUrl).toBe(DEFAULT_BASE_URL);
    expect(new AClimateClient({ baseUrl: "https://example.test///", token: "t", fetch: fakeFetch }).baseUrl).toBe(
      "https://example.test",
    );
  });

  it("sends the fixed token as a Bearer header", async () => {
    const { client, calls } = createClient([jsonResponse([])]);

    await client.getCountries();

    expect(calls[0]?.headers.Authorization).toBe("Bearer test-token");
    expect(calls[0]?.method).toBe("GET");
  });

  it("asks the token provider before every request (sync or async)", async () => {
    const getToken = vi.fn().mockReturnValueOnce("first").mockResolvedValueOnce("second");
    const { client, calls } = createClient([jsonResponse([]), jsonResponse([])], { token: undefined, getToken });

    await client.getCountries();
    await client.getCountries();

    expect(calls.map((call) => call.headers.Authorization)).toEqual(["Bearer first", "Bearer second"]);
  });

  it("uses the token set with setToken", async () => {
    const { client, calls } = createClient([jsonResponse([])]);

    client.setToken("renewed-token");
    await client.getCountries();

    expect(calls[0]?.headers.Authorization).toBe("Bearer renewed-token");
  });

  it("throws AClimateAuthError without calling the API when there is no token", async () => {
    const { client, calls } = createClient([], { token: undefined });

    await expect(client.getCountries()).rejects.toBeInstanceOf(AClimateAuthError);
    expect(calls).toHaveLength(0);
  });

  it("skips null and undefined query parameters", async () => {
    const { client, calls } = createClient([jsonResponse([])]);

    await client.getHistoricalDailyByDateRangeAllMeasures([10, 20], "2024-01-01", null);

    expect(queryOf(calls[0]!)).toEqual({ location_ids: "10,20", start_date: "2024-01-01" });
  });
});

describe("AClimateClient error handling", () => {
  it("throws AClimateApiError with the detail returned by the API", async () => {
    const { client } = createClient([jsonResponse({ detail: "Layer 'x' not found in workspace 'y'" }, 404)]);

    const error = await client.getGeoserverLayerStyles("y", "x").catch((e: unknown) => e);

    expect(error).toBeInstanceOf(AClimateApiError);
    expect((error as AClimateApiError).status).toBe(404);
    expect((error as AClimateApiError).detail).toBe("Layer 'x' not found in workspace 'y'");
    expect((error as AClimateApiError).message).toBe("API error 404: Layer 'x' not found in workspace 'y'");
  });

  it("keeps validation errors (list detail) as JSON text", async () => {
    const detail = [{ loc: ["query", "layer"], msg: "Field required" }];
    const { client } = createClient([jsonResponse({ detail }, 422)]);

    const error = (await client.getCountries().catch((e: unknown) => e)) as AClimateApiError;

    expect(error.status).toBe(422);
    expect(JSON.parse(error.detail)).toEqual(detail);
  });

  it("uses the body text when the error is not JSON", async () => {
    const { client } = createClient([new Response("Bad Gateway", { status: 502 })]);

    const error = (await client.getCountries().catch((e: unknown) => e)) as AClimateApiError;

    expect(error.status).toBe(502);
    expect(error.detail).toBe("Bad Gateway");
  });

  it("retries once after a 401 when the token provider returns a new token", async () => {
    const getToken = vi.fn().mockReturnValueOnce("expired").mockReturnValueOnce("renewed");
    const { client, calls } = createClient(
      [jsonResponse({ detail: "Token expirado" }, 401), jsonResponse([{ id: 1, name: "COLOMBIA", iso2: "CO" }])],
      { token: undefined, getToken },
    );

    const countries = await client.getCountries();

    expect(countries).toHaveLength(1);
    expect(calls.map((call) => call.headers.Authorization)).toEqual(["Bearer expired", "Bearer renewed"]);
  });

  it("does not retry a 401 when the token did not change", async () => {
    const { client, calls } = createClient([jsonResponse({ detail: "Token expirado" }, 401)], {
      token: undefined,
      getToken: () => "same-token",
    });

    const error = (await client.getCountries().catch((e: unknown) => e)) as AClimateApiError;

    expect(error.status).toBe(401);
    expect(calls).toHaveLength(1);
  });

  it("does not retry a 401 with a fixed token", async () => {
    const { client, calls } = createClient([jsonResponse({ detail: "Token expirado" }, 401)]);

    await expect(client.getCountries()).rejects.toBeInstanceOf(AClimateApiError);
    expect(calls).toHaveLength(1);
  });

  it("retries network failures and returns the first successful response", async () => {
    const { client, calls } = createClient([new TypeError("fetch failed"), new TypeError("fetch failed"), jsonResponse([])]);

    await expect(client.getCountries()).resolves.toEqual([]);
    expect(calls).toHaveLength(3);
  });

  it("throws the network error after exhausting the retries", async () => {
    const { client, calls } = createClient([new TypeError("fetch failed"), new TypeError("fetch failed")], {
      retries: 1,
    });

    await expect(client.getCountries()).rejects.toThrow("fetch failed");
    expect(calls).toHaveLength(2);
  });

  it("does not retry API errors", async () => {
    const { client, calls } = createClient([jsonResponse({ detail: "boom" }, 500)]);

    await expect(client.getCountries()).rejects.toBeInstanceOf(AClimateApiError);
    expect(calls).toHaveLength(1);
  });
});

describe("AClimateClient GET endpoints", () => {
  // [method name, call, expected path, expected query]
  const cases: [string, (client: AClimateClient) => Promise<unknown>, string, Record<string, string>][] = [
    ["validateToken", (c) => c.validateToken(), "/auth/token/validate", {}],
    ["getCountries", (c) => c.getCountries(), "/countries", {}],
    ["getCountriesByName", (c) => c.getCountriesByName("Colombia"), "/countries/by-name", { name: "Colombia" }],
    ["getAdmin1ByCountryIds", (c) => c.getAdmin1ByCountryIds([1, 2]), "/admin1/by-country-ids", { country_ids: "1,2" }],
    ["getAdmin1ByName", (c) => c.getAdmin1ByName("Putumayo"), "/admin1/by-name", { name: "Putumayo" }],
    ["getAdmin2ByCountryIds", (c) => c.getAdmin2ByCountryIds(3), "/admin2/by-country-ids", { country_ids: "3" }],
    ["getAdmin2ByName", (c) => c.getAdmin2ByName("Mocoa"), "/admin2/by-name", { name: "Mocoa" }],
    [
      "getLocationsByMachineName",
      (c) => c.getLocationsByMachineName("colombia-cali"),
      "/locations/by-machine-name",
      { machine_name: "colombia-cali" },
    ],
    ["getLocationsByName", (c) => c.getLocationsByName("Campucana"), "/locations/by-name", { name: "Campucana" }],
    ["getLocationsBySearch", (c) => c.getLocationsBySearch("putumayo"), "/locations/search", { q: "putumayo" }],
    ["getLocationsById", (c) => c.getLocationsById(10), "/locations/by-id", { id: "10" }],
    [
      "getLocationsByCountryIdsWithData",
      (c) => c.getLocationsByCountryIdsWithData("1,2"),
      "/locations/by-country-ids-with-data",
      { country_ids: "1,2", days: "0" },
    ],
    ["getClimateMeasuresByCountry", (c) => c.getClimateMeasuresByCountry(4), "/countries/4/climate-measures", {}],
    [
      "getClimateMeasuresConfigurationByCountry",
      (c) => c.getClimateMeasuresConfigurationByCountry(4),
      "/countries/4/climate-measures/configuration",
      {},
    ],
    [
      "getHistoricalDailyMinMaxByLocation",
      (c) => c.getHistoricalDailyMinMaxByLocation(10),
      "/historical-daily/minmax-by-location",
      { location_id: "10" },
    ],
    [
      "getHistoricalDailyByDateRangeAllMeasures",
      (c) => c.getHistoricalDailyByDateRangeAllMeasures([10, 20], "2024-01-01", new Date(2024, 0, 31)),
      "/historical-daily/by-date-range-all-measures",
      { location_ids: "10,20", start_date: "2024-01-01", end_date: "2024-01-31" },
    ],
    [
      "getHistoricalMonthlyByDateRangeAllMeasures",
      (c) => c.getHistoricalMonthlyByDateRangeAllMeasures(10, "2024-01-01", "2024-12-31"),
      "/historical-monthly/by-date-range-all-measures",
      { location_ids: "10", start_date: "2024-01-01", end_date: "2024-12-31" },
    ],
    [
      "getHistoricalMonthlyMinMaxByLocation",
      (c) => c.getHistoricalMonthlyMinMaxByLocation(10),
      "/historical-monthly/minmax-by-location",
      { location_id: "10" },
    ],
    [
      "getClimatologyMinMaxByLocation",
      (c) => c.getClimatologyMinMaxByLocation(10),
      "/climatology/minmax-by-location",
      { location_id: "10" },
    ],
    [
      "getClimatologyByMonthRangeLocationIdsAllMeasures",
      (c) => c.getClimatologyByMonthRangeLocationIdsAllMeasures([10, 20], 1, 12),
      "/climatology/by-month-range-location-ids-all-measures",
      { location_ids: "10,20", start_month: "1", end_month: "12" },
    ],
    ["getIndicatorByLocationId", (c) => c.getIndicatorByLocationId(10), "/indicator/by-location-id", { location_id: "10" }],
    [
      "getIndicatorByLocationDatePeriod",
      (c) => c.getIndicatorByLocationDatePeriod(10, "2024-01-01", "2024-01-31", "daily"),
      "/indicator/by-location-date-period",
      { location_id: "10", start_date: "2024-01-01", end_date: "2024-01-31", period: "daily" },
    ],
    [
      "getIndicatorMinMaxByLocation",
      (c) => c.getIndicatorMinMaxByLocation(10),
      "/indicator/minmax-by-location",
      { location_id: "10" },
    ],
    ["getAllIndicatorCategories", (c) => c.getAllIndicatorCategories(), "/indicator-mng/all-categories", {}],
    [
      "getIndicatorsByCategoryId",
      (c) => c.getIndicatorsByCategoryId(2),
      "/indicator-mng/by-category-id",
      { category_id: "2" },
    ],
    [
      "getIndicatorsByCountry (defaults)",
      (c) => c.getIndicatorsByCountry(1),
      "/indicator-mng/by-country",
      { country_id: "1", type: "CLIMATE" },
    ],
    [
      "getIndicatorsByCountry (filters)",
      (c) => c.getIndicatorsByCountry(1, { temporality: "ANNUAL", categoryId: 3, type: "AGROCLIMATIC" }),
      "/indicator-mng/by-country",
      { country_id: "1", temporality: "ANNUAL", category_id: "3", type: "AGROCLIMATIC" },
    ],
    [
      "getIndicatorCategoriesByCategory",
      (c) => c.getIndicatorCategoriesByCategory(2),
      "/indicator-category-mng/by-category",
      { category_id: "2" },
    ],
    [
      "getIndicatorCategoriesByCountry",
      (c) => c.getIndicatorCategoriesByCountry(1),
      "/indicator-category-mng/by-country",
      { country_id: "1" },
    ],
    [
      "getIndicatorFeaturesByIndicatorAndCountry",
      (c) => c.getIndicatorFeaturesByIndicatorAndCountry(7, 1, "recommendation"),
      "/indicator-features/by-indicator-and-country",
      { indicator_id: "7", country_id: "1", type: "recommendation" },
    ],
    ["getGeoserverAdminLayers", (c) => c.getGeoserverAdminLayers(), "/geoserver/admin-areas/layers", {}],
    [
      "getGeoserverAdminAreaPolygon",
      (c) => c.getGeoserverAdminAreaPolygon("colombia_adm1", "Valle del Cauca"),
      "/geoserver/admin-areas/polygon",
      { layer: "colombia_adm1", description: "Valle del Cauca" },
    ],
    [
      "getGeoserverLayerStyles",
      (c) => c.getGeoserverLayerStyles("climate_historical_monthly", "climate_historical_monthly_ni_prec"),
      "/geoserver/styles-layers",
      { workspace: "climate_historical_monthly", store: "climate_historical_monthly_ni_prec" },
    ],
    ["getAvailablePeriods", (c) => c.getAvailablePeriods(10), "/periods/available", { location_id: "10" }],
  ];

  it.each(cases)("%s requests the expected path and query", async (_name, call, expectedPath, expectedQuery) => {
    const { client, calls } = createClient([jsonResponse([])]);

    await call(client);

    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url.origin).toBe("https://example.test");
    expect(calls[0]?.url.pathname).toBe(expectedPath);
    expect(queryOf(calls[0]!)).toEqual(expectedQuery);
  });

  it("getLocationsById wraps a single location in a list", async () => {
    const location = { id: 10, name: "CAMPUCANA", country_id: 3 };
    const { client } = createClient([jsonResponse(location)]);

    await expect(client.getLocationsById(10)).resolves.toEqual([location]);
  });

  it("getIndicatorByLocationId returns an empty list when the API returns null", async () => {
    const { client } = createClient([jsonResponse(null)]);

    await expect(client.getIndicatorByLocationId(10)).resolves.toEqual([]);
  });

  it("getCountries returns the climate and indicator configuration of each country", async () => {
    const raw = [
      {
        id: 4,
        name: "NICARAGUA",
        iso2: "NI",
        conf_climate: [
          {
            name: "Precipitation",
            short_name: "prec",
            unit: "mm",
            spatial_forecast: false,
            spatial_climate: true,
            location_forecast: false,
            location_climate: true,
            spatial_climate_conf: [{ temporality: "daily", store: "daily_ni_prec", workspace: "daily" }],
            location_climate_conf: ["daily", "monthly"],
          },
        ],
        conf_indicator: [],
      },
    ];
    const { client } = createClient([jsonResponse(raw)]);

    const countries = await client.getCountries();

    expect(countries[0]?.conf_climate?.[0]?.spatial_climate_conf?.[0]?.store).toBe("daily_ni_prec");
    expect(countries[0]?.conf_indicator).toEqual([]);
  });

  it("getGeoserverLayerStyles returns the styles with their color maps", async () => {
    const raw = {
      workspace: "w",
      store: "s",
      styles: [
        {
          name: "prec_monthly",
          title: "Monthly precipitation",
          is_default: true,
          color_map_type: "ramp",
          color_map: [{ color: "#41b6c4", quantity: 100.5, label: "100", opacity: 1.0 }],
        },
      ],
    };
    const { client } = createClient([jsonResponse(raw)]);

    const result = await client.getGeoserverLayerStyles("w", "s");

    expect(result.styles[0]?.is_default).toBe(true);
    expect(result.styles[0]?.color_map[0]).toEqual({ color: "#41b6c4", quantity: 100.5, label: "100", opacity: 1.0 });
  });
});

describe("AClimateClient GeoServer POST endpoints", () => {
  it("postGeoserverPointData sends the body as JSON and returns the values", async () => {
    const raw = { total_results: 1, data: [{ coordinate: [-74.08, 4.65], date: "2024-01-01", value: 12.5 }] };
    const { client, calls } = createClient([jsonResponse(raw)]);

    const result = await client.postGeoserverPointData({
      coordinates: [[-74.08, 4.65]],
      start_date: "2024-01-01",
      end_date: new Date(2024, 0, 31),
      workspace: "aclimate",
      store: "precipitation",
      temporality: "daily",
    });

    expect(result).toEqual(raw);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url.pathname).toBe("/geoserver/point-data");
    expect(calls[0]?.headers["Content-Type"]).toBe("application/json");
    expect(calls[0]?.headers.Authorization).toBe("Bearer test-token");
    expect(calls[0]?.body).toEqual({
      coordinates: [[-74.08, 4.65]],
      start_date: "2024-01-01",
      end_date: "2024-01-31",
      workspace: "aclimate",
      store: "precipitation",
      temporality: "daily",
    });
  });

  it("postGeoserverPointData sends months as given for climatology and null when end_date is omitted", async () => {
    const { client, calls } = createClient([jsonResponse({ total_results: 0, data: [] })]);

    await client.postGeoserverPointData({
      coordinates: [[-86.25, 12.13]],
      start_date: "01",
      workspace: "climate_historical_climatology",
      store: "climate_historical_climatology_ni_prec",
      temporality: "climatology",
    });

    expect(calls[0]?.body).toMatchObject({ start_date: "01", end_date: null, temporality: "climatology" });
  });

  it("postGeoserverPolygonData returns the ZIP as a Blob", async () => {
    const zipBytes = new Uint8Array([80, 75, 3, 4]);
    const { client, calls } = createClient([
      new Response(zipBytes, { status: 200, headers: { "Content-Type": "application/zip" } }),
    ]);

    const blob = await client.postGeoserverPolygonData({
      polygon: POLYGON,
      start_date: "2024-01-01",
      end_date: "2024-01-03",
      workspace: "climate_historical_daily",
      store: "climate_historical_daily_ni_prec",
    });

    expect(blob).toBeInstanceOf(Blob);
    expect(new Uint8Array(await blob.arrayBuffer())).toEqual(zipBytes);
    expect(calls[0]?.url.pathname).toBe("/geoserver/polygon-data");
    expect(calls[0]?.body).toEqual({
      polygon: POLYGON,
      start_date: "2024-01-01",
      end_date: "2024-01-03",
      workspace: "climate_historical_daily",
      store: "climate_historical_daily_ni_prec",
    });
  });

  it("postGeoserverPolygonData accepts the result of getGeoserverAdminAreaPolygon as polygon", async () => {
    const featureCollection = {
      type: "FeatureCollection",
      features: [{ type: "Feature", id: "colombia_adm1.31", geometry: POLYGON, properties: { ADM1_ES: "Valle" } }],
    };
    const { client, calls } = createClient([jsonResponse(featureCollection), new Response(new Uint8Array([1]))]);

    const area = await client.getGeoserverAdminAreaPolygon("colombia_adm1", "Valle");
    await client.postGeoserverPolygonData({ polygon: { ...area }, start_date: "01", workspace: "w", store: "s", temporality: "climatology" });

    expect((calls[1]?.body as { polygon: unknown }).polygon).toEqual(featureCollection);
  });

  it("postGeoserverPolygonData throws AClimateApiError for an invalid polygon", async () => {
    const { client } = createClient([jsonResponse({ detail: "Invalid polygon: polygon geometry is empty or not valid" }, 400)]);

    const error = (await client
      .postGeoserverPolygonData({ polygon: { type: "Point" }, start_date: "2024-01-01", workspace: "w", store: "s" })
      .catch((e: unknown) => e)) as AClimateApiError;

    expect(error.status).toBe(400);
    expect(error.detail).toContain("Invalid polygon");
  });

  it("postGeoserverRasterExport sends the request and returns the file as a Blob", async () => {
    const { client, calls } = createClient([new Response(new Uint8Array([73, 73, 42, 0]))]);

    const blob = await client.postGeoserverRasterExport({
      workspace: "aclimate",
      store: "precipitation",
      start_date: "2024-01-01",
      end_date: "2024-01-03",
      clip: { enabled: false, geoserver: null },
      output_format: "zip",
    });

    expect(blob.size).toBe(4);
    expect(calls[0]?.url.pathname).toBe("/geoserver/raster-export");
    expect(calls[0]?.body).toEqual({
      workspace: "aclimate",
      store: "precipitation",
      start_date: "2024-01-01",
      end_date: "2024-01-03",
      clip: { enabled: false, geoserver: null },
      output_format: "zip",
    });
  });
});
