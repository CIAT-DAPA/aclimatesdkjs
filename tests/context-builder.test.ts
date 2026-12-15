import { describe, expect, it } from "vitest";

import { ContextBuilder } from "../src";
import type { ClimateHistoricalIndicatorRecord, MinMaxDateRecord } from "../src";
import parity from "./fixtures/context-builder-parity.json";

/** Case of the parity fixture: a builder method, its input and the text produced by the Python SDK. */
interface ParityCase {
  language: string;
  method: string;
  /** Key of the fixture inputs, or null for an empty list. */
  input: string | null;
  expected: string;
}

const inputs = parity.inputs as Record<string, unknown[]>;
const cases = parity.cases as ParityCase[];

describe("ContextBuilder parity with the Python SDK", () => {
  it.each(cases.map((c) => [`${c.method} [${c.language}] ${c.input ?? "empty list"}`, c] as const))(
    "%s",
    (_name, parityCase) => {
      const builder = new ContextBuilder(parityCase.language);
      const input = parityCase.input === null ? [] : inputs[parityCase.input];
      const method = (builder as unknown as Record<string, (records: unknown) => string>)[parityCase.method];

      expect(method?.call(builder, input)).toBe(parityCase.expected);
    },
  );
});

describe("ContextBuilder language handling", () => {
  it("uses English by default", () => {
    expect(new ContextBuilder().language).toBe("en");
  });

  it("normalizes regional and uppercase codes", () => {
    expect(new ContextBuilder("es-CO").language).toBe("es");
    expect(new ContextBuilder("EN").language).toBe("en");
  });

  it("rejects unsupported languages listing the supported ones", () => {
    expect(() => new ContextBuilder("fr")).toThrow("Unsupported language 'fr'. Supported languages: en, es");
  });

  it("setLanguage changes the builder and withLanguage returns a new one", () => {
    const builder = new ContextBuilder("en");
    const spanish = builder.withLanguage("es");

    expect(builder.language).toBe("en");
    expect(spanish.language).toBe("es");

    builder.setLanguage("es");
    expect(builder.countriesSummary([])).toBe("No se encontraron paises en AClimate.");
  });

  it("t replaces placeholders and keeps unknown keys", () => {
    const builder = new ContextBuilder("en");

    expect(builder.t("locations_found", { count: 3 })).toBe("Found 3 location(s):");
    expect(builder.t("missing_key")).toBe("missing_key");
  });
});

describe("ContextBuilder date based summaries", () => {
  const extremes: MinMaxDateRecord[] = [
    {
      id: 2,
      name: "precipitation",
      location_id: 10,
      location_name: "Palmira",
      min_value: 0,
      min_date: "2024-01-01T00:00:00Z",
      max_value: 100.456,
      max_date: null,
    },
    { id: 7, name: null, location_id: 10, location_name: "Palmira", min_value: 18.2, max_value: 35 },
  ];

  it("minmaxDailySummary lists the extremes with their dates", () => {
    expect(new ContextBuilder("en").minmaxDailySummary(extremes)).toBe(
      [
        "Historical extremes (daily) - Palmira:",
        "  - precipitation: min=0.00 (2024-01-01T00:00:00Z) | max=100.46 (?)",
        "  - 7: min=18.20 (?) | max=35.00 (?)",
      ].join("\n"),
    );
    expect(new ContextBuilder("en").minmaxDailySummary([])).toBe("No historical extremes were found.");
  });

  it("indicatorExtremesNarrative lists the extremes of each indicator", () => {
    expect(new ContextBuilder("es").indicatorExtremesNarrative(extremes)).toBe(
      [
        "Extremos historicos de indicadores - Palmira:",
        "  - precipitation: min=0.00 (2024-01-01T00:00:00Z) | max=100.46 (?)",
        "  - 7: min=18.20 (?) | max=35.00 (?)",
      ].join("\n"),
    );
    expect(new ContextBuilder("es").indicatorExtremesNarrative([])).toBe(
      "No se encontraron extremos historicos de indicadores.",
    );
  });

  it("minmaxClimatologySummary shows '?' for missing months", () => {
    const text = new ContextBuilder("en").minmaxClimatologySummary([
      { id: 2, name: "precipitation", location_id: 10, min_value: 0, min_month: null, max_value: 150, max_month: 3 },
    ]);

    expect(text).toBe(
      ["Climatological extremes - location 10:", "  - precipitation: min=0.00 in ? | max=150.00 in March"].join("\n"),
    );
  });

  const indicatorRecords: ClimateHistoricalIndicatorRecord[] = [
    {
      id: 2,
      indicator_id: 2,
      indicator_name: "consecutive_rainy_days",
      indicator_unit: "days",
      location_id: 10,
      location_name: "Palmira",
      value: 9,
      period: "monthly",
      start_date: "2024-02-01T00:00:00Z",
    },
    {
      id: 1,
      indicator_id: 2,
      indicator_name: "consecutive_rainy_days",
      indicator_unit: "days",
      location_id: 10,
      location_name: "Palmira",
      value: 5,
      period: "monthly",
      start_date: "2024-01-01T00:00:00Z",
    },
  ];

  it("indicatorNarrative summarizes the records and lists short series by date", () => {
    expect(new ContextBuilder("en").indicatorNarrative(indicatorRecords)).toBe(
      [
        "Agroclimatic indicator: consecutive_rainy_days [days]",
        "Location: Palmira",
        "Records: 2 (monthly)",
        "",
        "Statistical summary:",
        "  Average: 7.00 days",
        "  Maximum value: 9.00 days (period: 2024-02-01T00:00:00Z)",
        "  Minimum value: 5.00 days (period: 2024-01-01T00:00:00Z)",
        "",
        "Historical series:",
        "  2024-01-01: 5.00 days",
        "  2024-02-01: 9.00 days",
      ].join("\n"),
    );
  });

  it("indicatorNarrative omits the series when there are more than 24 records", () => {
    const many = Array.from({ length: 25 }, (_, index) => ({ ...indicatorRecords[0]!, id: index, value: index }));

    expect(new ContextBuilder("en").indicatorNarrative(many)).not.toContain("Historical series:");
  });

  it("indicatorNarrative uses the given name when there are no records", () => {
    expect(new ContextBuilder("en").indicatorNarrative([], "frost days")).toBe(
      "No historical records were found for frost days.",
    );
    expect(new ContextBuilder("es").indicatorNarrative([])).toBe(
      "No se encontraron registros historicos para el indicador.",
    );
  });
});
