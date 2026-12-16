/**
 * "Configure OPL": the Open Legend settings of ONE actor, opened from the actor
 * sheet's header menu (⋮ → Configure OPL). It holds the settings that belong to
 * an actor but are changed too rarely to earn a place on the sheet itself.
 *
 * Adding a setting means adding an entry to ACTOR_CONFIG_FIELDS and nothing
 * else: the dialog draws a row for every entry that applies to the actor, and
 * Save writes every changed value to its `path` in a single update. The header
 * menu entry itself only shows on sheets whose actor has at least one setting.
 */
import { searchableSelect } from "../helpers/searchable-select.mjs";
import { missOptionsOverride, missOptionsDefault, normalizeMissOverride } from "../miss-options.mjs";
import { OpenLegendDialog } from "../helpers/dialog.mjs";

const escape = text => foundry.utils.escapeHTML?.(String(text ?? "")) ?? String(text ?? "");

/** What a setting's hint calls the actor: "this boss's attack…". */
const ACTOR_NOUNS = { npc: "NPC", boss: "boss", minion: "minion", mount: "mount", companion: "companion" };
const nounOf = actor => ACTOR_NOUNS[actor?.type] ?? "character";

/**
 * One setting of the dialog. Every setting is a choice from a list, drawn as a
 * searchable box.
 * @typedef {object} ActorConfigField
 * @property {string} id      Unique among the fields; the form field's name.
 * @property {string} path    Where the value is stored on the actor.
 * @property {string} label
 * @property {(actor: Actor) => string} value
 *   The value stored now.
 * @property {(actor: Actor) => Record<string, string>} choices
 *   What can be picked: stored value → label.
 * @property {(actor: Actor) => boolean} [applies]
 *   Which actors have the setting; every actor when left out.
 * @property {(actor: Actor) => string} [hint]
 *   Plain text shown under the field.
 * @property {(value: string) => string} [clean]
 *   Tidies what the form returned before it is compared and stored.
 */

/** @type {ActorConfigField[]} */
export const ACTOR_CONFIG_FIELDS = [
  {
    // Whether this actor's missed attacks offer the miss choices on the chat
    // card. "" follows the default: the world setting, or off for NPCs and
    // bosses (module/miss-options.mjs). Mount and vehicle sheets never had the
    // selector, so they are left out here too.
    id: "missOptions",
    path: "flags.openlegend.missOptions",
    label: "Miss Options",
    applies: actor => actor.type !== "mount",
    value: actor => missOptionsOverride(actor),
    choices: actor => ({ "": `Default (${missOptionsDefault(actor) ? "On" : "Off"})`, on: "On", off: "Off" }),
    clean: normalizeMissOverride,
    hint: actor => {
      const noun = nounOf(actor);
      const offByType = (actor.type === "npc") || (actor.type === "boss");
      return `When this ${noun}'s attack misses, offer the miss choices on the chat card: deal 3 damage, `
        + "inflict a bane of power level 3 or less, or move 10' without provoking opportunity attacks. "
        + (offByType
          ? `Default is Off for ${actor.type === "npc" ? "NPCs" : "bosses"}, whatever the world setting says.`
          : "Default follows the world setting \"Miss Options in Combat\".");
    }
  }
];

/**
 * The settings this actor has.
 * @param {Actor} actor
 * @returns {ActorConfigField[]}
 */
export function actorConfigFields(actor) {
  if ( !actor ) return [];
  return ACTOR_CONFIG_FIELDS.filter(field => field.applies?.(actor) ?? true);
}

/**
 * Open the dialog for an actor and store what was changed.
 * @param {Actor} actor  The real document: these settings are shared by every
 *                       alternate form, so never a form-preview clone.
 * @returns {Promise<boolean>}  Whether anything was changed.
 */
export async function openActorConfig(actor) {
  const fields = actorConfigFields(actor);
  if ( !fields.length ) return false;

  // The form carries each choice's POSITION in its list, not its stored value: a
  // setting's "Default" choice is stored as "", and a searchable box neither
  // lists nor shows an option without a value.
  const choices = new Map(fields.map(field => [field.id, Object.entries(field.choices(actor))]));

  const rows = fields.map(field => {
    const current = field.value(actor);
    // The actor's id keeps the ids apart when two actors' dialogs are open.
    const inputId = `ol-actor-config-${actor.id}-${field.id}`;
    const options = choices.get(field.id).map(([value, label], index) =>
      `<option value="${index}"${value === current ? " selected" : ""}>${escape(label)}</option>`).join("");
    const hint = field.hint?.(actor);
    return `
      <div class="form-group ol-actor-config-field">
        <label for="${inputId}">${escape(field.label)}</label>
        <div class="form-fields">
          <select id="${inputId}" name="${escape(field.id)}">${options}</select>
        </div>
        ${hint ? `<p class="hint">${escape(hint)}</p>` : ""}
      </div>`;
  }).join("");

  const picked = await OpenLegendDialog.wait({
    window: { title: `${actor.name} — Configure OPL`, icon: "fa-solid fa-sliders" },
    classes: ["openlegend", "ol-defense-report", "ol-actor-config"],
    // A set width, so the hints wrap instead of stretching the dialog.
    position: { width: 440 },
    content: `<p class="ol-actor-config-intro">Open Legend settings for <strong>${escape(actor.name)}</strong> only.</p>${rows}`,
    rejectClose: false,
    render: (event, dialog) => {
      dialog.element.querySelectorAll(".ol-actor-config-field select").forEach(select => searchableSelect(select));
    },
    buttons: [
      // An object, so the answer can never be mistaken for a button's name.
      { action: "save", label: "Save", icon: "fas fa-floppy-disk", default: true,
        callback: (event, button) => Object.fromEntries(
          fields.map(field => [field.id, button.form.elements[field.id]?.value ?? ""])) },
      { action: "cancel", label: "Cancel", icon: "fas fa-xmark", callback: () => null }
    ]
  });
  if ( !picked || (typeof picked !== "object") ) return false;

  const changes = {};
  for ( const field of fields ) {
    const choice = choices.get(field.id)[Number(picked[field.id])];
    if ( !choice ) continue;                       // nothing picked: leave it as it is
    const next = field.clean ? field.clean(choice[0]) : choice[0];
    if ( next !== field.value(actor) ) changes[field.path] = next;
  }
  if ( foundry.utils.isEmpty(changes) ) return false;
  await actor.update(changes);
  return true;
}
