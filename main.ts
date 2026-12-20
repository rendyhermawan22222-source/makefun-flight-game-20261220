// EMBERLINE AIRLIFT — deterministic entry builder (Node 22+, no dependencies).
// Copies game/ and screenshots/ into the output directory and writes dossier.json
// with the official make.fun game library, exactly as the bounty scorer recomputes it.
import { cpSync, mkdirSync, writeFileSync, rmSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { buildDossier } from "./vendor/makefun-game.ts";

const here = dirname(fileURLToPath(import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR || "/output";

mkdirSync(out, { recursive: true });
for (const dir of ["game", "screenshots"]) {
  const dest = join(out, dir);
  if (existsSync(dest)) rmSync(dest, { recursive: true, force: true });
  cpSync(join(here, dir), dest, { recursive: true });
}

const dossier = buildDossier(out, {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
});
writeFileSync(join(out, "dossier.json"), dossier);
console.log(`EMBERLINE AIRLIFT: wrote game/, screenshots/, dossier.json (${dossier.length} bytes) to ${out}`);
