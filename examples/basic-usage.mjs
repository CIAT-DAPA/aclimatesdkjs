// Basic usage of the AClimate SDK from Node.
//
// 1. Copy .env.example to .env and set ACLIMATE_TOKEN with a valid access token.
// 2. Run: npm run example
import { AClimateApiError, AClimateClient, ContextBuilder } from "../dist/index.js";

const client = new AClimateClient({
  baseUrl: process.env.ACLIMATE_API_URL,
  // The SDK never logs in: the application provides the token
  getToken: () => process.env.ACLIMATE_TOKEN,
});

try {
  const countries = await client.getCountries();

  // Narrative summary of the countries, in Spanish
  console.log(new ContextBuilder("es").countriesSummary(countries));

  // Climate measures configured for each country
  for (const country of countries) {
    const measures = (country.conf_climate ?? []).map((measure) => measure.short_name).join(", ");
    console.log(`${country.name}: ${measures || "no climate measures configured"}`);
  }
} catch (error) {
  // Errors returned by the API carry the HTTP status and the detail
  if (error instanceof AClimateApiError) {
    console.error(`The API answered ${error.status}: ${error.detail}`);
  } else {
    throw error;
  }
}
