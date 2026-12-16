/**
 * Keeping compendium ids stable.
 *
 * Worlds link to compendium entries by id: an action stores the uuid of the bane
 * or boon it invokes, a weapon those of its banes. An entry rebuilt with another
 * id leaves all of those links dead. Two things prevent it:
 *
 *   packIds(pack)        The ids the entries of a pack have now, by name. A build
 *                        script takes an entry's id from here, and makes one up
 *                        only for an entry that is new.
 *   recordChangedIds()   Compares the ids in packs/_source with those of every
 *                        release and of the last commit. An id that was replaced
 *                        anyway is added to module/config/legacy-ids.mjs, from
 *                        which the system relinks every world (module/relink.mjs),
 *                        and links to it inside packs/_source are corrected.
 */
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const SOURCE = path.join(ROOT, "packs", "_source");
const LEGACY_FILE = path.join(ROOT, "module", "config", "legacy-ids.mjs");
const SYSTEM_ID = JSON.parse(fs.readFileSync(path.join(ROOT, "system.json"), "utf8")).id;

const sourceFiles = pack => fs.existsSync(path.join(SOURCE, pack))
  ? fs.readdirSync(path.join(SOURCE, pack)).filter(f => f.endsWith(".json")).map(f => path.join(SOURCE, pack, f))
  : [];

/**
 * The ids a pack's entries have now. Read it BEFORE emptying packs/_source/<pack>.
 * @param {string} pack
 * @returns {Map<string, string>}  Entry name → id.
 */
export function packIds(pack) {
  return new Map(sourceFiles(pack).map(f => JSON.parse(fs.readFileSync(f, "utf8"))).map(d => [d.name, d._id]));
}

/** Entry file names ("<Name>_<id>.json") of a commit or tag, as [pack, name, id]. */
function entriesAt(ref) {
  const list = execFileSync("git", ["ls-tree", "-r", "-z", "--name-only", ref, "packs/_source"], { cwd: ROOT, encoding: "utf8" });
  return list.split("\0").map(f => /^packs\/_source\/([^/]+)\/(.+)_([A-Za-z0-9]{16})\.json$/.exec(f)).filter(Boolean).map(m => m.slice(1));
}

/**
 * Record every id that was replaced (see the top of this file).
 * @returns {Promise<{added: string[], lost: string[], relinked: number, dead: string[]}>}
 *   `lost`: entries gone under their name too, so nobody can tell what became of
 *   them; `dead`: links inside packs/_source to nothing.
 */
export async function recordChangedIds() {
  const legacy = structuredClone((await import(`${pathToFileURL(LEGACY_FILE).href}?t=${Date.now()}`)).default);
  const packs = fs.readdirSync(SOURCE).filter(p => fs.statSync(path.join(SOURCE, p)).isDirectory());
  const byName = {};   // pack → file-safe name → id
  const names = {};    // pack → id → name
  for ( const pack of packs ) {
    byName[pack] = new Map();
    names[pack] = new Map();
    for ( const file of sourceFiles(pack) ) {
      const doc = JSON.parse(fs.readFileSync(file, "utf8"));
      byName[pack].set(path.basename(file).replace(/_[A-Za-z0-9]{16}\.json$/, ""), doc._id);
      names[pack].set(doc._id, doc.name);
    }
  }

  const tags = execFileSync("git", ["tag", "--list", "v*"], { cwd: ROOT, encoding: "utf8" }).split("\n").filter(Boolean);
  const added = [];
  const lost = new Set();
  const replaced = {};
  for ( const ref of [...tags, "HEAD"] ) {
    for ( const [pack, name, id] of entriesAt(ref) ) {
      if ( names[pack]?.has(id) || legacy[pack]?.[id] ) continue;
      const now = byName[pack]?.get(name);
      if ( !now ) { lost.add(`${pack}: ${name} (${id})`); continue; }
      (legacy[pack] ??= {})[id] = now;
      added.push(`${pack}: ${name} ${id} -> ${now}`);
      (replaced[pack] ??= {})[id] = now;
    }
  }
  for ( const pack of Object.keys(legacy) ) {
    for ( const [id, target] of Object.entries(legacy[pack]) ) {
      if ( names[pack]?.has(id) ) delete legacy[pack][id];                     // in use again
      else if ( replaced[pack]?.[target] ) legacy[pack][id] = replaced[pack][target];   // replaced twice
      else if ( !names[pack]?.has(target) ) lost.add(`${pack}: ${target} (target of ${id})`);
    }
  }

  // Links between the packs' own entries (a weapon's banes).
  let relinked = 0;
  const dead = new Set();
  for ( const pack of packs ) {
    for ( const file of sourceFiles(pack) ) {
      const text = fs.readFileSync(file, "utf8");
      const next = text.replace(new RegExp(`(Compendium\\.${SYSTEM_ID}\\.([\\w-]+)\\.(?:Item\\.)?)([A-Za-z0-9]{16})`, "g"), (link, start, to, id) => {
        if ( names[to]?.has(id) ) return link;
        const now = legacy[to]?.[id];
        if ( now ) { relinked++; return start + now; }
        dead.add(`${path.relative(ROOT, file)}: ${link}`);
        return link;
      });
      if ( next !== text ) fs.writeFileSync(file, next);
    }
  }

  writeLegacy(legacy, names);
  return { added, lost: [...lost], relinked, dead: [...dead] };
}

function writeLegacy(legacy, names) {
  const out = [
    "/**",
    " * Ids that compendium entries of this system had in earlier versions, per pack:",
    " * old id → the id the same entry has now. Read by module/relink.mjs, which points",
    " * the links of every world at the entries' present ids.",
    " *",
    " * Written by scripts/relink-pack-ids.mjs (every build script runs it too). Entries",
    " * are only ever added: a world may be updated from any earlier version.",
    " */",
    "export default {"
  ];
  const packs = Object.keys(legacy).filter(p => Object.keys(legacy[p]).length).sort();
  packs.forEach((pack, i) => {
    out.push(`  ${JSON.stringify(pack)}: {`);
    const rows = Object.entries(legacy[pack])
      .sort((a, b) => String(names[pack]?.get(a[1])).localeCompare(String(names[pack]?.get(b[1]))) || a[0].localeCompare(b[0]));
    rows.forEach(([from, to], j) => out.push(`    "${from}": "${to}"${j < rows.length - 1 ? "," : ""} // ${names[pack]?.get(to) ?? "?"}`));
    out.push(`  }${i < packs.length - 1 ? "," : ""}`);
  });
  out.push("};", "");
  fs.writeFileSync(LEGACY_FILE, out.join("\n"));
}

/** Run {@link recordChangedIds} and say what it found. */
export async function reportChangedIds() {
  if ( !fs.existsSync(path.join(ROOT, ".git")) ) {
    console.log("\n[ids] Not a git checkout: the ids of earlier versions were not compared.");
    return true;
  }
  const { added, lost, relinked, dead } = await recordChangedIds();
  if ( added.length ) console.log(`\n[ids] ${added.length} entries got a new id; worlds will be relinked:\n  ${added.join("\n  ")}`);
  if ( relinked ) console.log(`\n[ids] Corrected ${relinked} links inside packs/_source. Rebuild the packs of the files that changed.`);
  if ( lost.length ) console.warn(`\n[ids] ! Gone, or renamed AND given a new id (then add it to module/config/legacy-ids.mjs by hand):\n  ${lost.join("\n  ")}`);
  if ( dead.length ) console.warn(`\n[ids] ! Links to nothing:\n  ${dead.join("\n  ")}`);
  if ( !added.length && !relinked && !lost.length && !dead.length ) console.log("\n[ids] No compendium id has changed.");
  return !lost.length && !dead.length;
}
