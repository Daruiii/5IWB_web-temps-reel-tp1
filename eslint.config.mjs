import js from "@eslint/js";
import prettier from "eslint-config-prettier";
import globals from "globals";
import tseslint from "typescript-eslint";

export default tseslint.config(
  { ignores: ["dist", "node_modules", "data"] },
  {
    files: ["src/**/*.ts"],
    extends: [js.configs.recommended, ...tseslint.configs.strict],
    rules: {
      "@typescript-eslint/no-explicit-any": "error",
      "@typescript-eslint/no-unused-vars": ["error", { argsIgnorePattern: "^_" }],
    },
  },
  {
    files: ["public/**/*.js"],
    extends: [js.configs.recommended],
    languageOptions: {
      sourceType: "script",
      globals: globals.browser,
    },
  },
  {
    files: ["public/status.js"],
    rules: { "no-unused-vars": ["error", { varsIgnorePattern: "^(STATUS_LABELS|createStatusBadge)$" }] },
  },
  {
    files: ["public/index.js", "public/order.js"],
    languageOptions: { globals: { STATUS_LABELS: "readonly", createStatusBadge: "readonly" } },
  },
  prettier,
);
