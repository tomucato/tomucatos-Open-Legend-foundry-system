/**
 * Miss options — the optional combat rule that, when an attack misses, offers a
 * choice on the chat card: deal 3 damage, inflict a bane of power level 3 or
 * less, or move 10' without provoking opportunity attacks.
 *
 * Whether an actor's missed attacks offer the choices is decided in this order:
 *   1. the actor's own override, `flags.openlegend.missOptions` ("on" / "off"),
 *      set in its "Configure OPL" dialog (module/dialogs/actor-config.mjs);
 *   2. otherwise the default for its type: NPCs and bosses never offer them
 *      (the choice is a player-facing one), everything else follows the world
 *      setting "Miss Options in Combat".
 *
 * This module deliberately imports nothing, so the pure helpers can be run
 * outside Foundry.
 */

const SYSTEM_ID = "tomucatos-open-legend-rpg-system";

/** World setting: the table-wide switch. */
export const MISS_OPTIONS_SETTING = "missOptions";

/** "on" / "off", or "" for anything else (follow the default). */
export function normalizeMissOverride(value) {
  return ((value === "on") || (value === "off")) ? value : "";
}

/** The actor's own override ("on" / "off"), or "" when it follows the default. */
export function missOptionsOverride(actor) {
  return normalizeMissOverride(actor?.flags?.openlegend?.missOptions);
}

/** What an actor without an override gets. */
export function missOptionsDefault(actor) {
  if ( (actor?.type === "npc") || (actor?.type === "boss") ) return false;
  return !!game.settings.get(SYSTEM_ID, MISS_OPTIONS_SETTING);
}

/** Whether this actor's missed attacks offer the miss choices. */
export function missOptionsEnabled(actor) {
  const override = missOptionsOverride(actor);
  return override ? (override === "on") : missOptionsDefault(actor);
}
