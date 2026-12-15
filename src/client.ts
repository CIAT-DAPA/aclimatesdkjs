import { AClimateApiError, AClimateAuthError } from "./errors";
import type {
  Admin1,
  Admin2,
  AdminAreaFeatureCollection,
  AdminAreaLayer,
  ClimateHistoricalDateRecord,
  ClimateHistoricalIndicatorRecord,
  ClimateHistoricalMonthRecord,
  ClimateMeasure,
  Country,
  CountryClimateMeasure,
  Indicator,
  IndicatorCategory,
  IndicatorFeature,
  IndicatorWithFeatures,
  LayerStylesResponse,
  Location,
  LocationWithData,
  MinMaxDateRecord,
  MinMaxMonthRecord,
  PeriodResponse,
  PointDataRequest,
  PointDataResponse,
  PolygonDataRequest,
  RasterExportRequest,
} from "./models";
import { csv, dateStr, ensureList } from "./utils";

/** Default base URL of the AClimate v3 API. */
export const DEFAULT_BASE_URL = "https://api.aclimate.org";

/** Maximum number of characters of an error body kept in `AClimateApiError.detail`. */
const MAX_ERROR_DETAIL_LENGTH = 500;

/** Function that returns the access token to use in a request. */
export type TokenProvider = () => string | null | undefined | Promise<string | null | undefined>;

/** Value accepted as a query parameter. Null and undefined values are not sent. */
type QueryValue = string | number | boolean | null | undefined;

/** One or several numeric IDs: a number, a list or an already comma-separated string. */
export type IdList = string | number | Iterable<number>;

/** Options to create an `AClimateClient`. */
export interface AClimateClientOptions {
  /** Base URL of the API. Defaults to `https://api.aclimate.org`. */
  baseUrl?: string;
  /** Fixed access token. Use `getToken` instead when the token is renewed over time. */
  token?: string;
  /**
   * Function called before every request to get the current access token (it can
   * be async). Use it when the application renews the token, e.g. with keycloak-js.
   */
  getToken?: TokenProvider;
  /** Request timeout in milliseconds. Defaults to 30000. Use 0 to disable it. */
  timeoutMs?: number;
  /** Extra attempts after a network failure (not after an API error). Defaults to 2. */
  retries?: number;
  /** Base wait between attempts in milliseconds; it doubles on every attempt. Defaults to 500. */
  retryDelayMs?: number;
  /** `fetch` implementation to use. Defaults to the global `fetch` (browsers and Node 18+). */
  fetch?: typeof fetch;
}

/** Internal description of a request to the API. */
interface RequestOptions {
  method: "GET" | "POST";
  path: string;
  query?: Record<string, QueryValue>;
  body?: unknown;
}

/**
 * Client for the AClimate v3 API.
 *
 * It has no framework dependencies: it only uses `fetch` and returns promises,
 * so the same package works in React, Angular, Vue, Svelte or Node.
 *
 * The client does not log in: the application provides the access token, either
 * fixed (`token`) or through a function (`getToken`).
 *
 * @example
 * const client = new AClimateClient({ getToken: () => keycloak.token });
 * const countries = await client.getCountries();
 */
export class AClimateClient {
  /** Base URL of the API, without trailing slash. */
  readonly baseUrl: string;

  private token: string | undefined;
  private readonly getTokenFn: TokenProvider | undefined;
  private readonly timeoutMs: number;
  private readonly retries: number;
  private readonly retryDelayMs: number;
  private readonly fetchFn: typeof fetch;

  /**
   * @param options Base URL, access token (or token provider) and network settings.
   */
  constructor(options: AClimateClientOptions = {}) {
    this.baseUrl = (options.baseUrl ?? DEFAULT_BASE_URL).replace(/\/+$/, "");
    this.token = options.token;
    this.getTokenFn = options.getToken;
    this.timeoutMs = options.timeoutMs ?? 30000;
    this.retries = options.retries ?? 2;
    this.retryDelayMs = options.retryDelayMs ?? 500;

    const fetchFn = options.fetch ?? (typeof fetch === "function" ? fetch : undefined);
    // Without a fetch implementation the client cannot make requests (Node < 18)
    if (!fetchFn) {
      throw new Error("No fetch implementation available. Pass one in the 'fetch' option.");
    }
    // Calling fetch detached from the global object fails in some browsers, so it is wrapped
    this.fetchFn = (input, init) => fetchFn(input, init);
  }

  /**
   * Replace the fixed access token (e.g. after the application renews it).
   *
   * @param token New access token, or undefined to remove it.
   */
  setToken(token: string | undefined): void {
    this.token = token;
  }

  // ─── Internal helpers ──────────────────────────────────────────────────────

  /**
   * Get the access token for a request.
   *
   * @returns The token given by `getToken`, or the fixed token.
   * @throws AClimateAuthError when no token is available.
   */
  private async resolveToken(): Promise<string> {
    // The token provider has priority because it returns the freshest token
    const token = this.getTokenFn ? await this.getTokenFn() : this.token;
    // Requests are never sent without credentials
    if (!token) {
      throw new AClimateAuthError("No access token available. Provide 'token' or 'getToken' to the client.");
    }
    return token;
  }

  /**
   * Build the full URL of a request.
   *
   * @param path Endpoint path, starting with "/".
   * @param query Query parameters; null and undefined values are skipped.
   * @returns The absolute URL with its query string.
   */
  private buildUrl(path: string, query?: Record<string, QueryValue>): string {
    const params = new URLSearchParams();
    // Add every query parameter that has a value
    for (const [key, value] of Object.entries(query ?? {})) {
      // Parameters without value are omitted, so the API applies its defaults
      if (value === null || value === undefined) {
        continue;
      }
      params.append(key, String(value));
    }
    const queryString = params.toString();
    return `${this.baseUrl}${path}${queryString ? `?${queryString}` : ""}`;
  }

  /**
   * Run a single HTTP request with the given token, applying the timeout.
   *
   * @param options Method, path, query parameters and JSON body.
   * @param token Access token sent in the Authorization header.
   * @returns The raw response.
   */
  private async send(options: RequestOptions, token: string): Promise<Response> {
    const headers: Record<string, string> = { Authorization: `Bearer ${token}` };
    const init: RequestInit = { method: options.method, headers };
    // Only requests with a body declare a JSON content type
    if (options.body !== undefined) {
      headers["Content-Type"] = "application/json";
      init.body = JSON.stringify(options.body);
    }

    const controller = this.timeoutMs > 0 ? new AbortController() : undefined;
    const timer = controller ? setTimeout(() => controller.abort(), this.timeoutMs) : undefined;
    // The abort signal cancels the request when the timeout expires
    if (controller) {
      init.signal = controller.signal;
    }

    try {
      return await this.fetchFn(this.buildUrl(options.path, options.query), init);
    } finally {
      // The timer is always cleared so it does not keep the process alive
      if (timer !== undefined) {
        clearTimeout(timer);
      }
    }
  }

  /**
   * Run a request, retrying network failures with an increasing wait.
   *
   * @param options Method, path, query parameters and JSON body.
   * @param token Access token sent in the Authorization header.
   * @returns The raw response of the first attempt that reaches the API.
   */
  private async sendWithRetry(options: RequestOptions, token: string): Promise<Response> {
    let lastError: unknown;
    // One initial attempt plus the configured number of retries
    for (let attempt = 0; attempt <= this.retries; attempt += 1) {
      try {
        return await this.send(options, token);
      } catch (error) {
        // fetch only throws on network failures and timeouts; API errors are responses
        lastError = error;
        // Wait before the next attempt, doubling the delay each time
        if (attempt < this.retries && this.retryDelayMs > 0) {
          await new Promise((resolve) => setTimeout(resolve, this.retryDelayMs * 2 ** attempt));
        }
      }
    }
    throw lastError;
  }

  /**
   * Read the error detail of a failed response.
   *
   * @param response Response with an error status.
   * @returns The `detail` field of the JSON body when present, or the body text.
   */
  private async readErrorDetail(response: Response): Promise<string> {
    const text = await response.text();
    try {
      const parsed: unknown = JSON.parse(text);
      // FastAPI reports errors as {"detail": ...}
      if (parsed !== null && typeof parsed === "object" && "detail" in parsed) {
        const detail = (parsed as { detail: unknown }).detail;
        // Validation errors (422) have a list as detail, which is kept as JSON text
        return (typeof detail === "string" ? detail : JSON.stringify(detail)).slice(0, MAX_ERROR_DETAIL_LENGTH);
      }
    } catch {
      // The body is not JSON: the raw text is used below
    }
    return text.slice(0, MAX_ERROR_DETAIL_LENGTH);
  }

  /**
   * Run an authenticated request and return the successful response.
   *
   * After a 401, when a token provider is configured, the token is requested
   * again and the request is retried once if the provider returns a different token.
   *
   * @param options Method, path, query parameters and JSON body.
   * @returns The successful response.
   * @throws AClimateApiError when the API answers with an error status.
   * @throws AClimateAuthError when no token is available.
   */
  private async request(options: RequestOptions): Promise<Response> {
    const token = await this.resolveToken();
    let response = await this.sendWithRetry(options, token);

    // An expired token can be renewed by the application through the token provider
    if (response.status === 401 && this.getTokenFn) {
      const freshToken = await this.resolveToken();
      // Retrying only makes sense when the application returned a new token
      if (freshToken !== token) {
        response = await this.sendWithRetry(options, freshToken);
      }
    }

    // Any error status is reported to the caller with the detail given by the API
    if (!response.ok) {
      throw new AClimateApiError(response.status, await this.readErrorDetail(response));
    }
    return response;
  }

  /**
   * Run an authenticated GET request and return its JSON body.
   *
   * @param path Endpoint path, starting with "/".
   * @param query Query parameters; null and undefined values are skipped.
   * @returns The parsed JSON response.
   */
  async get<T = unknown>(path: string, query?: Record<string, QueryValue>): Promise<T> {
    const response = await this.request({ method: "GET", path, query });
    return (await response.json()) as T;
  }

  /**
   * Run an authenticated POST request with a JSON body and return its JSON body.
   *
   * @param path Endpoint path, starting with "/".
   * @param body Value sent as JSON.
   * @returns The parsed JSON response.
   */
  async post<T = unknown>(path: string, body: unknown): Promise<T> {
    const response = await this.request({ method: "POST", path, body });
    return (await response.json()) as T;
  }

  /**
   * Run an authenticated POST request with a JSON body and return its binary body.
   *
   * @param path Endpoint path, starting with "/".
   * @param body Value sent as JSON.
   * @returns The response body as a Blob (e.g. a ZIP or GeoTIFF file).
   */
  private async postBinary(path: string, body: unknown): Promise<Blob> {
    const response = await this.request({ method: "POST", path, body });
    return response.blob();
  }

  // ─── Auth ──────────────────────────────────────────────────────────────────

  /**
   * Validate the current access token against the API.
   *
   * @returns The validation result returned by `/auth/token/validate`.
   */
  async validateToken(): Promise<Record<string, unknown>> {
    return this.get<Record<string, unknown>>("/auth/token/validate");
  }

  // ─── Admin levels ──────────────────────────────────────────────────────────

  /**
   * Get every enabled country with its climate measure and indicator configuration.
   *
   * @returns Countries with `conf_climate` and `conf_indicator` filled.
   */
  async getCountries(): Promise<Country[]> {
    return this.get<Country[]>("/countries");
  }

  /**
   * Search countries by name.
   *
   * @param name Full or partial country name.
   * @returns Matching countries (without configuration lists).
   */
  async getCountriesByName(name: string): Promise<Country[]> {
    return this.get<Country[]>("/countries/by-name", { name });
  }

  /**
   * Get the first-level administrative units of one or more countries.
   *
   * @param countryIds A country ID, a list of IDs or a comma-separated string.
   * @returns Admin1 records of the given countries.
   */
  async getAdmin1ByCountryIds(countryIds: IdList): Promise<Admin1[]> {
    return this.get<Admin1[]>("/admin1/by-country-ids", { country_ids: csv(countryIds) });
  }

  /**
   * Search first-level administrative units by name.
   *
   * @param name Full or partial admin1 name.
   * @returns Matching Admin1 records.
   */
  async getAdmin1ByName(name: string): Promise<Admin1[]> {
    return this.get<Admin1[]>("/admin1/by-name", { name });
  }

  /**
   * Get the second-level administrative units of one or more countries.
   *
   * @param countryIds A country ID, a list of IDs or a comma-separated string.
   * @returns Admin2 records of the given countries.
   */
  async getAdmin2ByCountryIds(countryIds: IdList): Promise<Admin2[]> {
    return this.get<Admin2[]>("/admin2/by-country-ids", { country_ids: csv(countryIds) });
  }

  /**
   * Search second-level administrative units by name.
   *
   * @param name Full or partial admin2 name.
   * @returns Matching Admin2 records.
   */
  async getAdmin2ByName(name: string): Promise<Admin2[]> {
    return this.get<Admin2[]>("/admin2/by-name", { name });
  }

  // ─── Locations ─────────────────────────────────────────────────────────────

  /**
   * Get locations by their machine name.
   *
   * @param machineName Machine name of the location (e.g. "colombia-cali").
   * @returns Matching locations.
   */
  async getLocationsByMachineName(machineName: string): Promise<Location[]> {
    return this.get<Location[]>("/locations/by-machine-name", { machine_name: machineName });
  }

  /**
   * Search locations by name.
   *
   * @param name Full or partial location name.
   * @returns Matching locations.
   */
  async getLocationsByName(name: string): Promise<Location[]> {
    return this.get<Location[]>("/locations/by-name", { name });
  }

  /**
   * Search locations by a text in their name, machine name, external ID or administrative hierarchy.
   *
   * @param q Text to search for.
   * @returns Matching locations.
   */
  async getLocationsBySearch(q: string): Promise<Location[]> {
    return this.get<Location[]>("/locations/search", { q });
  }

  /**
   * Get a location by its ID.
   *
   * @param id Location ID.
   * @returns A list with the location (empty when it does not exist).
   */
  async getLocationsById(id: number): Promise<Location[]> {
    return ensureList(await this.get<Location | Location[] | null>("/locations/by-id", { id }));
  }

  /**
   * Get the locations of one or more countries with their latest monitoring data.
   *
   * @param countryIds A country ID, a list of IDs or a comma-separated string.
   * @param days Number of days back to look for data. Defaults to 0.
   * @returns Locations with their latest data.
   */
  async getLocationsByCountryIdsWithData(countryIds: IdList, days = 0): Promise<LocationWithData[]> {
    return this.get<LocationWithData[]>("/locations/by-country-ids-with-data", {
      country_ids: csv(countryIds),
      days,
    });
  }

  // ─── Climate measures ──────────────────────────────────────────────────────

  /**
   * Get the climate measures (variables) configured for a country.
   *
   * @param countryId Country ID.
   * @returns Enabled climate measures of the country.
   */
  async getClimateMeasuresByCountry(countryId: number): Promise<ClimateMeasure[]> {
    return this.get<ClimateMeasure[]>(`/countries/${countryId}/climate-measures`);
  }

  /**
   * Get the climate measure configuration of a country (flags and spatial/location settings).
   *
   * @param countryId Country ID.
   * @returns Configuration of each enabled climate measure of the country.
   */
  async getClimateMeasuresConfigurationByCountry(countryId: number): Promise<CountryClimateMeasure[]> {
    return this.get<CountryClimateMeasure[]>(`/countries/${countryId}/climate-measures/configuration`);
  }

  // ─── Historical daily / monthly ────────────────────────────────────────────

  /**
   * Get the historical daily minimum and maximum of each measure in a location.
   *
   * @param locationId Location ID.
   * @returns One record per measure with its extremes and their dates.
   */
  async getHistoricalDailyMinMaxByLocation(locationId: number): Promise<MinMaxDateRecord[]> {
    return this.get<MinMaxDateRecord[]>("/historical-daily/minmax-by-location", { location_id: locationId });
  }

  /**
   * Get the daily historical data of all measures for locations in a date range.
   *
   * @param locationIds A location ID, a list of IDs or a comma-separated string.
   * @param startDate Start date (`YYYY-MM-DD` or `Date`). Optional.
   * @param endDate End date (`YYYY-MM-DD` or `Date`). Optional.
   * @returns Daily records of every measure.
   */
  async getHistoricalDailyByDateRangeAllMeasures(
    locationIds: IdList,
    startDate?: string | Date | null,
    endDate?: string | Date | null,
  ): Promise<ClimateHistoricalDateRecord[]> {
    return this.get<ClimateHistoricalDateRecord[]>("/historical-daily/by-date-range-all-measures", {
      location_ids: csv(locationIds),
      start_date: dateStr(startDate),
      end_date: dateStr(endDate),
    });
  }

  /**
   * Get the monthly historical data of all measures for locations in a date range.
   *
   * @param locationIds A location ID, a list of IDs or a comma-separated string.
   * @param startDate Start date (`YYYY-MM-DD` or `Date`). Optional.
   * @param endDate End date (`YYYY-MM-DD` or `Date`). Optional.
   * @returns Monthly records of every measure.
   */
  async getHistoricalMonthlyByDateRangeAllMeasures(
    locationIds: IdList,
    startDate?: string | Date | null,
    endDate?: string | Date | null,
  ): Promise<ClimateHistoricalDateRecord[]> {
    return this.get<ClimateHistoricalDateRecord[]>("/historical-monthly/by-date-range-all-measures", {
      location_ids: csv(locationIds),
      start_date: dateStr(startDate),
      end_date: dateStr(endDate),
    });
  }

  /**
   * Get the historical monthly minimum and maximum of each measure in a location.
   *
   * @param locationId Location ID.
   * @returns One record per measure with its extremes and their dates.
   */
  async getHistoricalMonthlyMinMaxByLocation(locationId: number): Promise<MinMaxDateRecord[]> {
    return this.get<MinMaxDateRecord[]>("/historical-monthly/minmax-by-location", { location_id: locationId });
  }

  // ─── Climatology ───────────────────────────────────────────────────────────

  /**
   * Get the climatology minimum and maximum of each measure in a location.
   *
   * @param locationId Location ID.
   * @returns One record per measure with its extremes and their months.
   */
  async getClimatologyMinMaxByLocation(locationId: number): Promise<MinMaxMonthRecord[]> {
    return this.get<MinMaxMonthRecord[]>("/climatology/minmax-by-location", { location_id: locationId });
  }

  /**
   * Get the climatology of all measures for locations in a range of months.
   *
   * @param locationIds A location ID, a list of IDs or a comma-separated string.
   * @param startMonth First month of the range (1 to 12).
   * @param endMonth Last month of the range (1 to 12).
   * @returns Climatology records of every measure.
   */
  async getClimatologyByMonthRangeLocationIdsAllMeasures(
    locationIds: IdList,
    startMonth: number,
    endMonth: number,
  ): Promise<ClimateHistoricalMonthRecord[]> {
    return this.get<ClimateHistoricalMonthRecord[]>("/climatology/by-month-range-location-ids-all-measures", {
      location_ids: csv(locationIds),
      start_month: startMonth,
      end_month: endMonth,
    });
  }

  // ─── Indicators ────────────────────────────────────────────────────────────

  /**
   * Get the historical values of the indicators of a location.
   *
   * @param locationId Location ID.
   * @returns Historical indicator records.
   */
  async getIndicatorByLocationId(locationId: number): Promise<ClimateHistoricalIndicatorRecord[]> {
    return ensureList(
      await this.get<ClimateHistoricalIndicatorRecord[] | null>("/indicator/by-location-id", {
        location_id: locationId,
      }),
    );
  }

  /**
   * Get the historical values of the indicators of a location for a period and date range.
   *
   * @param locationId Location ID.
   * @param startDate Start date (`YYYY-MM-DD` or `Date`).
   * @param endDate End date (`YYYY-MM-DD` or `Date`).
   * @param period Period of the indicator (e.g. "daily", "monthly", "annual").
   * @returns Historical indicator records.
   */
  async getIndicatorByLocationDatePeriod(
    locationId: number,
    startDate: string | Date,
    endDate: string | Date,
    period: string,
  ): Promise<ClimateHistoricalIndicatorRecord[]> {
    return ensureList(
      await this.get<ClimateHistoricalIndicatorRecord[] | null>("/indicator/by-location-date-period", {
        location_id: locationId,
        start_date: dateStr(startDate),
        end_date: dateStr(endDate),
        period,
      }),
    );
  }

  /**
   * Get the historical minimum and maximum of each indicator in a location.
   *
   * @param locationId Location ID.
   * @returns One record per indicator with its extremes and their dates.
   */
  async getIndicatorMinMaxByLocation(locationId: number): Promise<MinMaxDateRecord[]> {
    return this.get<MinMaxDateRecord[]>("/indicator/minmax-by-location", { location_id: locationId });
  }

  /**
   * Get every indicator category.
   *
   * @returns All indicator categories.
   */
  async getAllIndicatorCategories(): Promise<IndicatorCategory[]> {
    return ensureList(await this.get<IndicatorCategory[] | null>("/indicator-mng/all-categories"));
  }

  /**
   * Get the indicators of a category.
   *
   * @param categoryId Indicator category ID.
   * @returns Indicators that belong to the category.
   */
  async getIndicatorsByCategoryId(categoryId: number): Promise<Indicator[]> {
    return this.get<Indicator[]>("/indicator-mng/by-category-id", { category_id: categoryId });
  }

  /**
   * Get the indicators configured for a country, with their features.
   *
   * @param countryId Country ID.
   * @param filters Optional filters: `temporality`, `categoryId` and `type` (defaults to "CLIMATE").
   * @returns Indicators of the country with their recommendations and features.
   */
  async getIndicatorsByCountry(
    countryId: number,
    filters: { temporality?: string | null; categoryId?: number | null; type?: string } = {},
  ): Promise<IndicatorWithFeatures[]> {
    return this.get<IndicatorWithFeatures[]>("/indicator-mng/by-country", {
      country_id: countryId,
      temporality: filters.temporality,
      category_id: filters.categoryId,
      type: filters.type ?? "CLIMATE",
    });
  }

  /**
   * Get an indicator category by its ID.
   *
   * @param categoryId Indicator category ID.
   * @returns The indicator category.
   */
  async getIndicatorCategoriesByCategory(categoryId: number): Promise<IndicatorCategory> {
    return this.get<IndicatorCategory>("/indicator-category-mng/by-category", { category_id: categoryId });
  }

  /**
   * Get the indicator categories that have indicators in a country.
   *
   * @param countryId Country ID.
   * @returns Indicator categories of the country.
   */
  async getIndicatorCategoriesByCountry(countryId: number): Promise<IndicatorCategory[]> {
    return this.get<IndicatorCategory[]>("/indicator-category-mng/by-country", { country_id: countryId });
  }

  /**
   * Get the recommendations and features of an indicator in a country.
   *
   * @param indicatorId Indicator ID.
   * @param countryId Country ID.
   * @param type Optional filter: "recommendation" or "feature".
   * @returns Features of the indicator in the country.
   */
  async getIndicatorFeaturesByIndicatorAndCountry(
    indicatorId: number,
    countryId: number,
    type?: string | null,
  ): Promise<IndicatorFeature[]> {
    return this.get<IndicatorFeature[]>("/indicator-features/by-indicator-and-country", {
      indicator_id: indicatorId,
      country_id: countryId,
      type,
    });
  }

  // ─── Geoserver ─────────────────────────────────────────────────────────────

  /**
   * Get the values of a raster for a list of coordinates within a range.
   *
   * For the "climatology" temporality `start_date` and `end_date` are months in
   * `MM` format ("01" to "12") and each result is identified by its month.
   *
   * @param request Coordinates, range, workspace, store and temporality.
   * @returns The values found, sorted by date.
   * @throws AClimateApiError 404 when GeoServer has no raster for the range requested.
   */
  async postGeoserverPointData(request: PointDataRequest): Promise<PointDataResponse> {
    return this.post<PointDataResponse>("/geoserver/point-data", {
      ...request,
      start_date: dateStr(request.start_date),
      end_date: dateStr(request.end_date) ?? null,
    });
  }

  /**
   * Get the rasters of a range clipped by a polygon.
   *
   * @param request Polygon (GeoJSON in EPSG:4326), range, workspace, store and temporality.
   * @returns A ZIP file (Blob) with one clipped GeoTIFF per date (`{date}.tif`, or `{MM}.tif` for climatology).
   * @throws AClimateApiError 400 for an invalid polygon, 404 when there is no data.
   */
  async postGeoserverPolygonData(request: PolygonDataRequest): Promise<Blob> {
    return this.postBinary("/geoserver/polygon-data", {
      ...request,
      start_date: dateStr(request.start_date),
      end_date: dateStr(request.end_date) ?? null,
    });
  }

  /**
   * Export full rasters from GeoServer, optionally clipped by a GeoServer layer.
   *
   * @param request Workspace, store, date range, temporality, clip configuration and output format.
   * @returns A GeoTIFF or ZIP file (Blob), depending on `output_format` and the number of dates.
   */
  async postGeoserverRasterExport(request: RasterExportRequest): Promise<Blob> {
    return this.postBinary("/geoserver/raster-export", {
      ...request,
      start_date: dateStr(request.start_date),
      end_date: dateStr(request.end_date) ?? null,
    });
  }

  /**
   * Get the layers with administrative areas available in GeoServer.
   *
   * @returns Layers with their prefix and administrative level.
   */
  async getGeoserverAdminLayers(): Promise<AdminAreaLayer[]> {
    return this.get<AdminAreaLayer[]>("/geoserver/admin-areas/layers");
  }

  /**
   * Get the polygons of an administrative area as GeoJSON.
   *
   * The description is searched (partial match, case-insensitive) in every text
   * attribute of the layer. The result can be used as `polygon` of `postGeoserverPolygonData`.
   *
   * @param layer Layer name, as returned by `getGeoserverAdminLayers` (e.g. "colombia_adm1").
   * @param description Text to search in the attributes of the layer (e.g. "Valle del Cauca").
   * @returns GeoJSON FeatureCollection (EPSG:4326) with every polygon that matches.
   * @throws AClimateApiError 404 when the layer does not exist or nothing matches.
   */
  async getGeoserverAdminAreaPolygon(layer: string, description: string): Promise<AdminAreaFeatureCollection> {
    return this.get<AdminAreaFeatureCollection>("/geoserver/admin-areas/polygon", { layer, description });
  }

  /**
   * Get the styles that a GeoServer layer has, with their color maps.
   *
   * @param workspace GeoServer workspace (e.g. "climate_historical_monthly").
   * @param store GeoServer store/mosaic (e.g. "climate_historical_monthly_ni_prec").
   * @returns The styles of the layer, the default one first.
   * @throws AClimateApiError 404 when the workspace or the layer does not exist.
   */
  async getGeoserverLayerStyles(workspace: string, store: string): Promise<LayerStylesResponse> {
    return this.get<LayerStylesResponse>("/geoserver/styles-layers", { workspace, store });
  }

  // ─── Periods ───────────────────────────────────────────────────────────────

  /**
   * Get the periods that have historical data for a location.
   *
   * @param locationId Location ID.
   * @returns Periods with a flag that says whether they have data.
   */
  async getAvailablePeriods(locationId: number): Promise<PeriodResponse[]> {
    return this.get<PeriodResponse[]>("/periods/available", { location_id: locationId });
  }
}
