/**
 * Data models of the AClimate v3 API.
 *
 * Field names are kept exactly as the API returns them (snake_case), so they
 * match the API documentation. Dates are ISO strings as sent in the JSON
 * responses (`YYYY-MM-DD` for dates, ISO 8601 for date-times).
 */

// ─── Admin levels ────────────────────────────────────────────────────────────

/** Entry of the per-temporality store/workspace configuration for spatial climate. */
export interface SpatialClimateConf {
  /** "daily" | "monthly" | "climatology" | "annual" | ... */
  temporality: string;
  store?: string | null;
  workspace?: string | null;
}

/**
 * Climate measure configured for a country (item of `Country.conf_climate`).
 * It merges the country configuration with the measure catalog data and has no IDs.
 */
export interface CountryClimateConf {
  // Measure catalog data
  name: string;
  short_name: string;
  unit: string;
  description?: string | null;
  // Country specific configuration
  country_description?: string | null;
  spatial_forecast: boolean;
  spatial_climate: boolean;
  location_forecast: boolean;
  location_climate: boolean;
  spatial_climate_conf?: SpatialClimateConf[] | null;
  location_climate_conf?: string[] | null;
}

/**
 * Indicator configured for a country (item of `Country.conf_indicator`).
 * It merges the country configuration with the indicator and its category and has no IDs.
 */
export interface CountryIndicatorConf {
  // Indicator catalog data
  /** "climate" | "agroclimatic" | "hydrological" | "scenario" */
  type: string;
  name: string;
  short_name: string;
  unit: string;
  /** "daily" | "monthly" | "annual" | ... */
  temporality: string;
  description?: string | null;
  // Indicator category data
  category_name?: string | null;
  category_description?: string | null;
  // Country specific configuration
  country_description?: string | null;
  spatial_forecast: boolean;
  spatial_climate: boolean;
  location_forecast: boolean;
  location_climate: boolean;
  criteria?: Record<string, unknown> | null;
  store?: string | null;
  workspace?: string | null;
}

/**
 * Country with the climate measures and indicators configured for it.
 * `conf_climate` and `conf_indicator` are filled by `/countries` and are empty
 * (or missing) in endpoints that do not return them.
 */
export interface Country {
  id: number;
  name: string;
  iso2: string;
  conf_climate?: CountryClimateConf[];
  conf_indicator?: CountryIndicatorConf[];
}

/** First administrative level (e.g. department or state). */
export interface Admin1 {
  id: number;
  name: string;
  ext_id: string;
  country_id: number;
  country_name: string;
  country_iso2: string;
}

/**
 * Second administrative level (e.g. municipality). Parent fields are optional
 * because the API returns null when the hierarchy is not registered.
 */
export interface Admin2 {
  id: number;
  name: string;
  ext_id?: string | null;
  admin1_id?: number | null;
  admin1_name?: string | null;
  admin1_ext_id?: string | null;
  country_id?: number | null;
  country_name?: string | null;
  country_iso2?: string | null;
}

// ─── Locations ───────────────────────────────────────────────────────────────

/** Location (e.g. weather station) with its administrative hierarchy. */
export interface Location {
  id: number;
  name: string;
  ext_id?: string | null;
  machine_name?: string | null;
  enable?: boolean | null;
  altitude?: number | null;
  latitude?: number | null;
  longitude?: number | null;
  visible?: boolean | null;
  admin2_id?: number | null;
  admin2_name?: string | null;
  admin2_ext_id?: string | null;
  admin1_id?: number | null;
  admin1_name?: string | null;
  admin1_ext_id?: string | null;
  country_id?: number | null;
  country_name?: string | null;
  country_iso2?: string | null;
  source?: string | null;
}

/** Latest value of a climate measure in a location. */
export interface MeasureData {
  measure_id: number;
  measure_name: string;
  measure_short_name: string;
  measure_unit?: string | null;
  value?: number | null;
}

/** Latest monitoring data registered in a location. */
export interface LatestData {
  date?: string | null;
  measures: MeasureData[];
}

/** Location with its latest monitoring data. */
export interface LocationWithData {
  id: number;
  name: string;
  ext_id?: string | null;
  machine_name?: string | null;
  enable?: boolean | null;
  altitude?: number | null;
  latitude?: number | null;
  longitude?: number | null;
  visible?: boolean | null;
  source_id?: number | null;
  source_name?: string | null;
  source_type?: string | null;
  admin2_id?: number | null;
  admin2_name?: string | null;
  admin2_ext_id?: string | null;
  admin1_id?: number | null;
  admin1_name?: string | null;
  admin1_ext_id?: string | null;
  country_id: number;
  country_name?: string | null;
  country_iso2?: string | null;
  latest_data?: LatestData | null;
}

// ─── Climate historical ──────────────────────────────────────────────────────

/** Historical value of a measure in a location for a date (daily or monthly data). */
export interface ClimateHistoricalDateRecord {
  id: number;
  location_id: number;
  location_name?: string | null;
  measure_id?: number | null;
  measure_name?: string | null;
  measure_short_name?: string | null;
  measure_unit?: string | null;
  /** Date in `YYYY-MM-DD` format. */
  date: string;
  value: number;
}

/** Climatology value of a measure in a location for a month (1 to 12). */
export interface ClimateHistoricalMonthRecord {
  id: number;
  location_id: number;
  location_name?: string | null;
  measure_id?: number | null;
  measure_name?: string | null;
  measure_short_name?: string | null;
  measure_unit?: string | null;
  month: number;
  value: number;
}

/** Minimum and maximum of a measure or indicator in a location, with their dates. */
export interface MinMaxDateRecord {
  id: number;
  name?: string | null;
  location_id: number;
  location_name?: string | null;
  min_value: number;
  /** ISO 8601 date-time. */
  min_date?: string | null;
  max_value: number;
  /** ISO 8601 date-time. */
  max_date?: string | null;
}

/** Minimum and maximum of a measure in the climatology of a location, with their months. */
export interface MinMaxMonthRecord {
  id: number;
  name?: string | null;
  location_id: number;
  location_name?: string | null;
  min_value: number;
  min_month?: number | null;
  max_value: number;
  max_month?: number | null;
}

// ─── Climate measures ────────────────────────────────────────────────────────

/** Climate measure (variable), e.g. precipitation (prec) or maximum temperature (tmax). */
export interface ClimateMeasure {
  id: number;
  name: string;
  short_name: string;
  unit: string;
  description?: string | null;
  enable?: boolean;
}

/** Configuration of a climate measure for a country. */
export interface CountryClimateMeasure {
  id: number;
  country_id: number;
  measure_id: number;
  spatial_forecast: boolean;
  spatial_climate: boolean;
  location_forecast: boolean;
  location_climate: boolean;
  spatial_climate_conf?: SpatialClimateConf[] | null;
  location_climate_conf?: string[] | null;
  description?: string | null;
}

// ─── Indicators ──────────────────────────────────────────────────────────────

/** Category that groups indicators. */
export interface IndicatorCategory {
  id: number;
  name: string;
  description?: string | null;
  enable: boolean;
}

/** Agroclimatic indicator, e.g. consecutive rainy days or frost days. */
export interface Indicator {
  id: number;
  name: string;
  short_name: string;
  unit: string;
  /** "CLIMATE" | "AGROCLIMATIC" | ... */
  type: string;
  /** "DAILY" | "MONTHLY" | "ANNUAL" | ... */
  temporality: string;
  indicator_category_id: number;
  description?: string | null;
  enable: boolean;
}

/** Recommendation or feature associated with an indicator in a country. */
export interface IndicatorFeature {
  id: number;
  country_indicator_id?: number | null;
  title: string;
  description?: string | null;
  /** "recommendation" | "feature" */
  type: string;
}

/** Indicator with its recommendations and features. */
export interface IndicatorWithFeatures extends Indicator {
  features?: IndicatorFeature[];
}

/** Historical value of an agroclimatic indicator for a location. */
export interface ClimateHistoricalIndicatorRecord {
  id: number;
  indicator_id: number;
  indicator_name?: string | null;
  indicator_short_name?: string | null;
  indicator_unit?: string | null;
  location_id: number;
  location_name?: string | null;
  value: number;
  /** "monthly" | "yearly" | ... */
  period?: string | null;
  /** ISO 8601 date-time. */
  start_date?: string | null;
  /** ISO 8601 date-time. */
  end_date?: string | null;
}

// ─── Periods ─────────────────────────────────────────────────────────────────

/** Period available in the historical data of a location. */
export interface PeriodResponse {
  /** "daily" | "monthly" | "climatology" | "annual" | "multiyear_monthly" | "seasonal" | "decadal" | "other" */
  value: string;
  label: string;
  has_data: boolean;
}

// ─── Geoserver ───────────────────────────────────────────────────────────────

/** Time frequency of the rasters requested to GeoServer. */
export type Temporality = "daily" | "monthly" | "annual" | "climatology";

/** Time frequency accepted by `/geoserver/raster-export` (climatology is not supported there). */
export type RasterExportTemporality = "daily" | "monthly" | "annual";

/**
 * Request body for `/geoserver/point-data`.
 *
 * `start_date` and `end_date` depend on the temporality: dates (`YYYY-MM-DD` or
 * `Date`) for "daily", "monthly" and "annual"; months in `MM` format ("01" to
 * "12") for "climatology". `end_date` defaults to `start_date`.
 */
export interface PointDataRequest {
  /** List of coordinates `[[lon, lat], ...]`. */
  coordinates: number[][];
  start_date: string | Date;
  end_date?: string | Date | null;
  workspace: string;
  store: string;
  temporality?: Temporality;
}

/** Value of a raster for a coordinate and a date, returned by `/geoserver/point-data`. */
export interface PointDataResult {
  /** `[lon, lat]` */
  coordinate: number[];
  /** `YYYY-MM-DD`, or the month in `MM` format for climatology. */
  date: string;
  value: number;
}

/** Response of `/geoserver/point-data`. */
export interface PointDataResponse {
  total_results: number;
  data: PointDataResult[];
}

/** GeoJSON object accepted as polygon: a Polygon/MultiPolygon geometry, a Feature or a FeatureCollection. */
export type GeoJsonObject = Record<string, unknown>;

/**
 * Request body for `/geoserver/polygon-data`.
 *
 * `polygon` is a GeoJSON object in EPSG:4326. `start_date` and `end_date` follow
 * the same rules as in `PointDataRequest`.
 */
export interface PolygonDataRequest {
  polygon: GeoJsonObject;
  start_date: string | Date;
  end_date?: string | Date | null;
  workspace: string;
  store: string;
  temporality?: Temporality;
}

/** GeoServer vector layer used to clip rasters. */
export interface ClipGeoserverSource {
  workspace: string;
  layer: string;
  cql_filter?: string | null;
}

/** Clip configuration of a raster export. */
export interface ClipConfig {
  enabled: boolean;
  geoserver?: ClipGeoserverSource | null;
}

/** Request body for `/geoserver/raster-export`. */
export interface RasterExportRequest {
  workspace: string;
  store: string;
  start_date: string | Date;
  end_date?: string | Date | null;
  temporality?: RasterExportTemporality;
  clip?: ClipConfig;
  output_format?: "single_tiff" | "zip";
}

/**
 * Layer with administrative areas returned by `/geoserver/admin-areas/layers`.
 * `prefix` (country name, ISO2 or region) and `level` (0 = country, 1 = admin 1,
 * 2 = admin 2, ...) are null when the layer name does not follow `{prefix}_adm{level}`.
 */
export interface AdminAreaLayer {
  layer: string;
  prefix?: string | null;
  level?: number | null;
}

/** GeoJSON feature of an administrative area. */
export interface AdminAreaFeature {
  type: "Feature";
  id?: string | null;
  geometry: { type: string; coordinates: unknown };
  /** Original attributes of the layer (their names depend on the layer). */
  properties: Record<string, unknown>;
}

/** GeoJSON FeatureCollection (EPSG:4326) returned by `/geoserver/admin-areas/polygon`. */
export interface AdminAreaFeatureCollection {
  type: "FeatureCollection";
  features: AdminAreaFeature[];
}

/** Break of the color map of a style. */
export interface ColorMapEntry {
  /** Hexadecimal color, e.g. "#41b6c4". */
  color: string;
  /** Raster value where the color applies; null when the style uses an expression. */
  quantity?: number | null;
  label?: string | null;
  /** Opacity from 0 (transparent) to 1 (opaque). */
  opacity?: number | null;
}

/** Style associated with a GeoServer layer. */
export interface LayerStyle {
  /** Style name: the value to send as STYLES in WMS requests. */
  name: string;
  title?: string | null;
  is_default: boolean;
  /** "ramp" | "intervals" | "values"; null when the style has no color map. */
  color_map_type?: string | null;
  color_map: ColorMapEntry[];
}

/** Response of `/geoserver/styles-layers`: the styles of a layer, the default one first. */
export interface LayerStylesResponse {
  workspace: string;
  store: string;
  styles: LayerStyle[];
}
