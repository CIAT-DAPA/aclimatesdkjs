/**
 * Convert scalar/list values into the comma-separated format expected by AClimate.
 *
 * @param value A single value, an already comma-separated string or a list of values.
 * @returns The comma-separated string (e.g. `[1, 2, 3]` -> `"1,2,3"`).
 */
export function csv(value: string | number | Iterable<string | number>): string {
  // Strings are assumed to be already in the expected format
  if (typeof value === "string") {
    return value;
  }
  // A single number is sent as is
  if (typeof value === "number") {
    return String(value);
  }
  return Array.from(value, (item) => String(item)).join(",");
}

/**
 * Convert a date value into the `YYYY-MM-DD` format expected by AClimate.
 *
 * `Date` objects are formatted with their local year, month and day, so a date
 * created as local midnight is never shifted to the previous day.
 *
 * @param value A `Date`, a string (returned as is) or null/undefined.
 * @returns The date as text, or undefined when no value was given.
 */
export function dateStr(value: string | Date | null | undefined): string | undefined {
  // Missing values are omitted from the request
  if (value === null || value === undefined) {
    return undefined;
  }
  // Date objects are formatted as YYYY-MM-DD using local date parts
  if (value instanceof Date) {
    const year = String(value.getFullYear()).padStart(4, "0");
    const month = String(value.getMonth() + 1).padStart(2, "0");
    const day = String(value.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
  }
  return value;
}

/**
 * Make sure a value is a list.
 *
 * @param data A list, a single item or null/undefined.
 * @returns The same list, a one-item list, or an empty list for null/undefined.
 */
export function ensureList<T>(data: T | T[] | null | undefined): T[] {
  // No data means an empty list
  if (data === null || data === undefined) {
    return [];
  }
  // Lists are returned unchanged
  if (Array.isArray(data)) {
    return data;
  }
  return [data];
}
