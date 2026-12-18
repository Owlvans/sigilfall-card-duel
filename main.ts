// main.ts — Sigilfall's hand-in program (Node 22, standard library only).
// It copies game/ and screenshots/ beside this file into /output and writes
// /output/dossier.json with the kit's buildDossier, exactly as the gate
// rebuilds it. Outside the grader, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { buildDossier } from "./vendor/makefun-game.ts";

const here = fileURLToPath(new URL(".", import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";

mkdirSync(out, { recursive: true });
cpSync(join(here, "game"), join(out, "game"), { recursive: true });
mkdirSync(join(out, "screenshots"), { recursive: true });
if (existsSync(join(here, "screenshots")))
  cpSync(join(here, "screenshots"), join(out, "screenshots"), { recursive: true });

const caps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  writeFileSync(join(out, "dossier.json"), buildDossier(out, caps));
  const shots = readdirSync(join(out, "screenshots")).filter((n) => !n.startsWith("."));
  console.log(`Sigilfall dossier written (${shots.length} screenshots: ${shots.sort().join(", ")})`);
} catch (err) {
  console.error("main.ts: no dossier.json written:", err instanceof Error ? err.message : err);
  process.exitCode = 1;
}
