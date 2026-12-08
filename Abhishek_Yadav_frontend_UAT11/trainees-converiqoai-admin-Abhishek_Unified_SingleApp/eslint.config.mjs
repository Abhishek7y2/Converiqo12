import { dirname } from "path";
import { fileURLToPath } from "url";
import { FlatCompat } from "@eslint/eslintrc";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const compat = new FlatCompat({
  baseDirectory: __dirname,
});

const eslintConfig = [
  {
    ignores: [
      ".next/**",
      "node_modules/**",
      "backend/dist/**",
      "backend/node_modules/**",
      "CRM Screenhot/**",
      "_legacy_archive/**",
      "scratch/**",
      "public/**",
      "tests/**",
      "*.config.js",
      "*.config.mjs",
      "next-env.d.ts",
      "**/*.legacy.tsx",
      "**/*.legacy.ts",
    ],
  },
  ...compat.config({
    extends: [
      "next/core-web-vitals",
      "next/typescript"
    ],
    rules: {
      "@typescript-eslint/no-explicit-any": "off",
      "@typescript-eslint/no-unused-vars": "warn",
      "prefer-const": "warn",
      "react/no-unescaped-entities": "off",
      "@next/next/no-img-element": "warn",
      "@next/next/no-html-link-for-pages": "warn",
      "react-hooks/exhaustive-deps": "warn",
    },
  }),
];

export default eslintConfig;
