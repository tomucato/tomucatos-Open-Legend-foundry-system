/**
 * Putting a bane or a boon on one character straight from a list, with no roll
 * behind it: the "Assign Banes & Boons" box of the Token HUD
 * (module/apps/token-hud.mjs).
 *
 * invocationChoices  what the list offers: the system's banes and boons, and the
 *                    world's own that are not Private;
 * removeInvocation   take one of them off again (clearInvocations: all of them);
 * applyInvocation    one dialog asking for everything the pick needs (the power
 *                    level, Potent for a bane, and what that bane or boon asks
 *                    about itself), then the usual apply (applyBaneToActor /
 *                    applyBoonToActor), which is handed the answers and so asks
 *                    nothing again.
 *
 * What each one asks, beside its power level:
 *   - any bane ........... Potent (not Nullify, which nobody resists)
 *   - Provoked ........... who provokes
 *   - Bolster, and any effect with "Ask the user…" rows: the subject of the rows
 *                          the chosen level unlocks
 *   - Detection .......... the phenomenon sensed
 *   - Invisible, Concealment: the players who still see the token
 *   - Resistance ......... the damage type
 *   - Aura ............... what it radiates, and at which power level
 *   - Barrier ............ its properties, the Baneful bane, and its area
 *   - Summon Creature .... the creatures summoned
 * Shapeshift and Polymorph have a dialog of their own, which asks for the power
 * level too: they go straight to it. A stacking bane (Fatigued) has no power
 * level to pick. Nullify and Restoration are instantaneous: what they cancel or
 * cure depends on the level, and is asked for once it is applied.
 */
import { OpenLegendDialog } from "../helpers/dialog.mjs";
import { selectableDocuments } from "../helpers/utils.mjs";
import { effectDataRequests, optionsHtml } from "./effect-prompts.mjs";
import { isShapeshiftBoon, isPolymorphBane } from "../shapeshift.mjs";
import { summonableMinions, renderSummonHandles } from "../summons.mjs";
import {
  applyBaneToActor, applyBoonToActor, baneActiveEffectData, boonActiveEffectData, boonBlocker,
  invocationLevelChoices, invocationRollFor, provokerCandidates, renderTemplateHandle, stackingMax
} from "../dice/action-roll.mjs";

const SYSTEM_ID = "tomucatos-open-legend-rpg-system";
const PACKS = { bane: `${SYSTEM_ID}.banes`, boon: `${SYSTEM_ID}.boons` };

const escape = text => foundry.utils.escapeHTML?.(String(text ?? "")) ?? String(text ?? "");
const lower = text => String(text ?? "").trim().toLowerCase();
const whole = value => Math.max(0, Math.floor(Number(value) || 0));

/** A boon that hides its bearer from chosen players. */
const isVisibilityBoon = item => ["invisible", "concealment"].includes(lower(item?.name));
const isSummonBoon = item => /summon/i.test(String(item?.name ?? ""));
const isNamed = (item, name) => lower(item?.name) === lower(name);

/* -------------------------------------------- */
/*  The list                                    */
/* -------------------------------------------- */

/**
 * The banes and boons that can be put on a character from a list: the world's own
 * that are visible to the user and not marked Private first (a GM's customised
 * copy wins over the compendium entry of the same name), then the system
 * compendiums'. Read from the compendium indexes, so nothing is loaded.
 *
 * With an actor, each entry says whether the actor carries it already
 * (`carried`, with the `level` it is at: its stack level, else its power level),
 * and what applying it again does (`again`, "" when nothing: one per character):
 * a stacking bane goes up a level, Invisible and Concealment take a new list of
 * who sees, Shapeshift changes shape.
 * @param {Actor|null} [actor]
 * @returns {{banes: object[], boons: object[]}}  Entries {uuid, name, img, kind,
 *   carried, level, again}, sorted by name.
 */
export function invocationChoices(actor = null) {
  const carried = { bane: new Map(), boon: new Map() };
  for ( const effect of actor?.effects ?? [] ) {
    const flags = effect.flags?.openlegend ?? {};
    if ( flags.fromBane && !carried.bane.has(flags.fromBane) ) carried.bane.set(flags.fromBane, effect);
    if ( flags.fromBoon && !carried.boon.has(flags.fromBoon) ) carried.boon.set(flags.fromBoon, effect);
  }
  const list = kind => {
    const out = [];
    const seen = new Set();
    const add = (uuid, name, img) => {
      if ( !uuid || seen.has(name) ) return;
      seen.add(name);
      const effect = carried[kind].get(name) ?? null;
      const again = !effect ? ""
        : (kind === "bane") ? (effect.flags?.openlegend?.stacking ? "raise its level" : "")
        : isVisibilityBoon({ name }) ? "change who sees it"
        : isShapeshiftBoon(name) ? "change shape" : "";
      const flags = effect?.flags?.openlegend ?? {};
      const level = whole(flags.stacking ? flags.stackLevel : flags.powerLevel);
      out.push({ uuid, name, img: img || "", kind, carried: !!effect, level, again });
    };
    for ( const item of game.items ?? [] ) {
      if ( (item.type === kind) && item.visible && !item.system?.private ) add(item.uuid, item.name, item.img);
    }
    const pack = game.packs?.get(PACKS[kind]);
    for ( const entry of pack?.index ?? [] ) {
      if ( entry.type && (entry.type !== kind) ) continue;
      add(entry.uuid ?? `Compendium.${pack.collection}.Item.${entry._id}`, entry.name, entry.img);
    }
    return out.sort((a, b) => a.name.localeCompare(b.name));
  };
  return { banes: list("bane"), boons: list("boon") };
}

/**
 * The effects that are a bane or a boon on an actor: all of them, or those of
 * one bane or boon.
 * @param {Actor} actor
 * @param {"bane"|"boon"} [kind]
 * @param {string} [name]
 * @returns {ActiveEffect[]}
 */
function invocationEffects(actor, kind = "", name = "") {
  return (actor?.effects?.contents ?? []).filter(effect => {
    const flags = effect.flags?.openlegend ?? {};
    if ( !kind ) return !!(flags.fromBane || flags.fromBoon);
    return ((kind === "bane") ? flags.fromBane : flags.fromBoon) === name;
  });
}

/** Delete effects, then the bane copies that came with them and nothing refers to any more. */
async function deleteInvocationEffects(actor, effects) {
  const ids = effects.map(effect => effect.id);
  if ( !ids.length ) return 0;
  await actor.deleteEmbeddedDocuments("ActiveEffect", ids);
  // A bane is applied with a copy of its item (applyBaneToActor): it goes with
  // the last condition that refers to it, as on the sheet and the Effects Panel.
  const referred = new Set(invocationEffects(actor).map(e => e.flags.openlegend.fromBane ?? e.flags.openlegend.fromBoon));
  const names = new Set(effects.map(e => e.flags?.openlegend?.fromBane).filter(Boolean));
  const copies = actor.items.filter(i => (i.type === "bane") && names.has(i.name) && !referred.has(i.name)).map(i => i.id);
  if ( copies.length ) await actor.deleteEmbeddedDocuments("Item", copies);
  actor.sheet?.render(false);
  return ids.length;
}

/** Whether the user may take banes and boons off an actor: a GM, or its owner. */
function mayRemoveFrom(actor) {
  if ( actor && (game.user?.isGM || actor.isOwner) ) return true;
  ui.notifications?.warn("Only a GM can take a bane or boon off that character.");
  return false;
}

/**
 * Take a bane or a boon off an actor: its condition, and the copy of the bane
 * that came with it. A Shapeshift or Polymorph gives the shape back as it ends.
 * @param {Actor} actor
 * @param {"bane"|"boon"} kind
 * @param {string} name   The bane's or boon's name.
 * @returns {Promise<boolean>}  Whether anything was removed.
 */
export async function removeInvocation(actor, kind, name) {
  if ( !mayRemoveFrom(actor) ) return false;
  return (await deleteInvocationEffects(actor, invocationEffects(actor, kind, name))) > 0;
}

/**
 * Take every bane and boon off an actor, once the user has confirmed.
 * @param {Actor} actor
 * @returns {Promise<boolean>}  Whether anything was removed.
 */
export async function clearInvocations(actor) {
  if ( !mayRemoveFrom(actor) ) return false;
  const effects = invocationEffects(actor);
  if ( !effects.length ) {
    ui.notifications?.info(`${actor.name} has no bane or boon to clear.`);
    return false;
  }
  const names = effects.map(e => e.flags.openlegend.fromBane ?? e.flags.openlegend.fromBoon);
  const sure = await OpenLegendDialog.confirm({
    window: { title: `Clear Banes & Boons — ${actor.name}`, icon: "fa-solid fa-broom" },
    content: `<p>Remove every bane and boon from <strong>${escape(actor.name)}</strong>?</p>
      <p class="hint">${escape([...new Set(names)].join(", "))}</p>`,
    rejectClose: false
  });
  if ( !sure ) return false;
  // Those still there: the dialog may have stayed open a while.
  const still = effects.filter(effect => actor.effects.has(effect.id));
  return (await deleteInvocationEffects(actor, still)) > 0;
}

/* -------------------------------------------- */
/*  The dialog's rows                           */
/* -------------------------------------------- */

/**
 * A row of the dialog is `html` plus up to three functions:
 *   sync(root, pl)  redraw what depends on the power level or on another pick;
 *   wire(root, refresh)  listeners of its own, calling refresh() to redraw all;
 *   read(root, pl)  its answer, merged into the dialog's result.
 * @typedef {{html: string, sync?: Function, wire?: Function, read?: Function}} Row
 */

/** An info icon beside a label: what the row is for is its tooltip. */
const tip = text => ` <i class="fas fa-circle-info ol-info-tip" data-tooltip-direction="UP" data-tooltip="${escape(text)}"></i>`;

const show = (element, on) => { if ( element ) element.hidden = !on; };

/** The <option>s of a list of {uuid, name, img, levels}, marking `selected`. */
function documentOptions(list, selected = "") {
  return list.map(d =>
    `<option value="${escape(d.uuid)}" data-name="${escape(d.name)}" data-kind="${d.kind}" data-img="${escape(d.img)}"${d.uuid === selected ? " selected" : ""}>${escape(d.name)} (PL ${d.levels.join(" / ")})</option>`).join("");
}

/** The <option>s of a list of power levels, keeping `previous` when it is one of them. */
function levelOptions(levels, previous) {
  const keep = levels.includes(previous) ? previous : levels[0];
  return levels.map(l => `<option value="${l}"${l === keep ? " selected" : ""}>PL ${l}</option>`).join("");
}

/** How much of a level's effect text fits beside "PL n" in its box. */
const LEVEL_TEXT_FITS = 34;

/**
 * The power level: the levels at which the bane or boon changes, each with what
 * it does ("PL 6 — Advantage 2"). A text too long for the box is written out
 * under it for the level picked. One level only is stated, not asked.
 * @returns {Row}
 */
function levelRow(item, id) {
  const choices = invocationLevelChoices(item);
  const text = new Map(choices.map(c => [c.level, c.text]));
  const single = choices.length === 1;
  const field = single
    ? `<span class="ol-invocation-fixed">${choices[0].level}</span><input type="hidden" name="powerLevel" value="${choices[0].level}"/>`
    : `<select id="${id("pl")}" name="powerLevel">${choices.map((c, i) =>
        `<option value="${c.level}"${i === 0 ? " selected" : ""}>PL ${c.level}${c.text ? ` — ${escape(c.text.slice(0, 80))}` : ""}</option>`).join("")}</select>`;
  return {
    html: `
      <div class="form-group">
        <label${single ? "" : ` for="${id("pl")}"`}>Power Level</label>
        <div class="form-fields">${field}</div>
        <p class="hint" data-level-text hidden></p>
      </div>`,
    sync: (root, pl) => {
      const hint = root.querySelector("[data-level-text]");
      const full = text.get(pl) ?? "";
      hint.textContent = (single || (full.length > LEVEL_TEXT_FITS)) ? full : "";
      show(hint, !!hint.textContent);
    },
    read: (root, pl) => ({ powerLevel: pl })
  };
}

/** A stacking bane (Fatigued): no power level, one more level each time it is applied. @returns {Row} */
function stackRow(bane, actor, existing) {
  const max = existing ? stackingMax(existing) : 0;
  const now = existing ? Math.max(1, whole(existing.flags?.openlegend?.stackLevel)) : 0;
  const text = existing
    ? `${actor.name} is at level ${now} of ${max}: applying it again raises it to level ${Math.min(max, now + 1)}.`
    : `${bane.name} builds up: it starts at level 1 and goes up one level each time it is applied.`;
  return {
    html: `
      <div class="form-group">
        <label>Level</label>
        <div class="form-fields"><span class="ol-invocation-fixed">${existing ? Math.min(max, now + 1) : 1}</span></div>
        <p class="hint">${escape(text)}</p>
      </div>`,
    read: () => ({ powerLevel: whole(bane.system?.powerLevel) })
  };
}

/**
 * Potent: the target resists the bane at disadvantage 1. A stack that is potent
 * already stays so (`locked`): applying it again does not take that back.
 * @returns {Row}
 */
function potentRow(actor, id, locked = false) {
  return {
    html: `
      <div class="form-group">
        <label for="${id("potent")}">Potent${tip(`A potent bane is harder to shake off: ${actor.name} rolls to resist it at disadvantage 1.`)}</label>
        <div class="form-fields">
          <label class="checkbox" for="${id("potent")}">
            <input id="${id("potent")}" type="checkbox" name="potent"${locked ? " checked disabled" : ""}/>
            <span>${locked ? "Already potent: resisted at disadvantage 1" : "Resisted at disadvantage 1"}</span>
          </label>
        </div>
      </div>`,
    read: root => ({ potent: !!root.querySelector('input[name="potent"]')?.checked })
  };
}

/** Provoked: who provokes. With nobody else on the scene, none is stored. @returns {Row} */
function provokerRow(actor, id) {
  const candidates = provokerCandidates(actor);
  if ( !candidates.length ) return {
    html: `
      <div class="form-group">
        <label>Provoked By</label>
        <div class="form-fields"><span class="ol-invocation-none">Nobody</span></div>
        <p class="hint">There is no other token on the scene: Provoked is applied without a provoker.</p>
      </div>`,
    read: () => ({ provoker: null })
  };
  const options = candidates.map((t, i) =>
    `<option value="${escape(t.document.uuid)}"${i === 0 ? " selected" : ""}>${escape(t.name)}</option>`).join("");
  return {
    html: `
      <div class="form-group">
        <label for="${id("provoker")}">Provoked By${tip(`${actor.name}'s attacks that do not include the provoker as a target suffer the bane's disadvantage.`)}</label>
        <div class="form-fields"><select id="${id("provoker")}" name="provoker">${options}</select></div>
      </div>`,
    read: root => {
      const uuid = root.querySelector('select[name="provoker"]')?.value ?? "";
      const token = candidates.find(t => t.document.uuid === uuid);
      return { provoker: token ? { tokenUuid: uuid, name: token.name } : null };
    }
  };
}

/**
 * The subjects of the "Ask the user…" rows of the effect (Bolster's attribute):
 * one box per set the picked level unlocks, redrawn when the level changes and
 * keeping what was already picked.
 * @param {Function} effectData  (powerLevel) → the effect creation data at that level.
 * @returns {Row}
 */
function subjectRows(effectData, id) {
  const cfg = CONFIG.OPENLEGEND ?? {};
  let drawn = null;       // the sets the boxes are drawn for
  const picks = root => {
    const out = {};
    for ( const select of root.querySelectorAll("select[data-signature]") ) out[select.dataset.signature] = select.value;
    return out;
  };
  return {
    html: `<div class="ol-invocation-subjects" data-subjects></div>`,
    sync: (root, pl) => {
      const requests = effectDataRequests(effectData(pl));
      const key = requests.map(r => r.signature).join("\n");
      if ( key === drawn ) return;
      const before = picks(root);
      drawn = key;
      root.querySelector("[data-subjects]").innerHTML = requests.map((request, i) => {
        const current = request.options.includes(before[request.signature]) ? before[request.signature] : request.current;
        const hint = request.effects?.length ? `<p class="hint">${escape(request.effects.join(" · "))}</p>` : "";
        return `
          <div class="form-group">
            <label for="${id(`subject-${i}`)}">${escape(cfg.promptSetNoun(request.tokens))}</label>
            <div class="form-fields">
              <select id="${id(`subject-${i}`)}" data-signature="${escape(request.signature)}">${optionsHtml({ ...request, current })}</select>
            </div>
            ${hint}
          </div>`;
      }).join("");
    },
    read: root => ({ subjects: picks(root) })
  };
}

/** Detection: the phenomenon the bearer senses. @returns {Row} */
function detectionRow(id) {
  const types = CONFIG.OPENLEGEND?.detectionTypes ?? {};
  const options = Object.entries(types).map(([key, type], i) =>
    `<option value="${escape(key)}"${i === 0 ? " selected" : ""}>${escape(type.label)}</option>`).join("");
  return {
    html: `
      <div class="form-group">
        <label for="${id("detect")}">Detect${tip("The phenomenon the bearer's senses are attuned to: tokens radiating it glow for the bearer's player.")}</label>
        <div class="form-fields"><select id="${id("detect")}" name="detectionType">${options}</select></div>
      </div>`,
    read: root => ({ detectionType: root.querySelector('select[name="detectionType"]')?.value ?? "" })
  };
}

/**
 * Invisible / Concealment: the players whose screens still show the token. It
 * starts on the list the boon already has, or on the players who own the bearer.
 * @returns {Row}
 */
function visibilityRow(actor, current = null) {
  const users = (game.users?.contents ?? []).filter(u => !u.isGM);
  const ticked = user => Array.isArray(current) ? current.includes(user.id) : actor.testUserPermission(user, "OWNER");
  const boxes = users.map(user => `
          <label class="checkbox">
            <input type="checkbox" name="seer" value="${user.id}"${ticked(user) ? " checked" : ""}/>
            <span>${escape(user.name)}${user.character ? ` (${escape(user.character.name)})` : ""}</span>
          </label>`).join("");
  return {
    html: `
      <div class="form-group ol-invocation-stack">
        <label>Still Seen By${tip(`The players whose screens still show ${actor.name}'s token. The GM always sees it.`)}</label>
        <div class="form-fields">${boxes || `<span class="ol-invocation-none">No players in this world: only the GM sees it.</span>`}</div>
      </div>`,
    read: root => ({ visibilityAllow: [...root.querySelectorAll('input[name="seer"]:checked')].map(box => box.value) })
  };
}

/** The <option>s of every damage type, built-in and the world's own, by label. */
function damageTypeOptions() {
  const cfg = CONFIG.OPENLEGEND ?? {};
  const labels = cfg.allDamageTypes ? cfg.allDamageTypes() : (cfg.damageTypes ?? {});
  return Object.entries(labels)
    .sort((a, b) => String(a[1]).localeCompare(String(b[1])))
    .map(([key, label]) => `<option value="${escape(key)}">${escape(label)}</option>`).join("");
}

/** Resistance: the type of attack the bearer resists. @returns {Row} */
function resistanceRow(id) {
  return {
    html: `
      <div class="form-group">
        <label for="${id("resist")}">Damage Type${tip("The type of attack resisted: the bearer's defenses rise against attacks of this type.")}</label>
        <div class="form-fields"><select id="${id("resist")}" name="resistType">${damageTypeOptions()}</select></div>
      </div>`,
    read: root => ({ resistanceType: root.querySelector('select[name="resistType"]')?.value ?? "" })
  };
}

/**
 * Aura: the bane or boon it radiates, at half the aura's power level at most,
 * and the damage type when what it radiates is Resistance.
 * @param {object[]} radiable  Every bane and boon but Aura: {uuid, name, img, kind, levels}.
 * @returns {Row}
 */
function auraRows(actor, radiable, id) {
  const cfg = CONFIG.OPENLEGEND ?? {};
  const resistanceName = lower(cfg.RESISTANCE_BOON_NAME ?? "resistance");
  const cap = pl => Math.floor(pl / 2);
  const picked = root => radiable.find(d => d.uuid === root.querySelector('select[name="auraDoc"]')?.value) ?? null;
  const radiatesResistance = doc => (doc?.kind === "boon") && (lower(doc.name) === resistanceName);
  return {
    html: `
      <div class="form-group">
        <label for="${id("aura")}">Radiates${tip("The one bane or boon the aura radiates, at half the aura's power level at most. A boon is granted to allies who end their turn inside; a bane attacks enemies who do.")}</label>
        <div class="form-fields"><select id="${id("aura")}" name="auraDoc"></select></div>
        <p class="hint" data-aura-hint></p>
      </div>
      <div class="form-group" data-aura-pl-row hidden>
        <label for="${id("aura-pl")}">Radiated Level</label>
        <div class="form-fields"><select id="${id("aura-pl")}" name="auraPl"></select></div>
      </div>
      <div class="form-group" data-aura-resist-row hidden>
        <label for="${id("aura-resist")}">Damage Type${tip("The type of attack the radiated Resistance resists.")}</label>
        <div class="form-fields"><select id="${id("aura-resist")}" name="auraResist">${damageTypeOptions()}</select></div>
      </div>`,
    sync: (root, pl) => {
      const max = cap(pl);
      const select = root.querySelector('select[name="auraDoc"]');
      const previous = select.value;
      const group = (label, kind) => {
        const options = documentOptions(radiable.filter(d => (d.kind === kind) && d.levels.some(l => l <= max)), previous);
        return options ? `<optgroup label="${label}">${options}</optgroup>` : "";
      };
      const html = `<option value="">— Nothing —</option>${group("Banes", "bane")}${group("Boons", "boon")}`;
      if ( select.dataset.drawnFor !== String(max) ) {
        select.dataset.drawnFor = String(max);
        select.innerHTML = html;
      }
      const radius = cfg.auraRadiusForPowerLevel ? cfg.auraRadiusForPowerLevel(pl) : 0;
      root.querySelector("[data-aura-hint]").textContent =
        `A ${radius}' aura at power level ${pl}. It radiates at power level ${max} at most.`;
      const doc = picked(root);
      const levels = doc ? doc.levels.filter(l => l <= max) : [];
      const plSelect = root.querySelector('select[name="auraPl"]');
      const drawn = levels.join(",");
      if ( plSelect.dataset.drawnFor !== `${doc?.uuid ?? ""}:${drawn}` ) {
        plSelect.dataset.drawnFor = `${doc?.uuid ?? ""}:${drawn}`;
        plSelect.innerHTML = levelOptions(levels, whole(plSelect.value));
      }
      show(root.querySelector("[data-aura-pl-row]"), levels.length > 0);
      show(root.querySelector("[data-aura-resist-row]"), radiatesResistance(doc));
    },
    read: (root, pl) => {
      const doc = picked(root);
      const radiated = whole(root.querySelector('select[name="auraPl"]')?.value);
      if ( !doc || !radiated || (radiated > cap(pl)) ) return { aura: null };
      // The payload an Aura action's Grant button carries (flags.openlegend.aura).
      // There is no invoking attribute here, so a radiated bane attacks with the
      // aura's power level as its score, the way an item-invoked aura does.
      return { aura: {
        radiateKind: doc.kind,
        radiateUuid: doc.uuid,
        radiateName: doc.name,
        radiatePowerLevel: radiated,
        radiateResistanceType: radiatesResistance(doc) ? (root.querySelector('select[name="auraResist"]')?.value ?? "") : "",
        radius: cfg.auraRadiusForPowerLevel ? cfg.auraRadiusForPowerLevel(pl) : 0,
        attackAttr: "",
        itemScore: pl,
        attackerActorUuid: actor.uuid
      } };
    }
  };
}

/**
 * Barrier: as many properties as its power level gives, the bane of a Baneful
 * one, and the area it fills (posted to chat as a template to drag).
 * @param {object[]} banes  Every bane: {uuid, name, img, kind, levels}.
 * @returns {Row}
 */
function barrierRows(banes, id) {
  const cfg = CONFIG.OPENLEGEND ?? {};
  const defs = Object.fromEntries((cfg.BARRIER_PROPERTIES ?? []).map(p => [p.key, p]));
  const shapes = cfg.areaShapes ?? { cone: "Cone", line: "Line", cube: "Cube" };
  const count = pl => cfg.barrierPropertyCount ? cfg.barrierPropertyCount(pl) : 0;
  const pool = pl => cfg.barrierPropertyPool ? cfg.barrierPropertyPool(pl) : [];
  const die = pl => cfg.barrierDamageDie ? cfg.barrierDamageDie(pl) : "";
  const ticked = root => [...root.querySelectorAll('input[name="barrierProp"]:checked')].map(box => box.value);
  const pickedBane = root => banes.find(b => b.uuid === root.querySelector('select[name="barrierBane"]')?.value) ?? null;
  return {
    html: `
      <div class="form-group ol-invocation-stack">
        <label>Properties${tip("What the barrier does. Its power level decides how many it has and which are on offer.")}</label>
        <div class="form-fields" data-barrier-props></div>
        <p class="hint" data-barrier-hint></p>
      </div>
      <div class="form-group" data-barrier-bane-row hidden>
        <label for="${id("barrier-bane")}">Baneful Bane${tip("The bane a Baneful barrier attacks with, of the barrier's power level or lower.")}</label>
        <div class="form-fields"><select id="${id("barrier-bane")}" name="barrierBane"></select></div>
      </div>
      <div class="form-group" data-barrier-bane-pl-row hidden>
        <label for="${id("barrier-bane-pl")}">Bane Level</label>
        <div class="form-fields"><select id="${id("barrier-bane-pl")}" name="barrierBanePl"></select></div>
      </div>
      <div class="form-group">
        <label for="${id("area")}">Area${tip("The barrier's shape. Applying posts it to chat as a template to drag onto the scene.")}</label>
        <div class="form-fields">
          <select id="${id("area")}" name="areaShape">${Object.entries(shapes).map(([key, label]) =>
            `<option value="${escape(key)}">${escape(label)}</option>`).join("")}</select>
        </div>
      </div>
      <div class="form-group" data-area-lines-row hidden>
        <label for="${id("area-lines")}">Lines <span class="units">(5' × 10' × 10' each)</span></label>
        <div class="form-fields"><input id="${id("area-lines")}" type="number" name="areaLines" min="1" step="1" value="1"/></div>
      </div>
      <div class="form-group" data-area-length-row>
        <label for="${id("area-length")}">Length <span class="units">(ft)</span></label>
        <div class="form-fields"><input id="${id("area-length")}" type="number" name="areaLength" min="5" step="5" value="10"/></div>
      </div>`,
    sync: (root, pl) => {
      const max = count(pl);
      const offered = pool(pl);
      const props = root.querySelector("[data-barrier-props]");
      // The boxes are drawn again only when the level offers other properties.
      if ( props.dataset.drawnFor !== String(pl) ) {
        const before = ticked(root).filter(key => offered.includes(key)).slice(0, max);
        props.dataset.drawnFor = String(pl);
        props.innerHTML = offered.map(key => {
          const def = defs[key] ?? { label: key, description: "" };
          const label = ((key === "damaging") && die(pl)) ? `${def.label} (${die(pl)})` : def.label;
          return `
          <label class="checkbox" data-tooltip="${escape(def.description)}" data-tooltip-direction="LEFT">
            <input type="checkbox" name="barrierProp" value="${escape(key)}"${before.includes(key) ? " checked" : ""}/>
            <span>${escape(label)}</span>
          </label>`;
        }).join("");
      }
      const chosen = ticked(root);
      const full = chosen.length >= max;
      for ( const box of props.querySelectorAll('input[name="barrierProp"]') ) box.disabled = full && !box.checked;
      root.querySelector("[data-barrier-hint]").textContent = max
        ? `Choose ${max} at power level ${pl}${chosen.length ? ` (${chosen.length} chosen)` : ""}.`
        : `Power level ${pl} is too low to choose properties.`;

      // The Baneful bane and its level, once Baneful is ticked.
      const baneful = chosen.includes("baneful");
      const baneSelect = root.querySelector('select[name="barrierBane"]');
      if ( baneSelect.dataset.drawnFor !== String(pl) ) {
        const previous = baneSelect.value;
        baneSelect.dataset.drawnFor = String(pl);
        baneSelect.innerHTML = `<option value="">— None —</option>${documentOptions(
          banes.filter(b => b.levels[0] <= pl).sort((a, b) => (a.levels[0] - b.levels[0]) || a.name.localeCompare(b.name)), previous)}`;
      }
      show(root.querySelector("[data-barrier-bane-row]"), baneful);
      const bane = baneful ? pickedBane(root) : null;
      const levels = bane ? bane.levels.filter(l => l <= pl) : [];
      const plSelect = root.querySelector('select[name="barrierBanePl"]');
      const drawn = `${bane?.uuid ?? ""}:${levels.join(",")}`;
      if ( plSelect.dataset.drawnFor !== drawn ) {
        plSelect.dataset.drawnFor = drawn;
        plSelect.innerHTML = levelOptions(levels, whole(plSelect.value));
      }
      show(root.querySelector("[data-barrier-bane-pl-row]"), levels.length > 0);

      // A line is counted in lines; a cone or a cube has a length.
      const line = root.querySelector('select[name="areaShape"]')?.value === "line";
      show(root.querySelector("[data-area-lines-row]"), line);
      show(root.querySelector("[data-area-length-row]"), !line);
    },
    read: (root, pl) => {
      const props = ticked(root).filter(key => pool(pl).includes(key)).slice(0, count(pl));
      const bane = props.includes("baneful") ? pickedBane(root) : null;
      const banePl = whole(root.querySelector('select[name="barrierBanePl"]')?.value);
      const hasBane = !!bane && (banePl > 0) && (banePl <= pl);
      return {
        barrier: {
          properties: props.join(","),
          damageDie: die(pl),
          baneUuid: hasBane ? bane.uuid : "",
          baneName: hasBane ? bane.name : "",
          banePowerLevel: hasBane ? banePl : 0,
          powerLevel: pl
        },
        area: {
          shape: root.querySelector('select[name="areaShape"]')?.value ?? "cone",
          length: Math.max(5, Math.round(whole(root.querySelector('input[name="areaLength"]')?.value) / 5) * 5),
          lines: Math.max(1, whole(root.querySelector('input[name="areaLines"]')?.value))
        }
      };
    }
  };
}

/**
 * Summon Creature: how many creatures, and a minion of the boon's power level or
 * lower for each, from the summoned monsters folder (posted to chat as chips to
 * drag onto the scene).
 * @returns {Row}
 */
function summonRows(actor, id) {
  const minions = summonableMinions(actor);
  const folders = new Set(minions.map(m => m.folder));
  const number = root => Math.min(20, Math.max(1, whole(root.querySelector('input[name="summonCount"]')?.value) || 1));
  const slots = root => [...root.querySelectorAll('select[name="summonSlot"]')].map(select => select.value);
  return {
    html: `
      <div class="form-group">
        <label for="${id("summon-count")}">Creatures${tip("How many creatures are summoned. Each one after the first is a multi-targeting disadvantage of 2 on the invocation.")}</label>
        <div class="form-fields"><input id="${id("summon-count")}" type="number" name="summonCount" min="1" max="20" step="1" value="1"/></div>
      </div>
      <div class="ol-invocation-subjects" data-summon-slots></div>
      <p class="hint ol-invocation-note" data-summon-hint></p>`,
    // The slots follow the count as it is typed, not only once the box is left.
    wire: (root, refresh) => root.querySelector('input[name="summonCount"]')?.addEventListener("input", refresh),
    sync: (root, pl) => {
      const count = number(root);
      const usable = minions.filter(m => m.powerLevel <= pl);
      const box = root.querySelector("[data-summon-slots]");
      const drawn = `${count}:${pl}`;
      if ( box.dataset.drawnFor !== drawn ) {
        const before = slots(root);
        box.dataset.drawnFor = drawn;
        box.innerHTML = Array.from({ length: count }, (_, i) => `
          <div class="form-group">
            <label for="${id(`summon-${i}`)}">Creature ${i + 1}</label>
            <div class="form-fields">
              <select id="${id(`summon-${i}`)}" name="summonSlot"><option value="">— None —</option>${usable.map(m =>
                `<option value="${escape(m.uuid)}"${m.uuid === before[i] ? " selected" : ""}>${escape(m.name)} (PL ${m.powerLevel})${(folders.size > 1) ? ` — ${escape(m.folder)}` : ""}</option>`).join("")}</select>
            </div>
          </div>`).join("");
      }
      root.querySelector("[data-summon-hint]").textContent = !minions.length
        ? "The summoned monsters folder holds no minion. File minions in it (system settings: Summoned Monsters Folder)."
        : !usable.length
          ? `The summoned monsters folder has no minion of power level ${pl} or lower.`
          : "Applying posts each creature to chat, to drag onto the scene.";
    },
    read: root => ({ summon: slots(root).filter(Boolean) })
  };
}

/** A line of plain text among the rows. @returns {Row} */
const noteRow = text => ({ html: `<p class="hint ol-invocation-note">${escape(text)}</p>` });

/* -------------------------------------------- */
/*  The dialog                                  */
/* -------------------------------------------- */

/**
 * Open the dialog made of `rows` and return their answers merged into one
 * object, or null when it is dismissed.
 * @param {object} config
 * @param {Actor} config.actor
 * @param {Item} config.item          The bane or boon.
 * @param {Row[]} config.rows
 * @param {string} [config.intro]     HTML of the first line; a default says who gets what.
 * @param {string} [config.confirm]   The label of the confirming button.
 * @returns {Promise<object|null>}
 */
async function promptRows({ actor, item, rows, intro = "", confirm = "" }) {
  const bane = item.type === "bane";
  rows = rows.filter(Boolean);
  const level = root => whole(root.querySelector('[name="powerLevel"]')?.value) || whole(item.system?.powerLevel);
  const read = root => Object.assign({}, ...rows.map(row => row.read?.(root, level(root)) ?? {}));
  intro ||= bane
    ? `Afflict <strong>${escape(actor.name)}</strong> with <strong>${escape(item.name)}</strong>.`
    : `Grant <strong>${escape(item.name)}</strong> to <strong>${escape(actor.name)}</strong>.`;

  const result = await OpenLegendDialog.wait({
    window: { title: `${item.name} — ${actor.name}`, icon: bane ? "fa-solid fa-skull" : "fa-solid fa-hand-sparkles" },
    classes: ["openlegend", "ol-invocation-dialog"],
    position: { width: 460 },
    content: `
      <p class="ol-invocation-intro">${item.img ? `<img src="${escape(item.img)}" alt=""/>` : ""}<span>${intro}</span></p>
      ${rows.map(row => row.html).join("")}`,
    rejectClose: false,
    render: (event, dialog) => {
      const root = dialog.element;
      const refresh = () => { for ( const row of rows ) row.sync?.(root, level(root)); };
      root.addEventListener("change", refresh);
      for ( const row of rows ) row.wire?.(root, refresh);
      refresh();
    },
    buttons: [
      // An object, so the answer can never be mistaken for a button's name.
      { action: "apply", label: confirm || (bane ? "Apply Bane" : "Grant Boon"), icon: bane ? "fas fa-skull" : "fas fa-hand-sparkles",
        default: true, callback: (event, button, dialog) => read(dialog.element) },
      { action: "cancel", label: "Cancel", icon: "fas fa-xmark", callback: () => null }
    ]
  });
  return (result && (typeof result === "object")) ? result : null;
}

/** Every bane or boon on offer with its power levels, for a box inside the dialog. */
async function documentsWithLevels(kind) {
  const docs = await selectableDocuments(kind, PACKS[kind]);
  return docs.map(doc => ({
    uuid: doc.uuid, name: doc.name, img: doc.img, kind,
    levels: invocationLevelChoices(doc).map(choice => choice.level)
  })).sort((a, b) => a.name.localeCompare(b.name));
}

/* -------------------------------------------- */
/*  Applying                                    */
/* -------------------------------------------- */

/**
 * Ask what a bane needs and apply it.
 * @param {Actor} actor
 * @param {Item} bane
 * @returns {Promise<boolean>}  False when the dialog was dismissed.
 */
async function applyBane(actor, bane) {
  const base = whole(bane.system?.powerLevel);
  // Immune (Bane Resistance): nothing to ask, the apply says so.
  if ( CONFIG.OPENLEGEND?.baneResistance?.(actor, bane.name)?.immune ) {
    await applyBaneToActor(actor, bane.uuid, base, false);
    return true;
  }
  const existing = actor.effects.find(e => e.flags?.openlegend?.fromBane === bane.name) ?? null;
  const stacking = (bane.effects?.contents ?? []).some(e => e.flags?.openlegend?.stacking);
  // One per character, unless it stacks: the apply reports the one already there.
  // A stack at its top level has nowhere to go either.
  const stack = (stacking && existing?.flags?.openlegend?.stacking) ? existing : null;
  const topped = !!stack && (whole(stack.flags.openlegend.stackLevel) >= stackingMax(stack));
  if ( (existing && !stack) || topped ) {
    await applyBaneToActor(actor, bane.uuid, base, false);
    return true;
  }
  // Polymorph asks in its own dialog: the form, the power level, and Potent.
  if ( isPolymorphBane(bane) ) {
    await applyBaneToActor(actor, bane.uuid, null, false, { askPotent: true });
    return true;
  }

  const uid = foundry.utils.randomID();
  const id = key => `ol-invocation-${uid}-${key}`;
  const nullify = bane.name === "Nullify";
  const provoked = (bane.name === "Provoked") && game.settings.get(SYSTEM_ID, "provokedAutomation");
  const effectData = pl => baneActiveEffectData(bane, pl);
  const asksSubjects = invocationLevelChoices(bane).some(choice => effectDataRequests(effectData(choice.level)).length);
  const result = await promptRows({
    actor, item: bane,
    rows: [
      stacking ? stackRow(bane, actor, stack) : levelRow(bane, id),
      nullify ? null : potentRow(actor, id, !!stack?.flags?.openlegend?.potent),
      // A raised stack keeps the subjects it has.
      (asksSubjects && !stack) ? subjectRows(effectData, id) : null,
      provoked ? provokerRow(actor, id) : null,
      nullify ? noteRow("Instantaneous: it leaves nothing on the target. You are then asked which boon of that power level or lower it cancels.") : null
    ]
  });
  if ( !result ) return false;
  await applyBaneToActor(actor, bane.uuid, result.powerLevel, !!result.potent, {
    ...(provoked ? { provoker: result.provoker ?? null } : {}),
    subjects: result.subjects ?? null
  });
  return true;
}

/**
 * Ask what a boon needs and grant it.
 * @param {Actor} actor
 * @param {Item} boon
 * @returns {Promise<boolean>}  False when the dialog was dismissed.
 */
async function applyBoon(actor, boon) {
  const cfg = CONFIG.OPENLEGEND ?? {};
  const base = whole(boon.system?.powerLevel);
  // Canceled by Nullify for a minute: nothing to ask, the grant says so.
  if ( boonBlocker(actor, boon.name) ) {
    await applyBoonToActor(actor, boon.uuid, base);
    return true;
  }
  // Shapeshift asks in its own dialog: the form, the power level, the Alteration score.
  if ( isShapeshiftBoon(boon) ) {
    await applyBoonToActor(actor, boon.uuid, null);
    return true;
  }
  const existing = actor.effects.find(e => e.flags?.openlegend?.fromBoon === boon.name) ?? null;
  const visibility = isVisibilityBoon(boon);
  // Granted again, Invisible and Concealment only take a new list of who sees.
  if ( existing && visibility ) {
    const result = await promptRows({
      actor, item: boon,
      intro: `<strong>${escape(actor.name)}</strong> already has <strong>${escape(boon.name)}</strong>: change who still sees the token.`,
      confirm: "Update",
      rows: [visibilityRow(actor, existing.flags?.openlegend?.visibilityAllow ?? null)]
    });
    if ( !result ) return false;
    await applyBoonToActor(actor, boon.uuid, base, { visibilityAllow: result.visibilityAllow });
    return true;
  }
  // One per character: the grant reports the one already there.
  if ( existing ) {
    await applyBoonToActor(actor, boon.uuid, base);
    return true;
  }

  const uid = foundry.utils.randomID();
  const id = key => `ol-invocation-${uid}-${key}`;
  const aura = isNamed(boon, "aura");
  const barrier = isNamed(boon, cfg.BARRIER_BOON_NAME ?? "barrier");
  const resistance = isNamed(boon, cfg.RESISTANCE_BOON_NAME ?? "resistance");
  const detection = isNamed(boon, "detection");
  const summon = isSummonBoon(boon);
  const restoration = isNamed(boon, "restoration");
  // An instantaneous boon with dice (Heal) is rolled, not left on the target.
  const rolled = /instant/i.test(String(boon.system?.duration ?? ""))
    && invocationLevelChoices(boon).some(choice => invocationRollFor(boon, choice.level));
  const effectData = pl => boonActiveEffectData(boon, pl);
  const asksSubjects = !restoration && !rolled
    && invocationLevelChoices(boon).some(choice => effectDataRequests(effectData(choice.level)).length);
  // The banes and boons offered inside the dialog, with their levels. An aura
  // radiates neither another Aura nor Shapeshift, which needs a form each time.
  const banes = (aura || barrier) ? await documentsWithLevels("bane") : [];
  const boons = aura
    ? (await documentsWithLevels("boon")).filter(doc => (lower(doc.name) !== "aura") && !isShapeshiftBoon(doc))
    : [];

  const result = await promptRows({
    actor, item: boon,
    rows: [
      levelRow(boon, id),
      asksSubjects ? subjectRows(effectData, id) : null,
      detection ? detectionRow(id) : null,
      visibility ? visibilityRow(actor) : null,
      resistance ? resistanceRow(id) : null,
      aura ? auraRows(actor, [...banes, ...boons], id) : null,
      barrier ? barrierRows(banes, id) : null,
      summon ? summonRows(actor, id) : null,
      restoration ? noteRow("Instantaneous: every bane of that power level or lower is cured, and nothing is left on the target.")
        : rolled ? noteRow("Instantaneous: its dice are rolled and posted to chat, with a button to apply the healing.")
        : null
    ]
  });
  if ( !result ) return false;

  await applyBoonToActor(actor, boon.uuid, result.powerLevel, {
    aura: result.aura ?? null,
    barrier: result.barrier ?? null,
    resistanceType: result.resistanceType || null,
    detectionType: result.detectionType || null,
    visibilityAllow: result.visibilityAllow ?? null,
    subjects: result.subjects ?? null
  });

  // Barrier: its area, as the template an area action's chat card carries.
  if ( result.area ) {
    const sys = { targets: "area", area: result.area };
    const template = cfg.areaTemplateData ? cfg.areaTemplateData(sys) : null;
    if ( template ) {
      await ChatMessage.create({
        speaker: ChatMessage.getSpeaker({ actor }),
        content: `<p><strong>${escape(boon.name)}</strong> (PL ${result.powerLevel}): place its area.</p>${renderTemplateHandle(null, sys, template)}`
      });
    }
  }
  // Summon Creature: each creature as a chip to drag onto the scene, as on a
  // Summon action's chat card.
  if ( result.summon?.length ) {
    const chips = renderSummonHandles({
      actionCategory: "boon", boonName: boon.name, targets: "summon",
      summonCount: result.summon.length, summonActors: result.summon
    });
    await ChatMessage.create({
      speaker: ChatMessage.getSpeaker({ actor }),
      content: `<p><strong>${escape(boon.name)}</strong> (PL ${result.powerLevel})</p>${chips}`
    });
  }
  return true;
}

/**
 * Put a bane or a boon picked from a list on an actor: ask for its power level
 * and for whatever else it needs, in one dialog, then apply it. A GM may do it to
 * anyone; a player only to a character they own.
 * @param {Actor} actor   The character it goes on (a token's actor).
 * @param {string} uuid   The bane or boon Item's UUID.
 * @returns {Promise<boolean>}  Whether it went as far as the apply (false when
 *   refused or dismissed).
 */
export async function applyInvocation(actor, uuid) {
  if ( !actor ) {
    ui.notifications?.warn("This token has no actor to put a bane or boon on.");
    return false;
  }
  if ( !game.user?.isGM && !actor.isOwner ) {
    ui.notifications?.warn("Only a GM can put a bane or boon on that character.");
    return false;
  }
  const item = await fromUuid(uuid).catch(() => null);
  if ( item?.type === "bane" ) return applyBane(actor, item);
  if ( item?.type === "boon" ) return applyBoon(actor, item);
  ui.notifications?.warn("That bane or boon no longer exists.");
  return false;
}
