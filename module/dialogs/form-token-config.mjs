/**
 * The token settings of ONE form of a character with alternate forms: size (X,
 * Y and Z), image fit mode, anchor, scale, mirroring and opacity — the fields of
 * the same names on Foundry's own token configuration, kept per form. Opened by the gear
 * beside "Apply to token" on the sheet's form bar.
 *
 * The values live in the form entry (`token`, see module/forms.mjs). They reach
 * the token when the character transforms into the form, from "Apply to token",
 * and at once when the form is the one the character is in.
 *
 * The dialog itself ({@link promptTokenLook}) only asks: the Quick form tab of
 * the Shapeshift / Polymorph dialog uses it too, for the look a token takes with
 * a shape that has no sheet (module/shapeshift.mjs).
 */
import * as Forms from "../forms.mjs";
import { searchableSelect } from "../helpers/searchable-select.mjs";
import { OpenLegendDialog } from "../helpers/dialog.mjs";

const escape = text => foundry.utils.escapeHTML?.(String(text ?? "")) ?? String(text ?? "");

/** Labels of the image fit modes, as Foundry's token configuration names them. */
const FIT_LABELS = { fill: "Fill", contain: "Contain", cover: "Cover", width: "Full Width", height: "Full Height" };

/**
 * Open the dialog for a form and store what was saved.
 * @param {Actor} actor    The real document (never a form-preview clone).
 * @param {string} formId
 * @returns {Promise<boolean>}  Whether the settings were saved.
 */
export async function openFormTokenConfig(actor, formId) {
  const form = Forms.getForms(actor).find(f => f.id === formId);
  if ( !form ) return false;
  const picked = await promptTokenLook({
    name: form.name,
    look: Forms.formTokenLook(actor, formId),
    intro: `How the token of <strong>${escape(form.name)}</strong> looks. Each form keeps
      its own settings; the token takes them when the character transforms into the form.`,
    // The actor's and the form's ids keep the field ids apart when two are open.
    key: `${actor.id}-${formId}`
  });
  if ( !picked ) return false;
  return Forms.setFormTokenLook(actor, formId, picked);
}

/**
 * Ask for token settings: size, image fit mode, anchor, scale, mirroring and
 * opacity. Nothing is stored here.
 * @param {object} config
 * @param {string} config.name      Whose token it is, for the title.
 * @param {object} config.look      The settings to start from (see Forms.normalizeTokenLook).
 * @param {string} config.intro     The line above the fields (HTML).
 * @param {string} [config.key]     Keeps the field ids apart when two are open.
 * @param {string} [config.save]    The label of the confirming button.
 * @returns {Promise<object|null>}  The settings as typed (not yet normalized), or
 *   null when the dialog was dismissed.
 */
export async function promptTokenLook({ name, look, intro, key = foundry.utils.randomID(), save = "Save" }) {
  look = Forms.normalizeTokenLook(look);
  const id = field => `ol-form-token-${key}-${field}`;
  const fitOptions = Forms.TOKEN_FIT_MODES.map(mode =>
    `<option value="${mode}"${mode === look.fit ? " selected" : ""}>${FIT_LABELS[mode] ?? mode}</option>`).join("");

  // Z (the token's depth) only where tokens have one: Foundry v14 on.
  const hasDepth = Forms.tokenHasDepth();
  const depthField = hasDepth ? `
        <label for="${id("depth")}">Z</label>
        <input id="${id("depth")}" type="number" name="depth" value="${look.depth}" min="0" step="0.5"/>` : "";

  const content = `
    <p class="ol-form-token-config-intro">${intro}</p>
    <div class="form-group">
      <label>Size <span class="units">(grid spaces)</span></label>
      <div class="form-fields">
        <label for="${id("width")}">X</label>
        <input id="${id("width")}" type="number" name="width" value="${look.width}" min="0.5" step="0.5"/>
        <label for="${id("height")}">Y</label>
        <input id="${id("height")}" type="number" name="height" value="${look.height}" min="0.5" step="0.5"/>${depthField}
      </div>
    </div>
    <div class="form-group">
      <label for="${id("fit")}">Image Fit Mode</label>
      <div class="form-fields">
        <select id="${id("fit")}" name="fit">${fitOptions}</select>
      </div>
      <p class="hint">How the image is fitted to the size of the token.</p>
    </div>
    <div class="form-group">
      <label>Anchor</label>
      <div class="form-fields">
        <label for="${id("anchorX")}">X</label>
        <input id="${id("anchorX")}" type="number" name="anchorX" value="${look.anchorX}" step="0.05" placeholder="0.5"/>
        <label for="${id("anchorY")}">Y</label>
        <input id="${id("anchorY")}" type="number" name="anchorY" value="${look.anchorY}" step="0.05" placeholder="0.5"/>
      </div>
      <p class="hint">The default anchor (0.5, 0.5) is the centre of the token image.</p>
    </div>
    <div class="form-group">
      <label for="${id("scale")}">Scale <span class="units">(ratio)</span></label>
      <div class="form-fields">
        <range-picker id="${id("scale")}" name="scale" value="${look.scale}" min="0.2" max="3" step="0.05"></range-picker>
      </div>
    </div>
    <div class="form-group">
      <label>Mirror Image</label>
      <div class="form-fields">
        <label class="checkbox" for="${id("mirrorX")}">Horizontally
          <input id="${id("mirrorX")}" type="checkbox" name="mirrorX"${look.mirrorX ? " checked" : ""}/>
        </label>
        <label class="checkbox" for="${id("mirrorY")}">Vertically
          <input id="${id("mirrorY")}" type="checkbox" name="mirrorY"${look.mirrorY ? " checked" : ""}/>
        </label>
      </div>
    </div>
    <div class="form-group">
      <label for="${id("alpha")}">Token Opacity</label>
      <div class="form-fields">
        <range-picker id="${id("alpha")}" name="alpha" value="${look.alpha}" min="0" max="1" step="0.05"></range-picker>
      </div>
    </div>`;

  const picked = await OpenLegendDialog.wait({
    window: { title: `${name} — Token Settings`, icon: "fa-solid fa-gear" },
    classes: ["openlegend", "ol-defense-report", "ol-form-token-config"],
    // A set width, so the hints wrap instead of stretching the dialog.
    position: { width: 440 },
    content,
    rejectClose: false,
    render: (event, dialog) => searchableSelect(dialog.element.querySelector('select[name="fit"]')),
    buttons: [
      // An object, so the answer can never be mistaken for a button's name.
      { action: "save", label: save, icon: "fas fa-floppy-disk", default: true,
        callback: (event, button) => {
          const fields = button.form.elements;
          const picked = {
            width: fields.width.value, height: fields.height.value,
            fit: fields.fit.value,
            anchorX: fields.anchorX.value, anchorY: fields.anchorY.value,
            scale: fields.scale.value,
            mirrorX: fields.mirrorX.checked, mirrorY: fields.mirrorY.checked,
            alpha: fields.alpha.value
          };
          if ( hasDepth ) picked.depth = fields.depth.value;
          return picked;
        } },
      { action: "cancel", label: "Cancel", icon: "fas fa-xmark", callback: () => null }
    ]
  });
  return (picked && (typeof picked === "object")) ? picked : null;
}
