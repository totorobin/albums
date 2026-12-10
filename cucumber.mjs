// Tests E2E (Gherkin + Playwright) : npm run test:e2e
// Lance Docker (PHP + photos de test) et Vite, puis exécute les scénarios dans Chromium.
export default {
  paths: ["tests/e2e/features/**/*.feature"],
  import: ["tests/e2e/support/**/*.ts", "tests/e2e/steps/**/*.ts"],
  format: ["progress", "html:tests/e2e/reports/cucumber-report.html"],
  formatOptions: { snippetInterface: "async-await" },
  publishQuiet: true,
};
