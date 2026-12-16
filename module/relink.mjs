/**
 * Links to compendium entries that were given another id.
 *
 * Actions, weapons, feats and effects keep the uuid of the bane, boon or feat
 * they refer to. When a compendium is rebuilt and an entry gets another id, those
 * uuids point at nothing. `config/legacy-ids.mjs` lists every id an entry ever
 * had, and is used in two ways:
 *
 *   Redirects   Foundry is told about every old id (CONFIG.compendium.uuidRedirects),
 *               so an old link opens the right entry wherever it is: in a locked
 *               compendium, a journal, a chat card, an actor imported later.
 *   Relinking   The links stored in the world are rewritten to the present ids,
 *               on the first GM login after ids were added to the list.
 *
 * Both go by id alone. The name stored beside a link is never looked at, so
 * renaming an entry or an action changes nothing.
 *
 * The system had two other ids of its own before this one; the links of a world
 * brought over from them are covered as well.
 */
import LEGACY_IDS from "./config/legacy-ids.mjs";

const SETTING = "relinkedIds";

/** The system's earlier package ids. */
const FORMER_SYSTEM_IDS = ["openlegend", "openLegendUnofficial"];

/** How many old ids are known: it grows with every id that is replaced. */
const KNOWN_IDS = Object.values(LEGACY_IDS).reduce((n, ids) => n + Object.keys(ids).length, 0);

/** Call in the `init` hook: Foundry reads the redirects once, before `ready`. */
export function registerRelinking(systemId) {
  game.settings.register(systemId, SETTING, {
    name: "Relinked Compendium Ids",
    scope: "world",
    config: false,
    type: Number,
    default: 0
  });

  const redirects = CONFIG.compendium?.uuidRedirects;
  if ( !redirects ) return;   // Foundry 11: only the links stored in the world are covered
  // Everything else of the compendiums of "Open Legend Unofficial" is here under the same id.
  redirects["Compendium.openLegendUnofficial"] ??= `Compendium.${systemId}`;
  for ( const [pack, ids] of Object.entries(LEGACY_IDS) ) {
    for ( const [from, to] of Object.entries(ids) ) {
      for ( const scope of [systemId, ...FORMER_SYSTEM_IDS] ) {
        redirects[`Compendium.${scope}.${pack}.Item.${from}`] = `Compendium.${systemId}.${pack}.Item.${to}`;
      }
    }
  }
}

/**
 * A copy of `data` in which every outdated link is up to date, or `data` itself
 * when there is none. `_stats` is left alone: it is Foundry's own record.
 * @param {*} data  Serialized document data, or any part of it.
 * @param {string} systemId
 * @param {(pack: string, id: string) => boolean} exists  Whether a compendium of
 *   the system has an entry.
 */
export function relinkData(data, systemId, exists) {
  if ( typeof data === "string" ) {
    if ( !data.includes("Compendium.") ) return data;
    return data.replace(/Compendium\.([\w-]+)\.([\w-]+)\.(?:Item\.)?([A-Za-z0-9]{16})(?![A-Za-z0-9])/g, (link, scope, pack, id) => {
      if ( (scope !== systemId) && !FORMER_SYSTEM_IDS.includes(scope) ) return link;
      const now = LEGACY_IDS[pack]?.[id] ?? (((scope !== systemId) && exists(pack, id)) ? id : null);
      return now ? `Compendium.${systemId}.${pack}.Item.${now}` : link;
    });
  }
  if ( !data || (typeof data !== "object") ) return data;
  let changed = false;
  const next = Array.isArray(data) ? [] : {};
  for ( const key of Object.keys(data) ) {
    next[key] = (key === "_stats") ? data[key] : relinkData(data[key], systemId, exists);
    if ( next[key] !== data[key] ) changed = true;
  }
  return changed ? next : data;
}

/**
 * Rewrite the outdated links of every item, actor (with its items, effects and
 * stored alternate forms) and unlinked token in the world, and of the world's own
 * unlocked Item and Actor compendiums. Safe to run again at any time.
 * @param {string} systemId
 * @returns {Promise<number>}  How many items, effects and actors were updated.
 */
export async function relinkWorld(systemId) {
  const exists = (pack, id) => !!game.packs.get(`${systemId}.${pack}`)?.index.has(id);

  /** The update of one document's own data, or null. Only what changed is in it. */
  const updateOf = doc => {
    const source = doc.toObject();
    const update = {};
    for ( const root of ["system", "flags"] ) {
      for ( const [key, value] of Object.entries(source[root] ?? {}) ) {
        const next = relinkData(value, systemId, exists);
        if ( next !== value ) update[`${root}.${key}`] = next;
      }
    }
    return foundry.utils.isEmpty(update) ? null : update;
  };

  const embedded = async (parent, type, docs) => {
    const updates = [...docs].map(doc => {
      const update = updateOf(doc);
      return update ? { _id: doc.id, ...update } : null;
    }).filter(Boolean);
    if ( updates.length ) await parent.updateEmbeddedDocuments(type, updates, { openlegendMigration: true });
    return updates.length;
  };

  const relink = async doc => {
    let count = 0;
    const update = updateOf(doc);
    if ( update ) {
      await doc.update(update);
      count++;
    }
    count += await embedded(doc, "ActiveEffect", doc.effects ?? []);
    if ( doc.documentName === "Actor" ) {
      count += await embedded(doc, "Item", doc.items);
      for ( const item of doc.items ) count += await embedded(item, "ActiveEffect", item.effects ?? []);
    }
    return count;
  };

  let count = 0;
  const attempt = async (label, fn) => {
    try { count += await fn(); }
    catch ( err ) { console.error(`OpenLegend | Could not relink ${label}:`, err); }
  };
  for ( const item of game.items ) await attempt(`item ${item.name}`, () => relink(item));
  for ( const actor of game.actors ) await attempt(`actor ${actor.name}`, () => relink(actor));
  // After the actors: an unlinked token shows its actor's items, which are current
  // by now, so only what the token holds of its own is written to it.
  for ( const scene of game.scenes ) {
    for ( const token of scene.tokens ) {
      if ( token.actorLink || !token.actor ) continue;
      await attempt(`token ${token.name} (${scene.name})`, () => relink(token.actor));
    }
  }
  for ( const pack of game.packs ) {
    if ( (pack.metadata.packageType !== "world") || !["Item", "Actor"].includes(pack.documentName) || pack.locked ) continue;
    await attempt(`compendium ${pack.collection}`, async () => {
      let updated = 0;
      for ( const doc of await pack.getDocuments() ) updated += await relink(doc);
      return updated;
    });
  }
  return count;
}

/**
 * Relink the world if ids were replaced since the last time. Only the active GM
 * does it, so two connected GMs never write at once.
 * @param {string} systemId
 */
export async function relinkWorldIfNeeded(systemId) {
  if ( !game.users?.activeGM?.isSelf ) return;
  if ( Number(game.settings.get(systemId, SETTING)) === KNOWN_IDS ) return;
  const count = await relinkWorld(systemId);
  await game.settings.set(systemId, SETTING, KNOWN_IDS);
  console.log(`OpenLegend | ${count} document${count === 1 ? "" : "s"} relinked to the compendiums' present ids.`);
  if ( count ) {
    ui.notifications?.info(`Open Legend: updated the outdated compendium links of ${count} item${count === 1 ? "" : "s"}, effect${count === 1 ? "" : "s"} or actor${count === 1 ? "" : "s"}.`);
  }
}
