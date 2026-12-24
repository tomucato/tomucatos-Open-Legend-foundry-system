/**
 * "Configure OPL" of a party, opened by the GM from its sheet's header menu (⋮):
 * what a player sees of the members who are not theirs, and who may take items
 * from the shared stash, give them and put them in. Both are read by
 * module/party.mjs (canSee, stashAllowed).
 */
import { OpenLegendDialog } from "../helpers/dialog.mjs";
import { VISIBILITY_FIELDS, STASH_ACTIONS, stashAllowed, stashDefault } from "../party.mjs";

const escape = text => foundry.utils.escapeHTML?.(String(text ?? "")) ?? String(text ?? "");

/**
 * Open the dialog for a party and store what was chosen.
 * @param {Actor} party
 * @returns {Promise<boolean>}  Whether it was saved.
 */
export async function openPartyConfig(party) {
  if ( !game.user.isGM ) return false;
  const players = game.users.filter(user => !user.isGM).sort((a, b) => a.name.localeCompare(b.name));

  const shown = VISIBILITY_FIELDS.map(({ id, label, hint }) => `
    <label class="checkbox"${hint ? ` data-tooltip="${escape(hint)}"` : ""}>
      <input type="checkbox" name="see-${id}"${party.system.visibility?.[id] !== false ? " checked" : ""}> ${escape(label)}
    </label>`).join("");

  const rows = players.map(user => `
    <tr>
      <th scope="row">${escape(user.name)}</th>
      ${STASH_ACTIONS.map(({ id, label }) => `<td><input type="checkbox" name="${id}-${user.id}"
        aria-label="${escape(`${label}: ${user.name}`)}"${stashAllowed(party, id, user) ? " checked" : ""}></td>`).join("")}
    </tr>`).join("");
  const stash = players.length ? `
    <table class="ol-party-permissions">
      <thead><tr><th scope="col">Player</th>${STASH_ACTIONS.map(({ label, hint }) =>
        `<th scope="col" data-tooltip="${escape(hint)}">${escape(label)}</th>`).join("")}</tr></thead>
      <tbody>${rows}</tbody>
    </table>
    <p class="hint">Until you change it, a player who owns a member may do all three.</p>`
    : `<p class="hint">This world has no players yet.</p>`;

  const saved = await OpenLegendDialog.wait({
    window: { title: `${party.name} — Configure OPL`, icon: "fa-solid fa-sliders" },
    classes: ["openlegend", "ol-party-config"],
    position: { width: 480 },
    content: `
      <section class="ol-party-config-section">
        <h3>What players see of the others</h3>
        <p class="hint">You see everything, and players always see their own characters in full.</p>
        <div class="ol-party-config-list">${shown}</div>
      </section>
      <section class="ol-party-config-section">
        <h3>Shared stash</h3>
        ${stash}
      </section>`,
    rejectClose: false,
    buttons: [
      { action: "save", label: "Save", icon: "fas fa-floppy-disk", default: true, callback: (event, button) => {
        const ticked = name => !!button.form.elements[name]?.checked;
        const allow = {}, deny = {};
        for ( const { id } of STASH_ACTIONS ) {
          // Only a choice that differs from the default is stored, so that a player
          // whose character joins later gets the default too.
          const differs = players.filter(user => ticked(`${id}-${user.id}`) !== stashDefault(party, user));
          allow[id] = differs.filter(user => ticked(`${id}-${user.id}`)).map(user => user.id);
          deny[id] = differs.filter(user => !ticked(`${id}-${user.id}`)).map(user => user.id);
        }
        return {
          "system.visibility": Object.fromEntries(VISIBILITY_FIELDS.map(({ id }) => [id, ticked(`see-${id}`)])),
          "system.stash": { allow, deny }
        };
      } },
      { action: "cancel", label: "Cancel", icon: "fas fa-xmark", callback: () => null }
    ]
  });
  if ( !saved || (typeof saved !== "object") ) return false;
  await party.update(saved);
  return true;
}
