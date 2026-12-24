/**
 * What a row of the party sheet and of the encounter sheet says of an actor: HP,
 * defenses, the attributes above 0 and the banes and boons it is under. Drawn by
 * templates/actor/parts/row-stats.hbs.
 */
import { effectiveDefense } from "../dialogs/take-attack.mjs";
import { effectLevel } from "./effect-prompts.mjs";

const DEFENSES = { guard: "Guard", toughness: "Toughness", resolve: "Resolve" };

export const ACTOR_TYPE_LABELS = {
  character: "Character", npc: "NPC", boss: "Boss", companion: "Companion", minion: "Minion"
};

/** The HP bar of a row: how many hit points of how many, and how far that fills it. */
export function hpBar(value, max, lethal = 0) {
  return { value, max, lethal, percent: max > 0 ? Math.max(0, Math.min(100, Math.round((value / max) * 100))) : 0 };
}

/**
 * HP, defenses, attributes and conditions of an actor.
 * @param {Actor} actor
 * @param {(field: "hp"|"defenses"|"attributes"|"effects") => boolean} [sees]
 *   Whether the user is shown a part; one that is refused is null.
 * @returns {{hp: object|null, defenses: object[]|null, attributes: object[]|null, effects: object[]|null}}
 */
export function actorStats(actor, sees = () => true) {
  const sys = actor.system;
  const row = { hp: null, defenses: null, attributes: null, effects: null };
  if ( sees("hp") ) {
    row.hp = hpBar(Number(sys.health?.value) || 0, Number(sys.health?.max) || 0, Number(sys.health?.lethal) || 0);
  }
  if ( sees("defenses") ) {
    row.defenses = Object.entries(DEFENSES).map(([key, label]) => ({
      label, value: effectiveDefense(actor, key), immune: !!sys.defenseImmune?.[key]
    }));
  }
  if ( sees("attributes") ) {
    row.attributes = Object.entries(CONFIG.OPENLEGEND.categories).flatMap(([category, { attributes }]) =>
      attributes.map(key => ({
        category, label: CONFIG.OPENLEGEND.attributeLabels[key] ?? key,
        value: Number(sys.attributes?.[key]?.value) || 0
      }))
    ).filter(attribute => attribute.value > 0)
      .sort((a, b) => (b.value - a.value) || a.label.localeCompare(b.label));
  }
  if ( sees("effects") ) {
    row.effects = actor.effects.contents.flatMap(effect => {
      const flags = effect.flags?.openlegend ?? {};
      const name = flags.fromBane || flags.fromBoon;
      if ( !name || effect.disabled || !(effect.canBeSeenBy?.(game.user) ?? true) ) return [];
      return [{ name, img: effect.img, kind: flags.fromBane ? "bane" : "boon", level: effectLevel(effect) }];
    }).sort((a, b) => a.kind.localeCompare(b.kind) || a.name.localeCompare(b.name));
  }
  return row;
}
