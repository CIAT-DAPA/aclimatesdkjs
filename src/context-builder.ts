/**
 * AClimate SDK ContextBuilder.
 *
 * Transforms raw AClimate API responses into LLM-readable narrative context.
 * The builder supports multiple output languages through lightweight templates.
 */

import type {
  ClimateHistoricalDateRecord,
  ClimateHistoricalIndicatorRecord,
  ClimateHistoricalMonthRecord,
  Country,
  IndicatorFeature,
  IndicatorWithFeatures,
  Location,
  LocationWithData,
  MinMaxDateRecord,
  MinMaxMonthRecord,
} from "./models";

/** Language codes supported by the ContextBuilder. */
export type SupportedLanguage = "en" | "es";

/** Month names by language and month number (1 to 12). */
export const MONTH_NAMES: Record<SupportedLanguage, Record<number, string>> = {
  "es": {
    1: "enero",
    2: "febrero",
    3: "marzo",
    4: "abril",
    5: "mayo",
    6: "junio",
    7: "julio",
    8: "agosto",
    9: "septiembre",
    10: "octubre",
    11: "noviembre",
    12: "diciembre"
  },
  "en": {
    1: "January",
    2: "February",
    3: "March",
    4: "April",
    5: "May",
    6: "June",
    7: "July",
    8: "August",
    9: "September",
    10: "October",
    11: "November",
    12: "December"
  }
};

/** Text templates by language. Placeholders use the `{name}` syntax. */
export const TEXT: Record<SupportedLanguage, Record<string, string>> = {
  "es": {
    "no_countries": "No se encontraron paises en AClimate.",
    "countries_title": "Paises disponibles en AClimate:",
    "no_locations": "No se encontraron ubicaciones con ese nombre.",
    "locations_found": "Se encontraron {count} ubicacion(es):",
    "municipality": "Municipio",
    "region": "Region",
    "country": "Pais",
    "coordinates": "Coordenadas",
    "altitude": "Altitud",
    "no_current_data": "No se encontraron datos de monitoreo recientes.",
    "current_conditions": "Condiciones actuales ({count} ubicaciones):",
    "no_recent_data": "Sin datos recientes",
    "unknown_date": "fecha desconocida",
    "latest_measurement": "Ultima medicion",
    "no_data": "sin dato",
    "no_daily": "No se encontraron datos historicos diarios para el periodo.",
    "daily_title": "Datos historicos diarios - {location}:",
    "location_fallback": "ubicacion {id}",
    "period": "Periodo",
    "days": "dias",
    "average": "Promedio",
    "minimum": "Minimo",
    "maximum": "Maximo",
    "on": "el",
    "no_monthly": "No se encontraron datos historicos mensuales.",
    "monthly_title": "Datos historicos mensuales - {location}:",
    "monthly_average": "Promedio mensual",
    "lowest_month": "Mes mas bajo",
    "highest_month": "Mes mas alto",
    "no_climatology": "No se encontraron datos de climatologia para esta ubicacion.",
    "climatology_title": "Climatologia historica (normales climaticas) - {location}:",
    "variable": "variable",
    "peak": "Pico",
    "no_extremes": "No se encontraron extremos historicos.",
    "daily_extremes_title": "Extremos historicos (diarios) - {location}:",
    "no_clim_extremes": "No se encontraron extremos de climatologia.",
    "clim_extremes_title": "Extremos climatologicos - {location}:",
    "in_month": "en",
    "indicator_default": "el indicador",
    "indicator": "indicador",
    "no_indicator_records": "No se encontraron registros historicos para {name}.",
    "indicator_title": "Indicador agro-climatico: {name} [{unit}]",
    "location": "Ubicacion",
    "records": "Registros",
    "stat_summary": "Resumen estadistico:",
    "max_value": "Valor maximo",
    "min_value": "Valor minimo",
    "historical_series": "Serie historica:",
    "period_label": "periodo",
    "no_indicator_extremes": "No se encontraron extremos historicos de indicadores.",
    "indicator_extremes_title": "Extremos historicos de indicadores - {location}:",
    "no_recommendations": "No se encontraron recomendaciones para este indicador en este pais.",
    "recommendations": "Recomendaciones agronomicas:",
    "features": "Caracteristicas del indicador:",
    "no_extra_info": "Sin informacion adicional.",
    "no_indicators": "No se encontraron indicadores para este pais.",
    "indicators_catalog": "Indicadores agro-climaticos disponibles ({count}):"
  },
  "en": {
    "no_countries": "No countries were found in AClimate.",
    "countries_title": "Countries available in AClimate:",
    "no_locations": "No locations were found with that name.",
    "locations_found": "Found {count} location(s):",
    "municipality": "Municipality",
    "region": "Region",
    "country": "Country",
    "coordinates": "Coordinates",
    "altitude": "Altitude",
    "no_current_data": "No recent monitoring data was found.",
    "current_conditions": "Current conditions ({count} locations):",
    "no_recent_data": "No recent data",
    "unknown_date": "unknown date",
    "latest_measurement": "Latest measurement",
    "no_data": "no data",
    "no_daily": "No daily historical data was found for the period.",
    "daily_title": "Daily historical data - {location}:",
    "location_fallback": "location {id}",
    "period": "Period",
    "days": "days",
    "average": "Average",
    "minimum": "Minimum",
    "maximum": "Maximum",
    "on": "on",
    "no_monthly": "No monthly historical data was found.",
    "monthly_title": "Monthly historical data - {location}:",
    "monthly_average": "Monthly average",
    "lowest_month": "Lowest month",
    "highest_month": "Highest month",
    "no_climatology": "No climatology data was found for this location.",
    "climatology_title": "Historical climatology (climate normals) - {location}:",
    "variable": "variable",
    "peak": "Peak",
    "no_extremes": "No historical extremes were found.",
    "daily_extremes_title": "Historical extremes (daily) - {location}:",
    "no_clim_extremes": "No climatology extremes were found.",
    "clim_extremes_title": "Climatological extremes - {location}:",
    "in_month": "in",
    "indicator_default": "the indicator",
    "indicator": "indicator",
    "no_indicator_records": "No historical records were found for {name}.",
    "indicator_title": "Agroclimatic indicator: {name} [{unit}]",
    "location": "Location",
    "records": "Records",
    "stat_summary": "Statistical summary:",
    "max_value": "Maximum value",
    "min_value": "Minimum value",
    "historical_series": "Historical series:",
    "period_label": "period",
    "no_indicator_extremes": "No historical indicator extremes were found.",
    "indicator_extremes_title": "Historical indicator extremes - {location}:",
    "no_recommendations": "No recommendations were found for this indicator in this country.",
    "recommendations": "Agronomic recommendations:",
    "features": "Indicator features:",
    "no_extra_info": "No additional information.",
    "no_indicators": "No indicators were found for this country.",
    "indicators_catalog": "Available agroclimatic indicators ({count}):"
  }
};
/**
 * Group the items of a list by a key, keeping the order in which keys first appear.
 *
 * @param items Items to group.
 * @param getKey Function that returns the group key of an item.
 * @returns A map from each key to its items.
 */
function groupBy<T>(items: T[], getKey: (item: T) => string): Map<string, T[]> {
  const groups = new Map<string, T[]>();
  // Add every item to the list of its key
  for (const item of items) {
    const key = getKey(item);
    const group = groups.get(key);
    // The first item of a key creates its group
    if (group) {
      group.push(item);
    } else {
      groups.set(key, [item]);
    }
  }
  return groups;
}

/**
 * Find the item with the lowest value. The first one wins on ties.
 *
 * @param items Non-empty list of items with a numeric `value`.
 * @returns The item with the minimum value.
 */
function minByValue<T extends { value: number }>(items: T[]): T {
  return items.reduce((lowest, item) => (item.value < lowest.value ? item : lowest));
}

/**
 * Find the item with the highest value. The first one wins on ties.
 *
 * @param items Non-empty list of items with a numeric `value`.
 * @returns The item with the maximum value.
 */
function maxByValue<T extends { value: number }>(items: T[]): T {
  return items.reduce((highest, item) => (item.value > highest.value ? item : highest));
}

/**
 * Compute the average of the values of a list of items.
 *
 * @param items Non-empty list of items with a numeric `value`.
 * @returns The arithmetic mean.
 */
function averageValue(items: { value: number }[]): number {
  return items.reduce((total, item) => total + item.value, 0) / items.length;
}

/**
 * Read the month number of a date in `YYYY-MM-DD` format.
 *
 * @param dateText Date as text.
 * @returns The month (1 to 12), or NaN when the text is not a date.
 */
function monthOfDate(dateText: string): number {
  return Number.parseInt(dateText.slice(5, 7), 10);
}

/**
 * Convert AClimate API responses into LLM-readable text.
 *
 * @example
 * const builder = new ContextBuilder("es");
 * const text = builder.dailyClimateSummary(records);
 */
export class ContextBuilder {
  /** Output language of the builder. */
  language: SupportedLanguage;

  /**
   * @param language Output language code. Supported values are "en" and "es". Defaults to "en".
   */
  constructor(language: string = "en") {
    this.language = ContextBuilder.normalizeLanguage(language);
  }

  /**
   * Validate a language code and reduce it to its base language ("es-CO" -> "es").
   *
   * @param language Language code to normalize.
   * @returns The supported language code.
   * @throws Error when the language is not supported.
   */
  private static normalizeLanguage(language: string): SupportedLanguage {
    const normalized = language.toLowerCase().split("-")[0] ?? "";
    // Only languages with text templates can be used
    if (!(normalized in TEXT)) {
      const supported = Object.keys(TEXT).sort().join(", ");
      throw new Error(`Unsupported language '${language}'. Supported languages: ${supported}`);
    }
    return normalized as SupportedLanguage;
  }

  /**
   * Return a new builder with the requested language.
   *
   * @param language Language code of the new builder.
   */
  withLanguage(language: string): ContextBuilder {
    return new ContextBuilder(language);
  }

  /**
   * Update the builder output language in place.
   *
   * @param language New language code.
   */
  setLanguage(language: string): void {
    this.language = ContextBuilder.normalizeLanguage(language);
  }

  /** Month names of the current language, by month number. */
  get months(): Record<number, string> {
    return MONTH_NAMES[this.language];
  }

  /**
   * Get a text of the current language, replacing its `{placeholders}`.
   *
   * @param key Key of the text template.
   * @param params Values of the placeholders of the template.
   * @returns The translated text.
   */
  t(key: string, params: Record<string, string | number> = {}): string {
    const template = TEXT[this.language][key] ?? key;
    // Replace every {placeholder} that has a value; unknown placeholders are kept
    return template.replace(/\{(\w+)\}/g, (match, name: string) =>
      name in params ? String(params[name]) : match,
    );
  }

  /**
   * Get the name of a month in the current language.
   *
   * @param month Month number (1 to 12), possibly missing.
   * @returns The month name, the number as text when it is not a valid month, or "?" when missing.
   */
  private monthName(month: number | null | undefined): string {
    // Missing or invalid months have no name
    if (month === null || month === undefined || Number.isNaN(month)) {
      return "?";
    }
    return this.months[month] ?? String(month);
  }

  /**
   * Get the display name of a location.
   *
   * @param locationName Name of the location, possibly missing.
   * @param locationId Location ID, used when there is no name.
   */
  private locationName(locationName: string | null | undefined, locationId: number): string {
    return locationName || this.t("location_fallback", { id: locationId });
  }

  // ─── Geo ───────────────────────────────────────────────────────────────────

  /**
   * Summarize the countries available in AClimate.
   *
   * @param countries Countries returned by the API.
   * @returns One line per country with its ID and ISO2 code.
   */
  countriesSummary(countries: Country[]): string {
    // Nothing to list
    if (countries.length === 0) {
      return this.t("no_countries");
    }
    const lines = [this.t("countries_title")];
    // One line per country
    for (const country of countries) {
      lines.push(`  - ${country.name} (id=${country.id}, iso2=${country.iso2})`);
    }
    return lines.join("\n");
  }

  /**
   * Summarize a list of locations with their administrative hierarchy and position.
   *
   * @param locations Locations returned by the API.
   * @returns One block per location with the data it has.
   */
  locationsSummary(locations: Location[]): string {
    // Nothing to list
    if (locations.length === 0) {
      return this.t("no_locations");
    }

    const lines = [this.t("locations_found", { count: locations.length })];
    // One block per location, with only the attributes that are available
    for (const loc of locations) {
      lines.push(`  - [${loc.id}] ${loc.name}`);
      // Municipality (admin 2)
      if (loc.admin2_name) {
        lines.push(`    ${this.t("municipality")}: ${loc.admin2_name}`);
      }
      // Region (admin 1)
      if (loc.admin1_name) {
        lines.push(`    ${this.t("region")}: ${loc.admin1_name}`);
      }
      // Country
      if (loc.country_name) {
        lines.push(`    ${this.t("country")}: ${loc.country_name}`);
      }
      // Coordinates need both latitude and longitude
      if (loc.latitude != null && loc.longitude != null) {
        lines.push(`    ${this.t("coordinates")}: ${loc.latitude.toFixed(4)}, ${loc.longitude.toFixed(4)}`);
      }
      // Altitude in meters above sea level
      if (loc.altitude != null) {
        lines.push(`    ${this.t("altitude")}: ${loc.altitude.toFixed(0)} msnm`);
      }
    }
    return lines.join("\n");
  }

  /**
   * Summarize the latest monitoring data of a list of locations.
   *
   * @param locationsData Locations with their latest data.
   * @returns One block per location with its latest measurement of each measure.
   */
  currentConditionsSummary(locationsData: LocationWithData[]): string {
    // Nothing to list
    if (locationsData.length === 0) {
      return this.t("no_current_data");
    }

    const lines = [this.t("current_conditions", { count: locationsData.length })];
    // One block per location
    for (const item of locationsData) {
      let header = `\n  ${item.name}`;
      // Region (admin 1) after the name
      if (item.admin1_name) {
        header += `, ${item.admin1_name}`;
      }
      // Country and ID of the location
      if (item.country_name) {
        header += ` (${item.country_name}) - id=${item.id}`;
      }
      lines.push(header);

      const latest = item.latest_data;
      // Locations without recent data only show a notice
      if (!latest) {
        lines.push(`    ${this.t("no_recent_data")}`);
        continue;
      }

      lines.push(`    ${this.t("latest_measurement")}: ${latest.date || this.t("unknown_date")}`);

      // One line per measure of the latest data
      for (const measure of latest.measures ?? []) {
        const unit = measure.measure_unit || "";
        const name = measure.measure_name || measure.measure_short_name || "?";
        // Measures without value are reported as "no data"
        if (measure.value != null) {
          lines.push(`    - ${name}: ${measure.value.toFixed(1)} ${unit}`);
        } else {
          lines.push(`    - ${name}: ${this.t("no_data")}`);
        }
      }
    }

    return lines.join("\n");
  }

  // ─── Historical climate ────────────────────────────────────────────────────

  /**
   * Summarize daily historical data: period, average, minimum and maximum of each measure.
   *
   * @param records Daily records of one location.
   * @returns One block per measure.
   */
  dailyClimateSummary(records: ClimateHistoricalDateRecord[]): string {
    const first = records[0];
    // Nothing to summarize
    if (!first) {
      return this.t("no_daily");
    }

    const byMeasure = groupBy(
      records,
      (record) => `${record.measure_name || record.measure_short_name || this.t("variable")} (${record.measure_unit || ""})`,
    );

    const lines = [this.t("daily_title", { location: this.locationName(first.location_name, first.location_id) })];

    // One block per measure
    for (const [measure, groupedRecords] of byMeasure) {
      const sorted = [...groupedRecords].sort((a, b) => a.date.localeCompare(b.date));
      const minRecord = minByValue(sorted);
      const maxRecord = maxByValue(sorted);
      lines.push(`\n  ${measure.trim()}:`);
      lines.push(
        `    ${this.t("period")}: ${sorted[0]?.date} -> ${sorted[sorted.length - 1]?.date} ` +
          `(${sorted.length} ${this.t("days")})`,
      );
      lines.push(`    ${this.t("average")}: ${averageValue(sorted).toFixed(2)}`);
      lines.push(`    ${this.t("minimum")}: ${minRecord.value.toFixed(2)} ${this.t("on")} ${minRecord.date}`);
      lines.push(`    ${this.t("maximum")}: ${maxRecord.value.toFixed(2)} ${this.t("on")} ${maxRecord.date}`);
    }

    return lines.join("\n");
  }

  /**
   * Summarize monthly historical data: period, average, lowest and highest month of each measure.
   *
   * @param records Monthly records of one location.
   * @returns One block per measure.
   */
  monthlyClimateSummary(records: ClimateHistoricalDateRecord[]): string {
    const first = records[0];
    // Nothing to summarize
    if (!first) {
      return this.t("no_monthly");
    }

    const byMeasure = groupBy(
      records,
      (record) => `${record.measure_name || record.measure_short_name || this.t("variable")} (${record.measure_unit || ""})`,
    );

    const lines = [this.t("monthly_title", { location: this.locationName(first.location_name, first.location_id) })];

    // One block per measure
    for (const [measure, groupedRecords] of byMeasure) {
      const sorted = [...groupedRecords].sort((a, b) => a.date.localeCompare(b.date));
      const minRecord = minByValue(sorted);
      const maxRecord = maxByValue(sorted);
      const firstMonth = this.monthName(monthOfDate(sorted[0]?.date ?? ""));
      const lastMonth = this.monthName(monthOfDate(sorted[sorted.length - 1]?.date ?? ""));
      lines.push(`\n  ${measure.trim()}:`);
      lines.push(`    ${this.t("period")}: ${firstMonth} -> ${lastMonth}`);
      lines.push(`    ${this.t("monthly_average")}: ${averageValue(sorted).toFixed(2)}`);
      lines.push(
        `    ${this.t("lowest_month")}: ${minRecord.value.toFixed(2)} (${this.monthName(monthOfDate(minRecord.date))})`,
      );
      lines.push(
        `    ${this.t("highest_month")}: ${maxRecord.value.toFixed(2)} (${this.monthName(monthOfDate(maxRecord.date))})`,
      );
    }

    return lines.join("\n");
  }

  /**
   * Describe the climatology (climate normals) of a location with a text bar chart per measure.
   *
   * @param records Climatology records of one location.
   * @returns One block per measure with a bar per month, the peak and the minimum.
   */
  climatologyNarrative(records: ClimateHistoricalMonthRecord[]): string {
    const first = records[0];
    // Nothing to describe
    if (!first) {
      return this.t("no_climatology");
    }

    const byMeasure = groupBy(
      records,
      (record) => record.measure_name || record.measure_short_name || this.t("variable"),
    );

    const lines = [
      this.t("climatology_title", { location: this.locationName(first.location_name, first.location_id) }),
    ];

    // One block per measure
    for (const [measure, groupedRecords] of byMeasure) {
      const sorted = [...groupedRecords].sort((a, b) => a.month - b.month);
      const unit = sorted[0]?.measure_unit || "";
      const peak = maxByValue(sorted);
      const trough = minByValue(sorted);

      lines.push(`\n  ${measure} [${unit}]:`);
      // One bar per month, scaled so the peak has 20 characters
      for (const record of sorted) {
        const barLength = Math.max(0, Math.trunc((record.value / (peak.value || 1)) * 20));
        const monthLabel = this.monthName(record.month).padStart(10);
        lines.push(`    ${monthLabel}: ${record.value.toFixed(1).padStart(8)}  ${"#".repeat(barLength)}`);
      }
      lines.push(`    -> ${this.t("peak")}: ${this.monthName(peak.month)} (${peak.value.toFixed(1)} ${unit})`);
      lines.push(`    -> ${this.t("minimum")}: ${this.monthName(trough.month)} (${trough.value.toFixed(1)} ${unit})`);
    }

    return lines.join("\n");
  }

  /**
   * Summarize the historical daily extremes of each measure in a location.
   *
   * @param records Minimum and maximum records with their dates.
   * @returns One line per measure.
   */
  minmaxDailySummary(records: MinMaxDateRecord[]): string {
    const first = records[0];
    // Nothing to summarize
    if (!first) {
      return this.t("no_extremes");
    }
    const lines = [
      this.t("daily_extremes_title", { location: this.locationName(first.location_name, first.location_id) }),
    ];
    // One line per measure
    for (const record of records) {
      const name = record.name || String(record.id);
      lines.push(
        `  - ${name}: min=${record.min_value.toFixed(2)} (${record.min_date || "?"})` +
          ` | max=${record.max_value.toFixed(2)} (${record.max_date || "?"})`,
      );
    }
    return lines.join("\n");
  }

  /**
   * Summarize the climatology extremes of each measure in a location.
   *
   * @param records Minimum and maximum records with their months.
   * @returns One line per measure.
   */
  minmaxClimatologySummary(records: MinMaxMonthRecord[]): string {
    const first = records[0];
    // Nothing to summarize
    if (!first) {
      return this.t("no_clim_extremes");
    }
    const lines = [
      this.t("clim_extremes_title", { location: this.locationName(first.location_name, first.location_id) }),
    ];
    // One line per measure
    for (const record of records) {
      const name = record.name || String(record.id);
      lines.push(
        `  - ${name}: min=${record.min_value.toFixed(2)} ${this.t("in_month")} ${this.monthName(record.min_month)}` +
          ` | max=${record.max_value.toFixed(2)} ${this.t("in_month")} ${this.monthName(record.max_month)}`,
      );
    }
    return lines.join("\n");
  }

  // ─── Indicators ────────────────────────────────────────────────────────────

  /**
   * Describe the historical records of an agroclimatic indicator in a location.
   *
   * @param records Historical records of one indicator.
   * @param indicatorName Name used when the records do not include it.
   * @returns Statistical summary and, for 24 records or fewer, the historical series.
   */
  indicatorNarrative(records: ClimateHistoricalIndicatorRecord[], indicatorName?: string | null): string {
    const first = records[0];
    // Nothing to describe
    if (!first) {
      return this.t("no_indicator_records", { name: indicatorName || this.t("indicator_default") });
    }

    const location = this.locationName(first.location_name, first.location_id);
    const name = first.indicator_name || indicatorName || this.t("indicator");
    const unit = first.indicator_unit || "";
    const period = first.period || this.t("period_label");

    const maxRecord = maxByValue(records);
    const minRecord = minByValue(records);

    const lines = [
      this.t("indicator_title", { name, unit }),
      `${this.t("location")}: ${location}`,
      `${this.t("records")}: ${records.length} (${period})`,
      "",
      this.t("stat_summary"),
      `  ${this.t("average")}: ${averageValue(records).toFixed(2)} ${unit}`,
      // The period of each extreme is added only when its start date is known
      `  ${this.t("max_value")}: ${maxRecord.value.toFixed(2)} ${unit}` +
        (maxRecord.start_date ? ` (${this.t("period_label")}: ${maxRecord.start_date})` : ""),
      `  ${this.t("min_value")}: ${minRecord.value.toFixed(2)} ${unit}` +
        (minRecord.start_date ? ` (${this.t("period_label")}: ${minRecord.start_date})` : ""),
    ];

    // Short series are listed completely, sorted by start date
    if (records.length <= 24) {
      lines.push(`\n${this.t("historical_series")}`);
      const sorted = [...records].sort((a, b) => (a.start_date || "").localeCompare(b.start_date || ""));
      // One line per record with its date (without time) and value
      for (const record of sorted) {
        const dateValue = record.start_date ? record.start_date.slice(0, 10) : "?";
        lines.push(`  ${dateValue}: ${record.value.toFixed(2)} ${unit}`);
      }
    }

    return lines.join("\n");
  }

  /**
   * Summarize the historical extremes of each indicator in a location.
   *
   * @param records Minimum and maximum records with their dates.
   * @returns One line per indicator.
   */
  indicatorExtremesNarrative(records: MinMaxDateRecord[]): string {
    const first = records[0];
    // Nothing to summarize
    if (!first) {
      return this.t("no_indicator_extremes");
    }
    const lines = [
      this.t("indicator_extremes_title", { location: this.locationName(first.location_name, first.location_id) }),
    ];
    // One line per indicator
    for (const record of records) {
      const name = record.name || String(record.id);
      lines.push(
        `  - ${name}: min=${record.min_value.toFixed(2)} (${record.min_date || "?"})` +
          ` | max=${record.max_value.toFixed(2)} (${record.max_date || "?"})`,
      );
    }
    return lines.join("\n");
  }

  /**
   * List the agronomic recommendations and features of an indicator.
   *
   * @param features Features of an indicator in a country.
   * @returns Recommendations first, then features, each with its description.
   */
  recommendationsNarrative(features: IndicatorFeature[]): string {
    // Nothing to list
    if (features.length === 0) {
      return this.t("no_recommendations");
    }

    const recommendations = features.filter((feature) => feature.type === "recommendation");
    const indicatorFeatures = features.filter((feature) => feature.type === "feature");

    const lines: string[] = [];
    // Section with the recommendations
    if (recommendations.length > 0) {
      lines.push(this.t("recommendations"));
      // One item per recommendation, with its description when available
      for (const feature of recommendations) {
        lines.push(`  - ${feature.title}`);
        if (feature.description) {
          lines.push(`    ${feature.description}`);
        }
      }
    }

    // Section with the features of the indicator
    if (indicatorFeatures.length > 0) {
      lines.push(`\n${this.t("features")}`);
      // One item per feature, with its description when available
      for (const feature of indicatorFeatures) {
        lines.push(`  - ${feature.title}`);
        if (feature.description) {
          lines.push(`    ${feature.description}`);
        }
      }
    }

    // Features of other types produce no lines
    return lines.length > 0 ? lines.join("\n") : this.t("no_extra_info");
  }

  /**
   * List the agroclimatic indicators available for a country.
   *
   * @param indicators Indicators of a country.
   * @returns One line per indicator with its short name, unit, temporality and type.
   */
  indicatorsCatalogSummary(indicators: IndicatorWithFeatures[]): string {
    // Nothing to list
    if (indicators.length === 0) {
      return this.t("no_indicators");
    }
    const lines = [this.t("indicators_catalog", { count: indicators.length })];
    // One line per indicator
    for (const indicator of indicators) {
      lines.push(
        `  - [${indicator.short_name}] ${indicator.name} - ${indicator.unit} (${indicator.temporality}, ${indicator.type})`,
      );
    }
    return lines.join("\n");
  }
}
