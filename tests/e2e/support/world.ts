import { World, setWorldConstructor } from "@cucumber/cucumber";
import type { BrowserContext, Page } from "@playwright/test";

// Contexte par scénario : un navigateur isolé (cookies, stockage) par scénario
export class AppWorld extends World {
  context!: BrowserContext;
  page!: Page;
}

setWorldConstructor(AppWorld);
