import { defineConfig } from "tsup";

// Build the SDK as ESM and CommonJS with type declarations, so it can be
// consumed by any bundler (Vite, Webpack, Angular CLI) and by Node.
export default defineConfig({
  entry: ["src/index.ts"],
  format: ["esm", "cjs"],
  dts: true,
  sourcemap: true,
  clean: true,
  target: "es2020",
  treeshake: true,
});
