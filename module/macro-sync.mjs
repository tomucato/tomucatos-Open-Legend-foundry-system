/**
 * Keep world copies of the system's macros up to date.
 *
 * A macro imported from the system's "macros" compendium (or dragged from it onto
 * a hotbar) becomes an independent world Macro: it keeps the script it was copied
 * with, so a system update that changes the compendium macro never reaches it.
 * On world load the GM's client rewrites each such copy's script from the
 * compendium. Only the script is replaced; a copy's name, image, folder,
 * ownership and hotbar slot are left alone.
 */

const SYSTEM_ID = "tomucatos-open-legend-rpg-system";

/** World setting: whether world copies of system macros follow the compendium. */
const SYNC_SETTING = "syncSystemMacros";

/** Register the "Keep System Macros Up To Date" world setting. */
export function registerMacroSyncSetting() {
  game.settings.register(SYSTEM_ID, SYNC_SETTING, {
    name: "Keep System Macros Up To Date",
    hint: "When the world loads, update macros that were imported from the system's Macros compendium (in the Macro directory or on a hotbar) to the compendium's current script. Turn this off if you edit those macros yourself: an edited copy is overwritten.",
    scope: "world",
    config: true,
    type: Boolean,
    default: true
  });
}

/** A script's first line, the header comment naming a system macro. */
const header = command => String(command ?? "").split("\n")[0].trim();

/**
 * The compendium macro a world macro was copied from, or null.
 * An import records its source uuid; the package part is ignored, so a copy
 * made before the system was renamed still matches. A hotbar drop records no
 * source, so it is matched by name plus the script's header comment.
 * @param {Macro} macro
 * @param {Macro[]} sources  The compendium's macros.
 * @returns {Macro|null}
 */
function sourceOf(macro, sources) {
  const uuid = String(macro._stats?.compendiumSource ?? macro.flags?.core?.sourceId ?? "");
  const match = /^Compendium\.[^.]+\.macros\.(?:Macro\.)?([^.]+)$/.exec(uuid);
  if ( match ) return sources.find(s => s.id === match[1]) ?? null;
  if ( uuid ) return null;   // copied from somewhere else
  const head = header(macro.command);
  if ( !head.startsWith("//") ) return null;
  return sources.find(s => (s.name === macro.name) && (header(s.command) === head)) ?? null;
}

/**
 * Update every world copy of a system macro whose script differs from the
 * compendium's. Runs on the active GM's client only.
 * @returns {Promise<number>}  How many macros were updated.
 */
export async function syncSystemMacros() {
  const activeGM = game.users.activeGM ?? game.users.find(u => u.isGM && u.active);
  if ( !game.user.isGM || (activeGM && (activeGM.id !== game.user.id)) ) return 0;
  if ( !game.settings.get(SYSTEM_ID, SYNC_SETTING) ) return 0;
  const pack = game.packs.get(`${game.system.id}.macros`);
  if ( !pack ) return 0;
  const sources = await pack.getDocuments();

  const updates = [];
  const names = [];
  for ( const macro of game.macros ) {
    const source = sourceOf(macro, sources);
    if ( !source || (macro.command === source.command) ) continue;
    updates.push({ _id: macro.id, command: source.command });
    names.push(macro.name);
  }
  if ( !updates.length ) return 0;
  await Macro.implementation.updateDocuments(updates);
  ui.notifications?.info(`Updated ${updates.length} system macro${updates.length === 1 ? "" : "s"} to the latest version: ${[...new Set(names)].join(", ")}.`);
  return updates.length;
}
