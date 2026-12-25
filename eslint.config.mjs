import { FlatCompat } from "@eslint/eslintrc";

const compat = new FlatCompat({ baseDirectory: import.meta.dirname });

const config = [
  { ignores: [".next/**", "node_modules/**", "next-env.d.ts", "public/**"] },
  ...compat.extends("next/core-web-vitals"),
  {
    // Ways to run or show text as code. Semgrep's free rules miss these.
    rules: { "no-eval": "error", "no-implied-eval": "error", "no-new-func": "error", "react/no-danger": "error", "react/jsx-no-target-blank": "error" },
  },
  {
    // Search engines read this data from a script tag. It is the one place that needs raw HTML, and it escapes "<".
    files: ["src/components/custom/seo/JsonLd.tsx"],
    rules: { "react/no-danger": "off" },
  },
];

export default config;
