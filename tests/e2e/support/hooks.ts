import { AfterAll, Before, After, BeforeAll, setDefaultTimeout, Status } from "@cucumber/cucumber";
import { chromium, type Browser } from "@playwright/test";
import { mkdirSync } from "node:fs";
import path from "node:path";
import {
  REPORTS_DIR,
  createFixtures,
  startDocker,
  startVite,
  stopDocker,
  stopVite,
  waitForApi,
  wipeFixtures,
} from "./stack";
import type { AppWorld } from "./world";

setDefaultTimeout(60_000);

let browser: Browser | undefined;

BeforeAll({ timeout: 900_000 }, async function () {
  mkdirSync(REPORTS_DIR, { recursive: true });
  wipeFixtures();
  createFixtures();
  startDocker();
  await waitForApi();
  await startVite();
  browser = await chromium.launch();
});

Before(async function (this: AppWorld) {
  // hasTouch : permet de simuler des gestes de swipe (touchstart / touchend)
  this.context = await browser!.newContext({ hasTouch: true });
  this.page = await this.context.newPage();
});

After(async function (this: AppWorld, scenario) {
  if (scenario.result?.status === Status.FAILED) {
    const name = scenario.pickle.name.replace(/[^\p{L}\p{N}]+/gu, "-");
    await this.page.screenshot({ path: path.join(REPORTS_DIR, `${name}.png`), fullPage: true });
  }
  await this.context.close();
});

// Nettoyage même si la mise en place a échoué
AfterAll({ timeout: 120_000 }, async function () {
  await browser?.close();
  stopVite();
  try {
    stopDocker();
  } finally {
    wipeFixtures();
  }
});
