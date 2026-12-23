/**
 * "Take an attack" — clicking a defense on an actor sheet (Guard, Toughness or
 * Resolve) opens a dialog that asks for the attack roll made against it, works
 * out hit or miss and the damage, and applies that damage to the actor's HP.
 *
 * It resolves the attack the way an attack card does (action-roll.mjs):
 *   - the defense is the one the sheet shows, adjusted by the actor's effects that apply to
 *     this attack only (a defense change limited to a damage type),
 *   - a damage type, when one is picked, adds the actor's resistance to it (a
 *     defense bonus, or immunity),
 *   - a vehicle's defense marked Immune is never hit,
 *   - a roll that meets or beats the defense hits, and a hit deals
 *     roll − defense damage, a MINIMUM of 3.
 * The damage goes through applyDamageToToken, so it gets the same chat message
 * with its Undo button, and a mount takes damage levels as usual.
 */
import { OpenLegendDialog } from "../helpers/dialog.mjs";
import { applyDamageToToken } from "../dice/action-roll.mjs";

/** The least damage a hit deals (SRD damaging-attack rule). */
export const MIN_HIT_DAMAGE = 3;

const DEFENSE_LABELS = { guard: "Guard", toughness: "Toughness", resolve: "Resolve" };

/**
 * The defense an actor's sheet shows. A character's and a minion's stored value
 * is already the whole defense; an NPC's or boss's is the GM-set base, and the
 * sheet adds armor, Battle Trance, Extraordinary Defense, Indomitable Resolve and
 * Natural Defense on top of it (see the sheet's `derived` values).
 * @param {Actor} actor
 * @param {string} defKey
 * @returns {number}
 */
export function effectiveDefense(actor, defKey) {
  const sys = actor?.system ?? {};
  const base = Number(sys.defenses?.[defKey]?.value) || 0;
  if ( !["npc", "boss"].includes(actor?.type) ) return base;
  const n = k => Number(sys[k] ?? 0) || 0;
  if ( defKey === "guard" ) return base + n("armorDefenseBonus") + n("extraordinaryDefense") + n("naturalDefense");
  if ( defKey === "toughness" ) return base + n("battleTranceDefense") + n("extraordinaryDefense") + n("naturalDefense");
  return base + n("battleTranceDefense") + n("extraordinaryDefense") + n("indomitableResolve");
}

/**
 * Resolve an attack roll against one of an actor's defenses.
 * @param {Actor} actor
 * @param {string} defKey       guard | toughness | resolve
 * @param {number} attack       The attack roll's total.
 * @param {string} [damageType] A damage type key, or "" for none.
 * @returns {{defense: number, baseDefense: number, resist: object|null, immune: boolean,
 *            hit: boolean, damage: number, margin: number}}
 */
export function resolveAttackAgainst(actor, defKey, attack, damageType = "") {
  const sheet = effectiveDefense(actor, defKey);
  const fx = CONFIG.ActiveEffect?.documentClass?.attackModifiers?.(actor, {
    damageType, defense: defKey
  }) ?? null;
  const baseDefense = fx ? fx.defense(sheet) : sheet;
  const cfg = CONFIG.OPENLEGEND ?? {};
  const resist = (damageType && cfg.damageResistance) ? cfg.damageResistance(actor, damageType) : null;
  const defense = baseDefense + (resist?.defenseBonus ?? 0);
  const immune = !!resist?.immune || !!actor?.system?.defenseImmune?.[defKey];
  const total = Math.floor(Number(attack) || 0);
  const hit = !immune && (total >= defense);
  const damage = hit ? Math.max(MIN_HIT_DAMAGE, total - defense) : 0;
  return { defense, baseDefense, resist, immune, hit, damage, margin: total - defense };
}

/**
 * Open the dialog for an actor's defense, and apply the damage when confirmed.
 * @param {Actor} actor
 * @param {string} defKey  guard | toughness | resolve
 * @returns {Promise<void>}
 */
export async function openTakeAttackDialog(actor, defKey) {
  if ( !actor || !DEFENSE_LABELS[defKey] ) return;
  const esc = s => foundry.utils.escapeHTML?.(String(s ?? "")) ?? String(s ?? "");
  const defLabel = DEFENSE_LABELS[defKey];
  const cfg = CONFIG.OPENLEGEND ?? {};
  const types = cfg.allDamageTypes ? cfg.allDamageTypes() : (cfg.damageTypes ?? {});
  const typeOptions = Object.entries(types)
    .sort((a, b) => String(a[1]).localeCompare(String(b[1])))
    .map(([k, l]) => `<option value="${esc(k)}">${esc(l)}</option>`).join("");
  const hp = actor.system?.health ?? {};
  const sheetDefense = effectiveDefense(actor, defKey);

  const content = `
    <div class="ol-take-attack">
      <div class="form-group">
        <label>${esc(defLabel)}</label>
        <div class="form-fields"><span class="ol-take-defense">${sheetDefense}</span></div>
      </div>
      <div class="form-group">
        <label for="ol-take-attack-roll">Attack roll</label>
        <div class="form-fields">
          <input type="number" id="ol-take-attack-roll" name="attack" step="1" autofocus placeholder="Total"/>
        </div>
      </div>
      <div class="form-group">
        <label for="ol-take-attack-type">Damage type <span class="units">(optional)</span></label>
        <div class="form-fields">
          <select id="ol-take-attack-type" name="damageType">
            <option value="">— None —</option>
            ${typeOptions}
          </select>
        </div>
      </div>
      <div class="ol-take-result" aria-live="polite"></div>
    </div>`;

  let result = null;
  const read = root => {
    const raw = root.querySelector("[name=attack]")?.value ?? "";
    const damageType = root.querySelector("[name=damageType]")?.value ?? "";
    return { raw, attack: Number(raw), damageType };
  };
  const refresh = dialog => {
    const root = dialog.element;
    const { raw, attack, damageType } = read(root);
    const out = root.querySelector(".ol-take-result");
    const applyBtn = root.querySelector('button[data-action="apply"]');
    const defSpan = root.querySelector(".ol-take-defense");
    const preview = resolveAttackAgainst(actor, defKey, Number.isFinite(attack) ? attack : 0, damageType);
    // The defense this attack faces, with what changed it.
    const notes = [];
    if ( preview.baseDefense !== sheetDefense ) notes.push(`effects ${preview.baseDefense - sheetDefense >= 0 ? "+" : ""}${preview.baseDefense - sheetDefense}`);
    if ( preview.resist?.defenseBonus ) notes.push(`resistance +${preview.resist.defenseBonus}`);
    defSpan.innerHTML = preview.immune
      ? `<strong>Immune</strong>${preview.resist?.immune ? ` <span class="units">(${esc(preview.resist.label || "resistance")})</span>` : ""}`
      : `<strong>${preview.defense}</strong>${notes.length ? ` <span class="units">(${sheetDefense}, ${esc(notes.join(", "))})</span>` : ""}`;

    if ( (raw.trim() === "") || !Number.isFinite(attack) ) {
      result = null;
      out.className = "ol-take-result";
      out.innerHTML = `<p class="hint">Enter the attack roll's total.</p>`;
      if ( applyBtn ) applyBtn.disabled = true;
      return;
    }
    result = { ...preview, damageType };
    const cur = Number(hp.value ?? 0);
    if ( preview.immune ) {
      out.className = "ol-take-result is-miss";
      out.innerHTML = `<p><strong>No effect</strong> — ${esc(actor.name)} is immune.</p>`;
    } else if ( !preview.hit ) {
      out.className = "ol-take-result is-miss";
      out.innerHTML = `<p><strong>Miss</strong> — ${Math.floor(attack)} is ${preview.defense - Math.floor(attack)} short of ${preview.defense}.</p>`;
    } else {
      const minNote = (preview.margin < MIN_HIT_DAMAGE) ? ` <span class="units">(minimum ${MIN_HIT_DAMAGE})</span>` : "";
      const next = actor.type === "mount" ? null : Math.max(0, cur - preview.damage);
      out.className = "ol-take-result is-hit";
      out.innerHTML = `<p><strong>Hit</strong> by ${preview.margin} → <strong>${preview.damage}</strong> damage${minNote}`
        + (next !== null ? `<br><span class="units">HP ${cur} → ${next}</span>` : "") + `</p>`;
    }
    if ( applyBtn ) applyBtn.disabled = !preview.hit;
  };

  const choice = await OpenLegendDialog.wait({
    window: { title: `Attack on ${defLabel} — ${actor.name}`, icon: "fas fa-crosshairs" },
    classes: ["ol-take-attack-dialog"],
    content,
    buttons: [
      { action: "apply", label: "Apply Damage", icon: "fas fa-heart-crack", default: true },
      { action: "cancel", label: "Cancel", icon: "fas fa-xmark" }
    ],
    render: (_event, dialog) => {
      const root = dialog.element;
      root.querySelector("[name=attack]")?.addEventListener("input", () => refresh(dialog));
      root.querySelector("[name=damageType]")?.addEventListener("change", () => refresh(dialog));
      refresh(dialog);
      root.querySelector("[name=attack]")?.focus();
    },
    rejectClose: false
  }).catch(() => null);

  if ( (choice !== "apply") || !result?.hit ) return;
  const typeLabel = result.damageType ? (types[result.damageType] ?? result.damageType) : "";
  await applyDamageToToken(actor.uuid, result.damage, typeLabel, `take-${foundry.utils.randomID()}`);
}
