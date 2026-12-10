import { execFileSync, spawn, type ChildProcess } from "node:child_process";
import { existsSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

// Environnement de test : Docker (PHP + Apache + photos de test) et serveur Vite
// qui sert le front et proxifie /api.php et /photos vers Docker (cf. npm run dev:docker).

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../..");
const TMP_DIR = path.join(ROOT, "tests/e2e/.tmp");
export const PHOTOS_DIR = path.join(TMP_DIR, "photos");

export const API_URL = "http://localhost:8080";
export const APP_URL = "http://localhost:5199";

const COMPOSE = ["compose", "-f", "docker-compose.yml", "-f", "tests/e2e/docker-compose.e2e.yml"];

const PNG_1X1 = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==",
  "base64",
);

interface FixtureAlbum {
  folder: string;
  title: string;
  /** Valeur saisie dans la ligne "- **Date** :" (null = ligne vide) */
  date: string | null;
  author?: string;
  /** Nombre de photos (photo-1.png, photo-2.png…), 1 par défaut */
  photos?: number;
  children?: FixtureAlbum[];
}

// Arborescence de test. Les dates couvrent : jour, mois seul, saison, année seule,
// date JJ/MM/AAAA, date non reconnue et date vide.
const FIXTURE_TREE: FixtureAlbum[] = [
  { folder: "Anniversaire", title: "Anniversaire", date: "26 novembre 2024", author: "Alice", photos: 3 },
  { folder: "Rentrée", title: "Rentrée", date: "8 novembre 2024" },
  { folder: "Printemps", title: "Printemps", date: "printemps 2023" },
  {
    folder: "Famille",
    title: "Famille",
    date: "2010",
    children: [
      { folder: "Vacances", title: "Vacances", date: "été 2018" },
      { folder: "Noël", title: "Noël", date: "décembre 2015" },
      { folder: "Mariage", title: "Mariage", date: "15/06/2012" },
      { folder: "Photos anciennes", title: "Photos anciennes", date: null },
    ],
  },
  { folder: "Date inconnue", title: "Date inconnue", date: "Vers 2010" },
];

function writeAlbum(dir: string, album: FixtureAlbum): void {
  mkdirSync(dir, { recursive: true });
  writeFileSync(
    path.join(dir, "_info.md"),
    `# ${album.title}\n\n- **Date** : ${album.date ?? ""}\n- **Auteur** : ${album.author ?? ""}\n- **Lieu** : \n- **thumbnail** : \n\n`,
  );
  for (let i = 1; i <= (album.photos ?? 1); i++) {
    writeFileSync(path.join(dir, `photo-${i}.png`), PNG_1X1);
  }
  for (const child of album.children ?? []) {
    writeAlbum(path.join(dir, child.folder), child);
  }
}

function run(cmd: string, args: string[]): void {
  execFileSync(cmd, args, { cwd: ROOT, stdio: "inherit" });
}

/**
 * Supprime les fixtures. Les fichiers sont possédés par www-data (uid 33) dans le conteneur
 * (entrypoint.sh fait un chown), donc on les supprime via un conteneur Docker.
 */
export function wipeFixtures(): void {
  if (!existsSync(TMP_DIR)) return;
  run("docker", ["run", "--rm", "-v", `${TMP_DIR}:/t`, "php:8.2-apache", "rm", "-rf", "/t/photos"]);
  rmSync(TMP_DIR, { recursive: true, force: true });
}

export function createFixtures(): void {
  mkdirSync(PHOTOS_DIR, { recursive: true });
  for (const album of FIXTURE_TREE) {
    writeAlbum(path.join(PHOTOS_DIR, album.folder), album);
  }
}

export function startDocker(): void {
  run("docker", [...COMPOSE, "up", "-d", "--build"]);
}

export function stopDocker(): void {
  run("docker", [...COMPOSE, "down", "--remove-orphans"]);
}

async function waitForUrl(url: string, timeoutMs: number): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  let lastError: unknown;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(url);
      if (res.ok) return;
      lastError = new Error(`HTTP ${res.status}`);
    } catch (e) {
      lastError = e;
    }
    await new Promise((r) => setTimeout(r, 1000));
  }
  throw new Error(`${url} non disponible après ${timeoutMs} ms : ${String(lastError)}`);
}

let vite: ChildProcess | undefined;

export async function startVite(): Promise<void> {
  vite = spawn(
    process.execPath,
    [path.join(ROOT, "node_modules/vite/bin/vite.js"), "--mode", "maud", "--port", "5199", "--strictPort"],
    {
      cwd: ROOT,
      env: { ...process.env, USE_DOCKER_PHP: "true", DOCKER_PHP_URL: API_URL },
      stdio: "ignore",
    },
  );
  await waitForUrl(`${APP_URL}/`, 60_000);
}

export function stopVite(): void {
  vite?.kill();
  vite = undefined;
}

export async function waitForApi(): Promise<void> {
  await waitForUrl(`${API_URL}/api.php`, 180_000);
}

export const REPORTS_DIR = path.join(ROOT, "tests/e2e/reports");
