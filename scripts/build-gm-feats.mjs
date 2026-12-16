#!/usr/bin/env node
/**
 * Compile the "gm-feats" compendium pack (label "GM Feats") from the hand-edited
 * source JSON in packs/_source/gm-feats/*.json.
 *
 * These are feats available only to GMs (system.json hides the pack from
 * players). They are not part of the Open Legend feats API, so unlike
 * build-feats.mjs nothing is fetched: the source files ARE the feats, in the
 * same shape that script writes (see its header for the fields).
 *
 * A new feat needs a unique 16-character `_id`, also used in its file name
 * (<Name>_<id>.json). Its mechanics, if any, are keyed off its name in
 * module/config/feat.mjs and module/config/resistance.mjs.
 *
 * A ClassicLevel compendium stores an item and its embedded effects as SEPARATE
 * keys (see build-effects.mjs); feats rarely carry effects, but one that does is
 * written the same way.
 *
 * Foundry must be CLOSED if it already has this pack loaded (LevelDB holds an
 * exclusive lock).
 *
 * Usage:  node scripts/build-gm-feats.mjs
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
const { ClassicLevel } = await import(process.env.CLASSIC_LEVEL_PATH ?? "classic-level");

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SYSTEM_ROOT = path.resolve(__dirname, "..");
const PACK = "gm-feats";
const SOURCE_DIR = path.join(SYSTEM_ROOT, "packs", "_source", PACK);
const PACK_DIR = path.join(SYSTEM_ROOT, "packs", PACK);

async function main() {
  const files = fs.readdirSync(SOURCE_DIR).filter(f => f.endsWith(".json")).sort();
  if ( !files.length ) throw new Error(`No source feats in ${SOURCE_DIR}`);
  console.log(`[${PACK}] Building ${files.length} feat(s) from _source/${PACK} ...`);

  const docs = files.map(file => JSON.parse(fs.readFileSync(path.join(SOURCE_DIR, file), "utf8")));
  const ids = new Set();
  for ( const doc of docs ) {
    if ( !/^[A-Za-z0-9]{16}$/.test(doc._id ?? "") ) throw new Error(`${doc.name}: _id must be 16 alphanumeric characters`);
    if ( ids.has(doc._id) ) throw new Error(`${doc.name}: duplicate _id ${doc._id}`);
    if ( doc.type !== "feat" ) throw new Error(`${doc.name}: type must be "feat"`);
    ids.add(doc._id);
  }

  fs.rmSync(PACK_DIR, { recursive: true, force: true });
  fs.mkdirSync(PACK_DIR, { recursive: true });

  const db = new ClassicLevel(PACK_DIR, { valueEncoding: "json" });
  await db.open();
  const batch = db.batch();
  for ( const doc of docs ) {
    const effects = Array.isArray(doc.effects) ? doc.effects : [];
    batch.put(`!items!${doc._id}`, { ...doc, effects: effects.map(e => e._id) });
    for ( const ae of effects ) batch.put(`!items.effects!${doc._id}.${ae._id}`, ae);
    console.log(`  + ${doc.name}  tiers:${doc.system.maxTier}  choice:${doc.system.choice?.type || "-"}`);
  }
  await batch.write();
  await db.close();

  console.log(`\n[${PACK}] Wrote ${docs.length} feat(s) to packs/${PACK}.`);
}

main().catch(err => { console.error("GM feats pack build failed:", err); process.exit(1); });
