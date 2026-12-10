import { Given, When, Then, DataTable } from "@cucumber/cucumber";
import { expect, type Locator, type Page } from "@playwright/test";
import { API_URL, APP_URL } from "../support/stack";
import type { AppWorld } from "../support/world";

interface ApiAlbum {
  id: string;
  title: string;
  info: string;
  date: string | null;
}

// Carte d'album (accueil ou sous-albums) identifiée par son titre
function card(page: Page, title: string): Locator {
  return page.locator("a.album-card").filter({
    has: page.getByRole("heading", { name: title, exact: true }),
  });
}

async function fetchAlbums(): Promise<ApiAlbum[]> {
  const res = await fetch(`${API_URL}/api.php`);
  return (await res.json()) as ApiAlbum[];
}

Given("l'application est démarrée avec les albums de test", async function () {
  const res = await fetch(`${API_URL}/api.php`);
  expect(res.ok).toBe(true);
});

When("j'ouvre la page d'accueil", async function (this: AppWorld) {
  await this.page.goto(`${APP_URL}/`);
  await expect(this.page.locator(".albums-grid > a.album-card").first()).toBeVisible();
});

When("j'ouvre l'album {string}", async function (this: AppWorld, title: string) {
  await this.page.goto(`${APP_URL}/`);
  await card(this.page, title).click();
  await expect(this.page.locator(".album-title")).toHaveText(title);
});

Then("les albums affichés sont, du plus récent au plus ancien :", async function (this: AppWorld, table: DataTable) {
  await expect(this.page.locator(".albums-grid > a.album-card h2")).toHaveText(table.raw().flat());
});

Then("les sous-albums affichés sont, du plus récent au plus ancien :", async function (this: AppWorld, table: DataTable) {
  await expect(this.page.locator(".sub-albums .albums-grid > a.album-card h3")).toHaveText(table.raw().flat());
});

Then("la carte {string} affiche la date {string}", async function (this: AppWorld, title: string, date: string) {
  await expect(card(this.page, title).locator(".album-meta-item", { hasText: "📅" })).toHaveText(`📅 ${date}`);
});

Then("la carte {string} n'affiche aucune date", async function (this: AppWorld, title: string) {
  await expect(card(this.page, title)).toBeVisible();
  await expect(card(this.page, title).locator(".album-meta-item", { hasText: "📅" })).toHaveCount(0);
});

Then("l'album affiche {int} photo(s)", async function (this: AppWorld, count: number) {
  await expect(this.page.locator(".photos-grid .photo-card")).toHaveCount(count);
});

Then(
  "le fichier _info.md de l'album {string} contient la date {string}",
  async function (id: string, expected: string) {
    const album = (await fetchAlbums()).find((a) => a.id === id);
    expect(album, `album "${id}" introuvable dans api.php`).toBeDefined();
    // Le champ info est le contenu réel de _info.md (après réécriture éventuelle)
    expect(album!.info).toMatch(new RegExp(`^- \\*\\*Date\\*\\* : ${expected}$`, "m"));
  },
);
