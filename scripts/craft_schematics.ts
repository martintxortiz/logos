import { readFileSync } from "node:fs";
import { renderCraftSchematics } from "../lib/ksp-craft.ts";

const craftPath = process.argv[2];
if (!craftPath) {
  console.error("Usage: node scripts/craft_schematics.ts <craft-path>");
  process.exit(1);
}

const bundle = renderCraftSchematics(readFileSync(craftPath, "utf8"));
process.stdout.write(JSON.stringify(bundle));
