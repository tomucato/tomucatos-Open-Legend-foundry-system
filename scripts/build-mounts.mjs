#!/usr/bin/env node
/**
 * Build the "mounts" compendium pack from the Open Legend "Mounts & Vehicles"
 * examples table (https://openlegendrpg.com/core-rules/special-equipment).
 *
 * The table is static structured data, so it is encoded inline below (like
 * build-armor.mjs). Each row becomes a "mount" Actor; a row naming several
 * mechanically-equivalent mounts ("Velociraptor, Dire Wolf") yields one actor
 * per name. A row's feat is embedded as an owned feat Item, copied from the
 * feats pack source (packs/_source/feats) with its tier and choice filled in.
 *
 * Writes a ClassicLevel (LevelDB) pack at packs/mounts — the exact format Foundry
 * reads — plus a human-readable copy of each document in packs/_source/mounts.
 *
 * classic-level isn't a dependency of this repo, so we import the copy bundled
 * with the local Foundry install.
 *
 * Usage:  CLASSIC_LEVEL_PATH=<foundry>/node_modules/classic-level/index.js node scripts/build-mounts.mjs
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { packIds, reportChangedIds } from "./lib/pack-ids.mjs";
const { ClassicLevel } = await import(process.env.CLASSIC_LEVEL_PATH ?? "classic-level");

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SYSTEM_ROOT = path.resolve(__dirname, "..");
const SYSTEM_ID = "tomucatos-open-legend-rpg-system";
const PACK = "mounts";
/** The ids the entries have now: an entry keeps its id when it is rebuilt. */
const IDS = packIds(PACK);
const FEATS_SOURCE = path.join(SYSTEM_ROOT, "packs", "_source", "feats");

/** Resolve "Immune" in the table: stored as defenseImmune.<key> = true. */
const IMMUNE = "immune";

/**
 * The Open Legend Mounts & Vehicles examples table.
 *   speed       feet per move action; `mode` is the movement medium (ground / flying / swimming)
 *   props       mount properties (omitted ones keep their defaults: off / Independent 0 / Multi-Pilot 1)
 *   attributes  attribute scores
 *   feat        { base: feat name in the feats pack (without the tier range), tier, choice }
 *   defenses    [guard, toughness, resolve] — a number or IMMUNE
 */
const MOUNT_TABLE = [
  {
    examples: ["All-Terrain Vehicle"], wealthLevel: 2, speed: 80, mode: "ground",
    attributes: { agility: 4 }, hp: 20, dt: 2, defenses: [14, 14, IMMUNE], img: "icons/svg/clockwork.svg"
  },
  {
    examples: ["Battle Cruiser"], wealthLevel: 9, speed: 1000, mode: "flying",
    props: { fasterThanLight: true, guidedWeapons: true, targetedWeapons: true, independent: 2, multiPilot: 4 },
    attributes: { energy: 7 },
    feat: { base: "Multi-Target Attack Specialist", tier: 5, choice: "Area" },
    hp: 50, dt: 5, defenses: [25, 18, IMMUNE], img: "icons/svg/clockwork.svg"
  },
  {
    examples: ["Drake"], wealthLevel: 5, speed: 50, mode: "flying",
    props: { independent: 1 },
    attributes: { energy: 6 },
    feat: { base: "Multi-Target Attack Specialist", tier: 3, choice: "Area" },
    hp: 38, dt: 1, defenses: [20, 18, 15], img: "icons/svg/wing.svg"
  },
  {
    examples: ["Fighter Ship"], wealthLevel: 5, speed: 2000, mode: "flying",
    props: { fasterThanLight: true, guidedWeapons: true, targetedWeapons: true, multiPilot: 2 },
    attributes: { energy: 6 },
    feat: { base: "Multi-Target Attack Specialist", tier: 3, choice: "Area" },
    hp: 36, dt: 4, defenses: [22, 15, IMMUNE], img: "icons/svg/clockwork.svg"
  },
  {
    examples: ["Hydropod"], wealthLevel: 4, speed: 50, mode: "swimming",
    props: { targetedWeapons: true, guidedWeapons: true, multiPilot: 2 },
    attributes: { agility: 5, energy: 4 },
    feat: { base: "Multi-Target Attack Specialist", tier: 2, choice: "Area" },
    hp: 20, dt: 3, defenses: [20, 17, IMMUNE], img: "icons/svg/anchor.svg"
  },
  {
    examples: ["Galleon"], wealthLevel: 6, speed: 70, mode: "swimming",
    props: { targetedWeapons: true, multiPilot: 10 },
    attributes: { agility: 6 },
    feat: { base: "Multi-Target Attack Specialist", tier: 3, choice: "Area" },
    hp: 30, dt: 5, defenses: [19, 15, IMMUNE], img: "icons/svg/anchor.svg"
  },
  {
    examples: ["Griffin"], wealthLevel: 4, speed: 50, mode: "flying",
    props: { independent: 1 },
    attributes: { might: 5 },
    feat: { base: "Bane Focus", tier: 1, choice: "Immobile" },
    hp: 34, dt: 1, defenses: [19, 16, 13], img: "icons/svg/wing.svg"
  },
  {
    examples: ["Horse"], wealthLevel: 3, speed: 40, mode: "ground",
    attributes: { might: 4 }, hp: 28, dt: 1, defenses: [15, 15, 10], img: "icons/svg/pawprint.svg"
  },
  {
    examples: ["Mech Unit"], wealthLevel: 4, speed: 40, mode: "ground",
    props: { guidedWeapons: true, targetedWeapons: true },
    attributes: { energy: 5, agility: 6 },
    feat: { base: "Multi-Target Attack Specialist", tier: 2, choice: "Area" },
    hp: 22, dt: 3, defenses: [22, 20, IMMUNE], img: "icons/svg/clockwork.svg"
  },
  {
    examples: ["Phoenix"], wealthLevel: 5, speed: 50, mode: "flying",
    attributes: { energy: 7 },
    feat: { base: "Attack Specialization", tier: 2, choice: "Fire" },
    hp: 32, dt: 1, defenses: [20, 16, 19], img: "icons/svg/wing.svg"
  },
  {
    examples: ["Pegasus"], wealthLevel: 4, speed: 50, mode: "flying",
    attributes: { might: 4, creation: 4 },
    feat: { base: "Boon Focus", tier: 1, choice: "Heal" },
    hp: 28, dt: 1, defenses: [18, 17, 17], img: "icons/svg/wing.svg"
  },
  {
    examples: ["Velociraptor", "Dire Wolf"], wealthLevel: 3, speed: 40, mode: "ground",
    attributes: { agility: 5, perception: 5 },
    feat: { base: "Bane Focus", tier: 1, choice: "Knockdown" },
    hp: 24, dt: 1, defenses: [17, 14, 15], img: "icons/svg/pawprint.svg"
  },
  {
    examples: ["T-Rex"], wealthLevel: 5, speed: 50, mode: "ground",
    props: { independent: 1 },
    attributes: { might: 6 },
    feat: { base: "Attack Specialization", tier: 2, choice: "Bite" },
    hp: 38, dt: 1, defenses: [20, 15, 15], img: "icons/svg/pawprint.svg"
  },
  {
    examples: ["Giant Scorpion"], wealthLevel: 4, speed: 35, mode: "ground",
    props: { independent: 1 },
    attributes: { agility: 5, perception: 5 },
    feat: { base: "Bane Focus", tier: 1, choice: "Persistent Damage" },
    hp: 20, dt: 2, defenses: [15, 15, 18], img: "icons/svg/pawprint.svg"
  }
];

const ATTRIBUTES = [
  "agility", "fortitude", "might", "deception", "persuasion", "presence",
  "learning", "logic", "perception", "will", "alteration", "creation", "energy",
  "entropy", "influence", "movement", "prescience", "protection"
];
const ROMAN = ["", "I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX"];
const cap = s => s[0].toUpperCase() + s.slice(1);

/**
 * Deterministic 16-char alphanumeric id derived from a string, so re-running the
 * build updates the same documents instead of creating duplicates.
 * (Identical to import-content.mjs#stableId.)
 */
function stableId(str) {
  const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
  let seed = 0x811c9dc5;
  for ( let i = 0; i < str.length; i++ ) {
    seed ^= str.charCodeAt(i);
    seed = Math.imul(seed, 0x01000193) >>> 0;
  }
  const out = [];
  let h = seed;
  for ( let i = 0; i < 16; i++ ) {
    h = (h ^ (i + 1)) >>> 0;
    h = Math.imul(h, 0x01000193) >>> 0;
    h = (h ^ (h >>> 15)) >>> 0; h = Math.imul(h, 0x2c1b3c6d) >>> 0;
    h = (h ^ (h >>> 12)) >>> 0; h = Math.imul(h, 0x297a2d39) >>> 0;
    h = (h ^ (h >>> 15)) >>> 0;
    out.push(chars[h % chars.length]);
  }
  return out.join("");
}

/** Feats pack source documents, keyed by name without the "(I - V)" tier range. */
function loadFeats() {
  const feats = new Map();
  for ( const file of fs.readdirSync(FEATS_SOURCE) ) {
    if ( !file.endsWith(".json") ) continue;
    const doc = JSON.parse(fs.readFileSync(path.join(FEATS_SOURCE, file), "utf8"));
    feats.set(doc.name.replace(/\s*\([IVX]+\s*-\s*[IVX]+\)\s*$/, ""), doc);
  }
  return feats;
}

/** An owned copy of a pack feat, with the row's tier and choice applied. */
function makeFeat(feats, actorId, spec) {
  const source = feats.get(spec.base);
  if ( !source ) throw new Error(`Feat "${spec.base}" not found in ${FEATS_SOURCE}`);
  if ( spec.tier > source.system.maxTier ) throw new Error(`${spec.base}: tier ${spec.tier} exceeds max ${source.system.maxTier}`);
  const doc = structuredClone(source);
  const base = doc.system.baseName || doc.name;
  doc._id = stableId(`mount-feat:${actorId}:${spec.base}:${spec.choice}`);
  // Same decoration the system gives an owned choice-feat ("Bane Focus — Slowed").
  doc.name = `${base} — ${spec.choice}`;
  doc.system.baseName = base;
  doc.system.purchasedTier = spec.tier;
  doc.system.choice.value = spec.choice;
  doc._stats = { ...doc._stats, compendiumSource: `Compendium.${SYSTEM_ID}.feats.Item.${source._id}` };
  return doc;
}

function featLabel(spec) {
  return `${spec.base} ${ROMAN[spec.tier]} (${spec.choice})`;
}

function describe(row) {
  const p = row.props ?? {};
  const props = [
    p.fasterThanLight && "Faster than Light",
    p.guidedWeapons && "Guided Weapons",
    p.targetedWeapons && "Targeted Weapons",
    p.independent && `Independent ${p.independent}`,
    (p.multiPilot > 1) && `Multi-Pilot ${p.multiPilot}`
  ].filter(Boolean);
  const attrs = Object.entries(row.attributes).map(([k, v]) => `${cap(k)} ${v}`);
  const [g, t, r] = row.defenses.map(d => (d === IMMUNE) ? "Immune" : d);
  const speed = `${row.speed.toLocaleString("en-US")}'${row.mode === "ground" ? "" : ` ${row.mode}`}`;
  const lines = [
    `<strong>Wealth Level:</strong> ${row.wealthLevel}`,
    `<strong>Speed:</strong> ${speed}`,
    props.length && `<strong>Properties:</strong> ${props.join(", ")}`,
    `<strong>Attributes:</strong> ${attrs.join(", ")}`,
    row.feat && `<strong>Feats:</strong> ${featLabel(row.feat)}`,
    `<strong>HP:</strong> ${row.hp} &nbsp; <strong>Damage Threshold:</strong> ${row.dt}`,
    `<strong>Defenses:</strong> Guard ${g}, Toughness ${t}, Resolve ${r}`
  ].filter(Boolean);
  return `<p>Example mount / vehicle from the Open Legend core rules.</p><p>${lines.join("<br>")}</p>`;
}

/** Build one mount Actor document (with its embedded feat) from a name + row. */
function makeMount(name, row, feats) {
  const _id = IDS.get(name) ?? stableId(`mount:${name}`);
  const attributes = {};
  for ( const key of ATTRIBUTES ) attributes[key] = { value: row.attributes[key] ?? 0, label: cap(key) };
  const [guard, toughness, resolve] = row.defenses;
  const num = d => (d === IMMUNE) ? 10 : d;
  return {
    _id,
    name,
    type: "mount",
    img: row.img,
    system: {
      attributes,
      health: { value: row.hp, max: row.hp, lethal: 0 },
      defenses: {
        guard: { value: num(guard) },
        toughness: { value: num(toughness) },
        resolve: { value: num(resolve) }
      },
      speed: { value: row.speed },
      initiative: { value: 0 },
      description: describe(row),
      wealthLevel: row.wealthLevel,
      speedMode: row.mode,
      damage: { level: 0, threshold: row.dt },
      defenseImmune: {
        guard: guard === IMMUNE,
        toughness: toughness === IMMUNE,
        resolve: resolve === IMMUNE
      },
      properties: {
        fasterThanLight: false,
        guidedWeapons: false,
        targetedWeapons: false,
        independent: 0,
        multiPilot: 1,
        ...(row.props ?? {})
      },
      pilots: []
    },
    prototypeToken: { name, actorLink: false, texture: { src: row.img } },
    items: row.feat ? [makeFeat(feats, _id, row.feat)] : [],
    effects: [],
    flags: {},
    _stats: { systemId: SYSTEM_ID }
  };
}

async function main() {
  const feats = loadFeats();
  const docs = [];
  for ( const row of MOUNT_TABLE ) {
    for ( const name of row.examples ) docs.push(makeMount(name, row, feats));
  }
  docs.sort((a, b) => a.name.localeCompare(b.name));
  console.log(`[${PACK}] Building ${docs.length} mounts.`);

  const packDir = path.join(SYSTEM_ROOT, "packs", PACK);
  const sourceDir = path.join(SYSTEM_ROOT, "packs", "_source", PACK);

  fs.rmSync(packDir, { recursive: true, force: true });
  fs.mkdirSync(packDir, { recursive: true });
  fs.rmSync(sourceDir, { recursive: true, force: true });
  fs.mkdirSync(sourceDir, { recursive: true });

  const db = new ClassicLevel(packDir, { valueEncoding: "json" });
  await db.open();
  const batch = db.batch();
  for ( const doc of docs ) {
    // Embedded items live under their own keys; the actor stores only their ids.
    batch.put(`!actors!${doc._id}`, { ...doc, items: doc.items.map(i => i._id) });
    for ( const item of doc.items ) batch.put(`!actors.items!${doc._id}.${item._id}`, item);
    const safe = doc.name.replace(/[^a-z0-9]+/gi, "_");
    fs.writeFileSync(path.join(sourceDir, `${safe}_${doc._id}.json`), JSON.stringify(doc, null, 2));
    console.log(`  + ${doc.name.padEnd(20)} WL ${doc.system.wealthLevel}  ${doc.items.map(i => `${i.name} (tier ${i.system.purchasedTier})`).join(", ")}`);
  }
  await batch.write();
  await db.close();

  console.log(`\n[${PACK}] Wrote ${docs.length} mounts to packs/${PACK}.`);
}

main().then(reportChangedIds).catch(err => {
  console.error("Mounts build failed:", err);
  process.exit(1);
});
