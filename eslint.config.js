import js from "@eslint/js";
import tseslint from "typescript-eslint";

// Lint the TypeScript sources and tests with the recommended rule sets.
export default tseslint.config(
  { ignores: ["dist/**", "node_modules/**", "examples/**"] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
);
