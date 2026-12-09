/**
 * Companion feat (SRD: Companion I–III) — a separate, linked Actor of type "companion".
 *
 * Taking the Companion feat creates a real `companion` Actor (its own sheet, attributes,
 * feats, token), linked to the parent character by UUID. The companion's attribute- and
 * feat-point budgets derive from the feat's TIER and the PARENT's level:
 *   Attributes:  Tier 1 & 2 → 20 + 4 × parentLevel;   Tier 3 → 30 + 6 × parentLevel.
 *   Feat points: Tier 1 → 0;  Tier 2 → 3;  Tier 3 → 3, and the parent may additionally
 *                spend its OWN feat points to grant feats to the companion (tracked on
 *                the companion as `grantedFeatPoints`, subtracted from the parent's
 *                own feat budget — advisory).
 *
 * The feat↔companion link is 1:1: the feat stores the companion's uuid
 * (flags.openlegend.companionUuid); the companion stores the parent's uuid + the feat's
 * id (system.companion.parentUuid / system.companion.featId). Raising/lowering the feat
 * syncs the companion's tier. Removing the feat asks what becomes of its companion: it
 * is deleted too, or kept as it is and merely unlinked (see {@link settleCompanionOnFeatRemoval}).
 *
 * The link is also made the other way round: an EXISTING companion dropped on a
 * character / NPC / boss / mount sheet gives that actor a Companion feat for it, at the
 * companion's own tier (see {@link adoptCompanion}).
 */

import * as Forms from "./forms.mjs";
import { OpenLegendDialog } from "./helpers/dialog.mjs";

/** The compendium base name of the Companion feat. */
export const COMPANION_FEAT = "Companion (I - III)";

/** The compendium the Companion feat is read from. */
const FEATS_PACK = "tomucatos-open-legend-rpg-system.feats";

/** Actor types whose sheet takes a dropped companion (gaining a Companion feat for it). */
export const COMPANION_PARENT_TYPES = ["character", "npc", "boss", "mount"];

/** Whether an item is the Companion feat (matched by baseName). */
export function isCompanionFeat(item) {
  const sys = item?.system ?? {};
  return (item?.type === "feat") && ((sys.baseName || item.name) === COMPANION_FEAT);
}

/** The owned Companion feat items on an actor. */
export function companionFeats(actor) {
  return (actor?.items ?? []).filter(isCompanionFeat);
}

/** The feat's tier (1–3), clamped. */
export function featTier(feat) {
  return Math.max(1, Math.min(3, Math.floor(Number(feat?.system?.purchasedTier) || 1)));
}

/**
 * Resolve the parent (owning character) of a companion actor from its stored uuid.
 * @param {Actor} companionActor
 * @returns {Actor|null}
 */
export function companionParent(companionActor) {
  const uuid = companionActor?.system?.companion?.parentUuid;
  if ( !uuid ) return null;
  try { return fromUuidSync(uuid) ?? null; } catch { return null; }
}

/**
 * The companion's attribute- and feat-point allowances, by tier + parent level (SRD).
 * @param {number} tier         The companion's tier (1–3).
 * @param {number} parentLevel  The parent character's level.
 * @returns {{tier:number, attributePoints:number, featPoints:number}}
 */
export function companionBudget(tier, parentLevel) {
  const t = Math.max(1, Math.min(3, Math.floor(Number(tier) || 1)));
  const lvl = Math.max(1, Math.floor(Number(parentLevel) || 1));
  const attributePoints = (t >= 3) ? (30 + (6 * lvl)) : (20 + (4 * lvl));
  const featPoints = (t >= 2) ? 3 : 0;            // base feat points; granted points added by callers
  return { tier: t, attributePoints, featPoints };
}

/** A companion actor's own tier (1–3), clamped. */
export function companionTier(companionActor) {
  return Math.max(1, Math.min(3, Math.floor(Number(companionActor?.system?.companion?.tier) || 1)));
}

/**
 * Feat points the parent has granted to ONE companion (Tier 3 "spend your own feat
 * points" — stored on the companion as system.companion.grantedFeatPoints). Only a
 * Tier 3 companion can be granted any: below that the stored number is neither shown
 * on the companion's sheet nor added to its feat points, so it costs the parent nothing.
 * @param {Actor} companionActor
 * @returns {number}
 */
export function grantedFeatPoints(companionActor) {
  if ( !companionActor || (companionTier(companionActor) < 3) ) return 0;
  return Math.max(0, Math.floor(Number(companionActor.system?.companion?.grantedFeatPoints) || 0));
}

/**
 * Feat points the parent has granted to its companions, summed across all of the
 * parent's linked companions (see {@link grantedFeatPoints}). Reduces the parent's own
 * feat budget.
 * @param {Actor} parentActor
 * @returns {number}
 */
export function grantedFeatPointsByParent(parentActor) {
  let total = 0;
  for ( const feat of companionFeats(parentActor) ) {
    total += grantedFeatPoints(companionForFeat(parentActor, feat));
  }
  return total;
}

/**
 * The companion Actor linked to a given Companion feat. Resolves by the feat's stored
 * `flags.openlegend.companionUuid`; falls back to scanning world actors for a companion
 * whose `system.companion.featId` points back at this feat (so the link survives a
 * missing/stale forward flag).
 * @param {Actor} actor  The feat's owner (parent).
 * @param {Item} feat
 * @returns {Actor|null}
 */
export function companionForFeat(actor, feat) {
  const uuid = feat?.flags?.openlegend?.companionUuid;
  if ( uuid ) {
    let comp = null;
    try { comp = fromUuidSync(uuid) ?? null; } catch { comp = null; }
    if ( comp ) return comp;
  }
  // Fallback: find a companion that links back to this feat.
  const featId = feat?.id;
  if ( featId ) {
    const back = (game.actors?.contents ?? []).find(a =>
      (a.type === "companion") && (a.system?.companion?.featId === featId)
      && (a.system?.companion?.parentUuid === actor?.uuid));
    if ( back ) return back;
  }
  return null;
}

/**
 * Create a companion Actor linked to `parent`, seeded from the feat's chosen name and
 * tier, with level = the parent's level. Returns the created actor (or null).
 * GM-only (creating world actors).
 * @param {Actor} parent
 * @param {object} opts
 * @param {string} [opts.name]    Companion name (from the feat's "Companion name" choice).
 * @param {number} [opts.tier]    Companion tier (the feat's purchased tier).
 * @param {string} [opts.featId]  The Companion feat's id (back-link).
 * @returns {Promise<Actor|null>}
 */
export async function createCompanion(parent, { name = "", tier = 1, featId = "" } = {}) {
  if ( !game.user?.isGM && !parent?.isOwner ) {
    ui.notifications?.warn("Ask the GM to create the linked companion.");
    return null;
  }
  const label = String(name || "").trim() || `${parent.name}'s Companion`;
  const pt = parent.prototypeToken?.toObject?.() ?? {};
  delete pt.actorId;
  const [companion] = await Actor.implementation.createDocuments([{
    name: label,
    type: "companion",
    img: parent.img,
    folder: parent.folder?.id ?? null,
    ownership: foundry.utils.deepClone(parent.ownership ?? {}),
    prototypeToken: pt,
    system: {
      level: Number(parent.system?.level ?? 1),
      companion: {
        tier: Math.max(1, Math.min(3, Math.floor(Number(tier) || 1))),
        parentUuid: parent.uuid,
        featId,
        grantedFeatPoints: 0
      }
    }
  }]);
  return companion ?? null;
}

/**
 * Set a companion's tier (1–3) — called when the parent's Companion feat tier changes.
 * @param {Actor} companionActor
 * @param {number} tier
 */
export async function setCompanionTier(companionActor, tier) {
  if ( !companionActor ) return;
  const t = Math.max(1, Math.min(3, Math.floor(Number(tier) || 1)));
  if ( companionActor.system?.companion?.tier !== t ) {
    await companionActor.update({ "system.companion.tier": t });
  }
}

/**
 * Change tier FROM the companion sheet's selector: set the companion's tier AND keep
 * the parent's linked Companion feat's purchasedTier in sync (so the two never diverge).
 * Resolves the feat by the companion's stored featId (falling back to the parent's
 * feat whose companionUuid points back here).
 * @param {Actor} companionActor
 * @param {number} tier
 */
export async function setTierFromCompanion(companionActor, tier) {
  if ( !companionActor ) return;
  if ( !game.user?.isGM && !companionActor.isOwner ) return;
  const t = Math.max(1, Math.min(3, Math.floor(Number(tier) || 1)));
  await setCompanionTier(companionActor, t);

  const parent = companionParent(companionActor);
  if ( !parent ) return;
  const featId = companionActor.system?.companion?.featId;
  let feat = featId ? parent.items.get(featId) : null;
  if ( !feat ) feat = companionFeats(parent).find(f => f.flags?.openlegend?.companionUuid === companionActor.uuid) ?? null;
  if ( feat && (Number(feat.system?.purchasedTier) !== t) ) {
    await feat.update({ "system.purchasedTier": t });
  }
}

/* -------------------------------------------- */
/*  Adopting an existing companion              */
/* -------------------------------------------- */

/**
 * The Companion feats of `actor` that stand for `companionActor`: its live feat items,
 * plus the serialized ones held by its stored alternate forms (a form's feats only
 * exist as items while it is the active form, whose own stored copy is skipped — the
 * live items are the truth for it).
 * @param {Actor} actor
 * @param {Actor} companionActor
 * @returns {{live: Item[], stored: string[]}}  The live feats, and the ids of the stored ones.
 */
export function featsLinkedTo(actor, companionActor) {
  const uuid = companionActor?.uuid;
  if ( !actor || !uuid ) return { live: [], stored: [] };
  const live = companionFeats(actor).filter(f => companionForFeat(actor, f)?.uuid === uuid);
  const activeId = Forms.activeFormId(actor);
  const stored = [];
  for ( const form of (actor.flags?.openlegend?.forms ?? []) ) {
    if ( !form || (form.id === activeId) ) continue;
    for ( const item of (form.items ?? []) ) {
      if ( isCompanionFeat(item) && (item.flags?.openlegend?.companionUuid === uuid) ) stored.push(item._id);
    }
  }
  return { live, stored };
}

/**
 * Every actor that holds a Companion feat for `companionActor`: the parent its own
 * back-link names, and any world actor whose feat points at it (so a companion whose
 * back-link went stale is found all the same).
 * @param {Actor} companionActor
 * @returns {Array<{actor: Actor, live: Item[], stored: string[]}>}
 */
export function companionHolders(companionActor) {
  const holders = new Map();
  const consider = actor => {
    if ( !actor || holders.has(actor.uuid) ) return;
    const feats = featsLinkedTo(actor, companionActor);
    if ( feats.live.length || feats.stored.length ) holders.set(actor.uuid, { actor, ...feats });
  };
  consider(companionParent(companionActor));
  for ( const actor of (game.actors?.contents ?? []) ) consider(actor);
  return [...holders.values()];
}

/**
 * The Companion feat as plain item data: the compendium's, or a world copy of it when
 * the compendium is missing or lacks it. Null when neither exists.
 * @returns {Promise<object|null>}
 */
async function companionFeatSource() {
  const pack = game.packs?.get(FEATS_PACK);
  if ( pack ) {
    const index = await pack.getIndex();
    const entry = index.find(e => e.name === COMPANION_FEAT);
    const doc = entry ? await pack.getDocument(entry._id) : null;
    if ( doc ) return doc.toObject();
  }
  const world = (game.items?.contents ?? []).find(isCompanionFeat);
  return world ? world.toObject() : null;
}

/**
 * Item data for the Companion feat that stands for an EXISTING companion: the feat at
 * the companion's own tier, named after the companion (as its "Companion name" choice)
 * and already carrying the link to it.
 * @param {Actor} companionActor
 * @param {object} source  The Companion feat's item data (see companionFeatSource).
 * @returns {object}
 */
function featDataForCompanion(companionActor, source) {
  const data = foundry.utils.deepClone(source);
  delete data._id;
  const maxTier = Math.max(1, Number(data.system?.maxTier ?? 3));
  data.system = {
    ...(data.system ?? {}),
    baseName: COMPANION_FEAT,
    purchasedTier: Math.min(maxTier, companionTier(companionActor)),
    choice: { ...(data.system?.choice ?? {}), value: companionActor.name }
  };
  data.name = `${COMPANION_FEAT} — ${companionActor.name}`;
  foundry.utils.setProperty(data, "flags.openlegend.companionUuid", companionActor.uuid);
  return data;
}

/**
 * Give `parent` a Companion feat for an EXISTING companion actor — the companion was
 * dropped on the parent's sheet. The feat mirrors the companion's own tier and the two
 * are linked both ways, exactly as when the feat creates its companion: from then on
 * their tiers stay in step, and the feat points granted to a Tier 3 companion come out
 * of the parent's feat budget (see {@link grantedFeatPointsByParent}).
 *
 *   - A companion dragged from a compendium is imported into the world first, into the
 *     parent's folder and with the parent's owners (like a companion the feat creates).
 *   - A companion that is ANOTHER actor's is moved, after a confirmation: that actor
 *     loses its Companion feat for it. The companion itself is left as it is.
 *   - A Companion feat the parent already has under the companion's name, but which is
 *     linked to no companion, is linked (and set to the companion's tier) instead of
 *     adding a second feat.
 *
 * @param {Actor} parent      The actor gaining the companion (see COMPANION_PARENT_TYPES).
 * @param {Actor} companion   The dropped companion actor.
 * @param {object} [opts]
 * @param {string|null} [opts.formId]  Put the feat in this stored alternate form (the
 *                                     one the sheet is previewing) rather than on the
 *                                     live actor.
 * @returns {Promise<Item|null>}  The parent's live Companion feat for the companion;
 *                                null when nothing was linked, or when the feat went
 *                                into a stored form.
 */
export async function adoptCompanion(parent, companion, { formId = null } = {}) {
  if ( !parent || (companion?.type !== "companion") ) return null;
  if ( !COMPANION_PARENT_TYPES.includes(parent.type) || !parent.isOwner ) return null;
  const esc = s => foundry.utils.escapeHTML(String(s ?? ""));
  const fromPack = !!companion.pack;
  let holders = [];

  if ( fromPack ) {
    if ( !Actor.implementation.canUserCreate(game.user) ) {
      ui.notifications?.warn(`Ask the GM to import ${companion.name} from the compendium first.`);
      return null;
    }
  } else {
    if ( !companion.isOwner ) {
      ui.notifications?.warn(`You must own ${companion.name} to make it ${parent.name}'s companion.`);
      return null;
    }
    const here = featsLinkedTo(parent, companion);
    if ( here.live.length || here.stored.length ) {
      ui.notifications?.info(`${companion.name} is already ${parent.name}'s companion.`);
      return here.live[0] ?? null;
    }
    // Another actor's companion: moving it takes that actor's Companion feat away.
    holders = companionHolders(companion);
    if ( holders.length ) {
      const names = holders.map(h => h.actor.name).join(", ");
      if ( holders.some(h => !h.actor.isOwner) ) {
        ui.notifications?.warn(`${companion.name} is ${names}'s companion. Ask the GM to move it.`);
        return null;
      }
      const ok = await OpenLegendDialog.confirm({
        window: { title: "Move Companion" },
        content: `<p><strong>${esc(companion.name)}</strong> is <strong>${esc(names)}</strong>'s companion.</p>
          <p>Making it <strong>${esc(parent.name)}</strong>'s companion removes the Companion feat from <strong>${esc(names)}</strong>. The companion itself is kept as it is.</p>
          <p>Move <strong>${esc(companion.name)}</strong> to <strong>${esc(parent.name)}</strong>?</p>`,
        rejectClose: false, modal: true
      }).catch(() => false);
      if ( !ok ) return null;
    }
  }

  // A Companion feat already taken under this companion's name, linked to none.
  const norm = s => String(s ?? "").trim().toLowerCase();
  const spare = formId ? null : companionFeats(parent).find(f =>
    !companionForFeat(parent, f) && (norm(f.system?.choice?.value) === norm(companion.name)));
  const source = spare ? null : await companionFeatSource();
  if ( !spare && !source ) {
    ui.notifications?.warn(`The "${COMPANION_FEAT}" feat was not found in the Feats compendium.`);
    return null;
  }

  for ( const holder of holders ) {
    const ids = holder.live.map(f => f.id);
    if ( ids.length ) await holder.actor.deleteEmbeddedDocuments("Item", ids);
    for ( const id of [...ids, ...holder.stored] ) await Forms.removeItemFromStoredForms(holder.actor, id);
  }

  if ( fromPack ) {
    companion = await game.actors.importFromCompendium(game.packs.get(companion.pack), companion.id, {
      folder: parent.pack ? null : (parent.folder?.id ?? null),
      ownership: foundry.utils.deepClone(parent.ownership ?? {})
    }, { clearOwnership: false });
    if ( !companion ) return null;
  }

  const tier = companionTier(companion);
  let feat = null;
  let featId = "";
  if ( spare ) {
    const maxTier = Math.max(1, Number(spare.system?.maxTier ?? 3));
    // update() not setFlag(): the bare "openlegend" flag scope fails setFlag's validation.
    await spare.update({
      "system.purchasedTier": Math.min(maxTier, tier),
      "flags.openlegend.companionUuid": companion.uuid
    });
    feat = spare;
    featId = spare.id;
  } else {
    const data = featDataForCompanion(companion, source);
    if ( formId ) featId = (await Forms.addItemToForm(parent, formId, data)) ?? "";
    else {
      [feat] = await parent.createEmbeddedDocuments("Item", [data]);
      featId = feat?.id ?? "";
    }
  }
  if ( !featId ) return null;

  await companion.update({
    "system.companion.parentUuid": parent.uuid,
    "system.companion.featId": featId
  });

  const granted = grantedFeatPoints(companion);
  ui.notifications?.info(`${companion.name} is now ${parent.name}'s companion: Companion feat at Tier ${tier}`
    + (granted ? `, with ${granted} feat point${granted === 1 ? "" : "s"} granted to it.` : "."));
  return feat;
}

/* -------------------------------------------- */
/*  Removing a Companion feat                   */
/* -------------------------------------------- */

/**
 * Free a companion from its parent: clear its back-link (parent uuid + feat id) and
 * leave everything else — attributes, feats, tier, granted feat points, token — as it
 * is. A freed companion can be dropped on a sheet again (see {@link adoptCompanion}).
 * A back-link that already names a DIFFERENT actor is left alone.
 * @param {Actor} companionActor
 * @param {Actor} [parent]  The actor letting it go.
 */
export async function releaseCompanion(companionActor, parent = null) {
  if ( !companionActor?.isOwner ) return;
  const link = companionActor.system?.companion ?? {};
  if ( !link.parentUuid && !link.featId ) return;
  if ( parent && link.parentUuid && (link.parentUuid !== parent.uuid) ) return;
  await companionActor.update({ "system.companion.parentUuid": "", "system.companion.featId": "" });
}

/**
 * A Companion feat is being removed from `parent`: ask whether its companion should be
 * deleted as well, and act on the answer.
 *   - Delete: the companion actor is deleted. Only offered to users who may delete it
 *     (Foundry reserves deleting actors for GMs and assistants); for anyone else the
 *     button is shown disabled, with the reason.
 *   - Keep: the companion is left exactly as it is and only unlinked from `parent`
 *     (see {@link releaseCompanion}), ready to be dropped on a sheet again.
 * The caller removes the feat itself, and only when this resolves true.
 * @param {Actor} parent     The feat's owner.
 * @param {Actor} companion  The feat's linked companion.
 * @returns {Promise<boolean>}  true → go on and remove the feat; false → cancelled.
 */
export async function settleCompanionOnFeatRemoval(parent, companion) {
  if ( !companion ) return true;
  const esc = s => foundry.utils.escapeHTML(String(s ?? ""));
  const name = esc(companion.name);
  const canDelete = !!companion.canUserModify?.(game.user, "delete");
  const choice = await OpenLegendDialog.wait({
    window: { title: "Remove Companion Feat" },
    classes: ["openlegend"],
    // Three buttons: room for each label on one line.
    position: { width: 540 },
    content: `<p>The <strong>Companion</strong> feat for <strong>${name}</strong> will be removed from <strong>${esc(parent?.name)}</strong>.</p>
      <p>Do you also want to delete <strong>${name}</strong> itself: its sheet, attributes, feats and token? Deleting it cannot be undone.</p>
      <p>If you keep it, <strong>${name}</strong> stays in the Actors sidebar exactly as it is, and can be dropped on a sheet to be a companion again.</p>
      ${canDelete ? "" : `<p class="hint"><i class="fas fa-lock"></i> Only a GM can delete ${name}. Ask them if you want it gone.</p>`}`,
    rejectClose: false,
    modal: true,
    buttons: [
      { action: "keep", label: "Keep Companion", icon: "fas fa-paw", default: true },
      { action: "delete", label: "Delete Companion", icon: "fas fa-trash", disabled: !canDelete,
        tooltip: canDelete ? "" : "Only a GM can delete the companion." },
      { action: "cancel", label: "Cancel", icon: "fas fa-times" }
    ]
  }).catch(() => null);

  if ( choice === "delete" ) {
    await companion.delete();
    return true;
  }
  if ( choice === "keep" ) {
    await releaseCompanion(companion, parent);
    ui.notifications?.info(`${companion.name} is no longer ${parent?.name}'s companion. Drop it on a sheet to make it a companion again.`);
    return true;
  }
  return false;                                   // cancelled / closed
}
