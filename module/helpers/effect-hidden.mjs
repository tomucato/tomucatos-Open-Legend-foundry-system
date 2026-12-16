/**
 * Hidden Active Effects: the part that needs no Foundry, so it can be run
 * outside it (the world migration, and whatever puts an effect on a character).
 *
 * Up to 1.2.0 an effect's sheet had Foundry's "Show Icon?" dropdown (Never / If
 * Temporary / Always). Since 1.3.0 it has a Hidden tick box in its place:
 * `flags.openlegend.hidden`, with the players a hidden effect still shows to in
 * `flags.openlegend.visibleTo` (see OpenLegendActiveEffect#isHidden).
 *
 * "Never" is the one choice of the dropdown that the tick box replaces: an
 * effect whose icon nobody was shown, which is what a GM's marker was given.
 * Stored data that still says Never is therefore read, and rewritten, as
 * Hidden. "If Temporary" and "Always" say WHEN the icon of an effect everybody
 * sees is drawn, which nothing replaced: they are left as they are.
 */

/** CONST.ACTIVE_EFFECT_SHOW_ICON, for use without Foundry. */
const SHOW_ICON = { NEVER: 0, ALWAYS: 2 };

/**
 * What an effect saved with "Show Icon?: Never" is to be stored as, or null when
 * its data does not say Never (there is nothing to change).
 *
 * Hidden is ticked, unless it was already decided for the effect on its sheet
 * (the flag is stored, ticked or not): then that stands, and only the leftover
 * Never is retired, so the flag alone says who sees the effect.
 * @param {object} data  Stored effect data (a document's source, or plain data).
 * @returns {{showIcon: number, hidden: boolean, visibleTo: string[]}|null}
 */
export function hiddenFromShowIcon(data) {
  if ( !data || (typeof data !== "object") || (data.showIcon !== SHOW_ICON.NEVER) ) return null;
  const fl = data.flags?.openlegend ?? {};
  const decided = (fl.hidden !== undefined) && (fl.hidden !== null);
  return {
    showIcon: SHOW_ICON.ALWAYS,
    hidden: decided ? !!fl.hidden : true,
    visibleTo: Array.isArray(fl.visibleTo) ? [...fl.visibleTo] : []
  };
}

/**
 * Rewrite plain effect data that says "Show Icon?: Never" as Hidden, in place
 * (see hiddenFromShowIcon). For the creation data of an effect about to be put
 * on a character: its source may be one no migration reaches (a locked or a
 * module's compendium).
 * @param {object} data  Mutated.
 * @returns {boolean}    Whether anything was changed.
 */
export function normalizeHidden(data) {
  const next = hiddenFromShowIcon(data);
  if ( !next ) return false;
  data.showIcon = next.showIcon;
  data.flags = {
    ...data.flags,
    openlegend: { ...data.flags?.openlegend, hidden: next.hidden, visibleTo: next.visibleTo }
  };
  return true;
}

/**
 * Serialized effect data brought up to date, as a copy, or null when it already
 * is (see hiddenFromShowIcon). The data handed in is not touched.
 * @param {object} data
 * @returns {object|null}
 */
export function migrateHiddenEffect(data) {
  if ( !hiddenFromShowIcon(data) ) return null;
  const copy = { ...data };
  normalizeHidden(copy);
  return copy;
}
