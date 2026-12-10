import { When, Then } from "@cucumber/cucumber";
import { expect } from "@playwright/test";
import type { AppWorld } from "../support/world";

// Ouverture et fermeture

When("j'ouvre la photo {int}", async function (this: AppWorld, position: number) {
  await this.page.locator(".photo-card").nth(position - 1).click();
  await expect(this.page.locator(".lb-photo")).toBeVisible();
});

When("je clique sur le bouton fermer", async function (this: AppWorld) {
  await this.page.locator('button[title="Fermer"]').click();
});

Then("la lightbox est ouverte", async function (this: AppWorld) {
  await expect(this.page.locator(".lightbox")).toBeVisible();
});

Then("la lightbox est fermée", async function (this: AppWorld) {
  await expect(this.page.locator(".lightbox")).toHaveCount(0);
});

// Navigation : flèches à l'écran, clavier, glissement

When("je clique sur la flèche suivante", async function (this: AppWorld) {
  await this.page.locator(".lb-next").click();
});

When("je clique sur la flèche précédente", async function (this: AppWorld) {
  await this.page.locator(".lb-prev").click();
});

When("j'appuie sur la touche {string}", async function (this: AppWorld, key: string) {
  await this.page.keyboard.press(key);
});

// Simule un glissement : touchstart au centre de la photo, touchend à distance px plus loin.
// "vers la gauche" = le doigt va vers la gauche (photo suivante), "vers la droite" = photo précédente.
When(
  "je fais glisser le doigt de {int} pixels vers la {word}",
  async function (this: AppWorld, distance: number, sens: string) {
    const dx = sens === "gauche" ? -distance : distance;
    await this.page.locator(".lb-photo").evaluate((el, dx) => {
      const x0 = 600;
      const y0 = 400;
      const start = new Touch({ identifier: 1, target: el, clientX: x0, clientY: y0 });
      const end = new Touch({ identifier: 1, target: el, clientX: x0 + dx, clientY: y0 });
      el.dispatchEvent(new TouchEvent("touchstart", { bubbles: true, changedTouches: [start] }));
      el.dispatchEvent(new TouchEvent("touchend", { bubbles: true, changedTouches: [end] }));
    }, dx);
  },
);

// Vérifications

Then("la photo affichée est {string}", async function (this: AppWorld, nom: string) {
  await expect(this.page.locator(".lb-photo")).toHaveAttribute("alt", nom);
});

Then("les flèches de navigation ne sont pas affichées", async function (this: AppWorld) {
  await expect(this.page.locator(".lb-prev")).toHaveCount(0);
  await expect(this.page.locator(".lb-next")).toHaveCount(0);
});

Then("le compteur affiche {string}", async function (this: AppWorld, texte: string) {
  await expect(this.page.locator(".lb-counter")).toHaveText(texte);
});
