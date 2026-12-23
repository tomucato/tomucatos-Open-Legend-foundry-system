/**
 * World data migrations.
 *
 * Feats copied out of the system compendium (onto an actor, into the Items
 * sidebar, into an alternate form's stored snapshot) keep their OWN copy of
 * `system.tiers[].prerequisites`, so fixing the compendium never reaches them.
 * The steps here bring those copies up to date, once per world, when a GM logs
 * in. Progress is tracked in the world setting `dataVersion`. Every step is
 * tied to the release that needed it and runs only in a world coming from
 * before that release (see STEPS): never again afterwards, and not when a later
 * release adds a step of its own.
 *
 * This module imports nothing that needs Foundry to load (only the pure
 * helpers/effect-prompts.mjs and helpers/effect-hidden.mjs, and forms.mjs, which
 * touches Foundry only when its functions run), so the pure helpers can be run
 * outside it.
 */
import { migratePromptEffect } from "./helpers/effect-prompts.mjs";
import { hiddenFromShowIcon, migrateHiddenEffect } from "./helpers/effect-hidden.mjs";
import { activeFormId, ensureFormPerksFlaws, PERK_FLAW_TYPES } from "./forms.mjs";

const SETTING = "dataVersion";

/**
 * Compendium feats whose attribute prerequisites shipped (up to v1.1.4) as
 * alternatives although the rules require every one of them. Keyed by base
 * name → the attribute requirements exactly as they shipped. A copy is only
 * corrected while it still matches, so a feat the GM re-worked is left alone.
 */
const AND_ATTRIBUTE_FEATS = {
  "Mimic": [["alteration", 4], ["deception", 3]],
  "Two Weapon Brute": [["agility", 4], ["might", 5]]
};

/** "Mimic — Something" / "Lethal Strike (I - IX)" → the bare feat name. */
function featBaseName(name, system) {
  return String(system?.baseName || name || "")
    .replace(/\s+—\s.*$/, "")
    .replace(/\s*\(.*?\)\s*$/, "")
    .trim();
}

/**
 * Bring one prerequisite tier up to date. Returns the corrected copy, or null
 * when nothing needs to change.
 * @param {object} pre       A tier's `prerequisites`.
 * @param {Array}  [shipped] The feat's entry in AND_ATTRIBUTE_FEATS, if any.
 */
export function migratePrerequisites(pre, shipped) {
  if ( !pre || (typeof pre !== "object") ) return null;
  const attrs = Array.isArray(pre.attribute) ? pre.attribute : [];
  let changed = false;
  let allRequired = false;

  // The short-lived `attributeMode` flag ("all" = every attribute required)
  // became a per-attribute `join`.
  if ( "attributeMode" in pre ) {
    changed = true;
    allRequired = pre.attributeMode === "all";
  }

  // An untouched copy of a feat that should always have required them all.
  if ( !allRequired && shipped
    && (attrs.length === shipped.length)
    && attrs.every((a, i) => (a?.key === shipped[i][0]) && (Number(a?.min) === shipped[i][1]) && (a?.join !== "and")) ) {
    allRequired = true;
  }

  if ( allRequired && attrs.slice(1).some(a => a?.join !== "and") ) changed = true;
  if ( !changed ) return null;

  const { attributeMode, ...rest } = pre;
  return {
    ...rest,
    attribute: attrs.map((a, i) => (allRequired && (i > 0)) ? { ...a, join: "and" } : a)
  };
}

/**
 * Bring a feat's tiers up to date. Returns the new `system.tiers` array, or
 * null when nothing needs to change.
 * @param {string} name    The item's name.
 * @param {object} system  The item's system data (live or serialized).
 */
export function migrateFeatTiers(name, system) {
  const tiers = system?.tiers;
  if ( !Array.isArray(tiers) || !tiers.length ) return null;
  const shipped = AND_ATTRIBUTE_FEATS[featBaseName(name, system)];
  let changed = false;
  const out = tiers.map(t => {
    const pre = migratePrerequisites(t?.prerequisites, shipped);
    if ( !pre ) return t;
    changed = true;
    return { ...t, prerequisites: pre };
  });
  return changed ? out : null;
}

/** Item updates ([{_id, "system.tiers"}]) for the feats among `items`. */
function featUpdates(items) {
  const updates = [];
  for ( const item of (items ?? []) ) {
    if ( item.type !== "feat" ) continue;
    const tiers = migrateFeatTiers(item.name, item.toObject().system);
    if ( tiers ) updates.push({ _id: item.id, "system.tiers": tiers });
  }
  return updates;
}

/** Migrate an actor's owned feats and its stored alternate-form snapshots. */
async function migrateActor(actor) {
  let count = 0;
  const updates = featUpdates(actor.items);
  if ( updates.length ) {
    await actor.updateEmbeddedDocuments("Item", updates);
    count += updates.length;
  }

  // Alternate forms keep serialized feat items in flags.openlegend.forms.
  const forms = actor.flags?.openlegend?.forms;
  if ( Array.isArray(forms) ) {
    let stored = 0;
    const next = forms.map(f => ({
      ...f,
      items: (f.items ?? []).map(i => {
        if ( i?.type !== "feat" ) return i;
        const tiers = migrateFeatTiers(i.name, i.system);
        if ( !tiers ) return i;
        stored++;
        return { ...i, system: { ...i.system, tiers } };
      })
    }));
    if ( stored ) {
      await actor.update({ "flags.openlegend.forms": next });
      count += stored;
    }
  }
  return count;
}

/**
 * The 1.1.5 feat-prerequisite update, over the whole world: sidebar items,
 * actors (owned feats and alternate forms) and unlinked tokens on every scene.
 * Safe to run again: data that is already current is not touched.
 * @returns {Promise<number>} How many feats were updated.
 */
export async function migrateWorld() {
  let count = 0;
  const attempt = async (label, fn) => {
    try { count += await fn(); }
    catch ( err ) { console.error(`OpenLegend | Migration failed for ${label}:`, err); }
  };

  await attempt("world items", async () => {
    const updates = featUpdates(game.items);
    if ( updates.length ) await Item.updateDocuments(updates);
    return updates.length;
  });
  for ( const actor of game.actors ) {
    await attempt(`actor ${actor.name}`, () => migrateActor(actor));
  }
  for ( const scene of game.scenes ) {
    for ( const token of scene.tokens ) {
      if ( token.actorLink || !token.actor ) continue;
      await attempt(`token ${token.name} (${scene.name})`, () => migrateActor(token.actor));
    }
  }
  return count;
}

/* -------------------------------------------- */
/*  Prerequisites whose reading changed          */
/* -------------------------------------------- */

/*
 * Prerequisite rows are now read top to bottom, each row's "and" / "or"
 * combining it with everything above it, whatever its type; rows that belong
 * together are bracketed into an explicit group. Before that, attributes
 * directly under each other grouped by "and" on their own. A feat saved under
 * the old reading may therefore mean something else now, and nobody but its
 * author knows which meaning was intended: nothing is converted. The helpers
 * below only FIND those feats, so the GM can look at each one.
 *
 * An expression is a requirement's text, or { op: "and"|"or", a, b }.
 */

/** Combine parts ({join, expr}) top to bottom into one expression. */
function foldExpression(parts) {
  return parts.reduce((acc, p) => (acc === null) ? p.expr : { op: p.join, a: acc, b: p.expr }, null);
}

/** The rows read by the current rule, without groups. */
function currentExpression(rows) {
  return foldExpression(rows.map(r => ({ join: r.join, expr: r.text })));
}

/** The rows read the way they were before explicit groups existed. */
function legacyExpression(rows) {
  const terms = [];
  let run = null;
  for ( const r of rows ) {
    if ( r.type !== "attribute" ) { run = null; terms.push({ join: r.join, expr: r.text }); continue; }
    if ( !run ) { run = { join: r.join, groups: [] }; terms.push(run); }
    if ( (r.join === "and") && run.groups.length ) run.groups[run.groups.length - 1].push(r.text);
    else run.groups.push([r.text]);
  }
  for ( const t of terms ) {
    if ( !t.groups ) continue;
    t.expr = foldExpression(t.groups.map(g => ({
      join: "or",
      expr: foldExpression(g.map(text => ({ join: "and", expr: text })))
    })));
  }
  return foldExpression(terms);
}

function evaluateExpression(e, truth) {
  if ( typeof e === "string" ) return truth.get(e);
  const a = evaluateExpression(e.a, truth);
  return (e.op === "or") ? (a || evaluateExpression(e.b, truth)) : (a && evaluateExpression(e.b, truth));
}

function formatExpression(e, parent = null) {
  if ( typeof e === "string" ) return e;
  const text = `${formatExpression(e.a, e.op)} ${e.op} ${formatExpression(e.b, e.op)}`;
  return (parent && (parent !== e.op)) ? `(${text})` : text;
}

/**
 * Whether a prerequisite tier saved before explicit groups existed reads
 * differently now. Returns null when it does not (or when the tier was already
 * saved under the current rule, which always writes `groups`), otherwise how it
 * read before and how it reads now.
 * @param {object} pre   A tier's `prerequisites`.
 * @param {Array}  rows  Its rows, from FEATS.prerequisiteRows(pre).
 * @returns {{before: string, after: string}|null}
 */
export function prerequisiteReadingChange(pre, rows) {
  if ( !pre || (typeof pre !== "object") || Array.isArray(pre.groups) ) return null;
  const complete = (rows ?? [])
    .map(r => (r.type === "attribute")
      ? { ...r, text: (r.attribute?.key || r.attribute?.label) ? `${r.attribute.label || r.attribute.key} ${r.attribute.min}` : "" }
      : r)
    .filter(r => r.text);
  if ( complete.length < 3 ) return null;
  const before = legacyExpression(complete);
  const after = currentExpression(complete);
  const names = [...new Set(complete.map(r => r.text))];
  // Same result for every combination of met / unmet requirements?
  let differs = names.length > 16;
  for ( let bits = 0; !differs && (bits < (1 << names.length)); bits++ ) {
    const truth = new Map(names.map((n, i) => [n, !!(bits & (1 << i))]));
    differs = evaluateExpression(before, truth) !== evaluateExpression(after, truth);
  }
  return differs ? { before: formatExpression(before), after: formatExpression(after) } : null;
}

/** The tiers of a feat whose prerequisites read differently now. */
function changedTiers(system) {
  const rowsOf = CONFIG.OPENLEGEND?.prerequisiteRows;
  const tiers = Array.isArray(system?.tiers) ? system.tiers : [];
  if ( !rowsOf ) return [];
  return tiers.map((t, i) => {
    const change = prerequisiteReadingChange(t?.prerequisites, rowsOf(t?.prerequisites));
    return change ? { tier: i + 1, ...change } : null;
  }).filter(Boolean);
}

/** The tiers with every prerequisite marked as read by the current rule
 *  (rows in their present order, none grouped): the GM accepted the reading. */
function acceptedTiers(system) {
  const rowsOf = CONFIG.OPENLEGEND?.prerequisiteRows;
  return system.tiers.map(t => {
    const pre = t?.prerequisites;
    if ( !pre || (typeof pre !== "object") || Array.isArray(pre.groups) ) return t;
    const rows = rowsOf(pre);
    return { ...t, prerequisites: { ...pre, order: rows.map(r => r.type), groups: rows.map(() => false) } };
  });
}

/**
 * Find every feat in the world whose prerequisites were saved under the old
 * reading and mean something else now: sidebar items, actors' feats and
 * alternate forms, unlinked tokens and the world's own Item compendiums.
 * Nothing is changed. Each entry can be opened (when it has a sheet) or
 * accepted as it reads now.
 * @returns {Promise<Array<{name: string, where: string, tiers: Array, item: Item|null, accept: Function}>>}
 */
export async function findFeatsToReview() {
  const found = [];
  const addItem = (item, where) => {
    if ( item?.type !== "feat" ) return;
    const system = item.toObject().system;
    const tiers = changedTiers(system);
    if ( !tiers.length ) return;
    found.push({
      name: item.name, where, tiers, item,
      accept: () => item.update({ "system.tiers": acceptedTiers(system) })
    });
  };
  const addActor = (actor, where) => {
    for ( const item of actor.items ) addItem(item, where);
    // Alternate forms keep serialized feat items in flags.openlegend.forms.
    const forms = actor.flags?.openlegend?.forms;
    if ( !Array.isArray(forms) ) return;
    forms.forEach((form, fi) => (form?.items ?? []).forEach((stored, ii) => {
      if ( stored?.type !== "feat" ) return;
      const tiers = changedTiers(stored.system);
      if ( !tiers.length ) return;
      found.push({
        name: stored.name, tiers, item: null,
        where: `${where}, alternate form${form?.name ? ` "${form.name}"` : ""} (switch to that form to edit it)`,
        accept: () => {
          const next = foundry.utils.deepClone(actor.flags.openlegend.forms);
          const target = next?.[fi]?.items?.[ii];
          if ( !target || (target.name !== stored.name) ) return;
          target.system.tiers = acceptedTiers(target.system);
          return actor.update({ "flags.openlegend.forms": next });
        }
      });
    }));
  };

  for ( const item of game.items ) addItem(item, "Items sidebar");
  for ( const actor of game.actors ) addActor(actor, `Actor "${actor.name}"`);
  for ( const scene of game.scenes ) {
    for ( const token of scene.tokens ) {
      if ( token.actorLink || !token.actor ) continue;
      addActor(token.actor, `Token "${token.name}" on scene "${scene.name}"`);
    }
  }
  for ( const pack of game.packs ) {
    if ( (pack.metadata.packageType !== "world") || (pack.documentName !== "Item") ) continue;
    try {
      for ( const item of await pack.getDocuments({ type: "feat" }) ) addItem(item, `Compendium "${pack.metadata.label}"`);
    } catch ( err ) {
      console.error(`OpenLegend | Could not read compendium ${pack.collection}:`, err);
    }
  }
  return found;
}

/* -------------------------------------------- */
/*  Effects whose subject the user picks         */
/* -------------------------------------------- */

/*
 * Up to 1.2.0 one boon, Bolster, let the user pick the subject of its effect:
 * its rows carried a placeholder key that was overwritten with the attribute
 * picked when the boon was granted. Since 1.3.0 any change row can ask the user
 * to pick from a set its author lists, and the pick is kept beside the row
 * instead of replacing it (see helpers/effect-prompts.mjs). Bolster in the
 * system compendium is already in the new shape; the step below converts the
 * copies a world holds — boon items, and Bolster effects already on a character,
 * which keep the attribute that was picked for them.
 *
 * Effects it cannot reach (a module's or a locked compendium's) keep working:
 * the old placeholder is still read as "any attribute".
 */

/** The update bringing one effect document up to date, or null. */
function promptEffectUpdate(effect) {
  const migrated = migratePromptEffect(effect.toObject());
  if ( !migrated ) return null;
  return {
    _id: effect.id,
    "system.changes": migrated.changes,
    "flags.openlegend.changePrompts": migrated.changePrompts,
    "flags.openlegend.changeChoices": migrated.changeChoices,
    "flags.openlegend.promptSubject": ""
  };
}

/** Serialized effect data (an alternate form's stored items) brought up to date, or null. */
function migrateStoredEffect(data) {
  const migrated = migratePromptEffect(data);
  if ( !migrated ) return null;
  return {
    ...data,
    system: { ...data.system, changes: migrated.changes },
    flags: {
      ...data.flags,
      openlegend: {
        ...data.flags?.openlegend,
        changePrompts: migrated.changePrompts,
        changeChoices: migrated.changeChoices,
        promptSubject: ""
      }
    }
  };
}

/**
 * Bring every Active Effect a world holds up to date: those of the sidebar
 * items, of the actors (their own, their items', and the ones serialized with
 * the items of their stored alternate forms), of the unlinked tokens on every
 * scene, and of the world's own unlocked Item and Actor compendiums. What says
 * that it is already current is not touched, so a step built on this is safe to
 * run again.
 * @param {object} how
 * @param {(effect: ActiveEffect) => object|null} how.update  The update of one
 *   effect document (with its `_id`), or null when it is current.
 * @param {(data: object) => object|null} how.stored  Serialized effect data (an
 *   alternate form's stored items) brought up to date, or null when it is.
 * @param {string} how.lockedNote  Ends the console line about a locked
 *   compendium: what becomes of the effects it could not reach.
 * @returns {Promise<number>} How many effects were updated.
 */
async function migrateEffectsInWorld({ update, stored, lockedNote }) {
  /** The effects embedded in one actor or item. */
  const embedded = async parent => {
    const updates = [...(parent.effects ?? [])].map(update).filter(Boolean);
    // Flagged as a migration, so nobody is asked to pick a subject at login for an
    // effect it leaves unanswered (see registerEffectPromptHooks).
    if ( updates.length ) await parent.updateEmbeddedDocuments("ActiveEffect", updates, { openlegendMigration: true });
    return updates.length;
  };

  /** An actor's own effects, its items' effects and its stored alternate forms. */
  const ofActor = async actor => {
    let count = await embedded(actor);
    for ( const item of actor.items ) count += await embedded(item);

    // Alternate forms keep serialized items (with their effects) in flags.openlegend.forms.
    const forms = actor.flags?.openlegend?.forms;
    if ( Array.isArray(forms) ) {
      let changed = 0;
      const next = forms.map(form => ({
        ...form,
        items: (form?.items ?? []).map(item => {
          if ( !Array.isArray(item?.effects) ) return item;
          let touched = false;
          const effects = item.effects.map(effect => {
            const migrated = (effect && (typeof effect === "object")) ? stored(effect) : null;
            if ( !migrated ) return effect;
            touched = true;
            changed++;
            return migrated;
          });
          return touched ? { ...item, effects } : item;
        })
      }));
      if ( changed ) {
        await actor.update({ "flags.openlegend.forms": next });
        count += changed;
      }
    }
    return count;
  };

  let count = 0;
  const attempt = async (label, fn) => {
    try { count += await fn(); }
    catch ( err ) { console.error(`OpenLegend | Migration failed for ${label}:`, err); }
  };

  for ( const item of game.items ) {
    await attempt(`item ${item.name}`, () => embedded(item));
  }
  for ( const actor of game.actors ) {
    await attempt(`actor ${actor.name}`, () => ofActor(actor));
  }
  // After the actors: an unlinked token shows its actor's effects, and those are
  // current by now, so only what the token holds of its own is written to it.
  for ( const scene of game.scenes ) {
    for ( const token of scene.tokens ) {
      if ( token.actorLink || !token.actor ) continue;
      await attempt(`token ${token.name} (${scene.name})`, () => ofActor(token.actor));
    }
  }
  for ( const pack of game.packs ) {
    if ( (pack.metadata.packageType !== "world") || !["Item", "Actor"].includes(pack.documentName) ) continue;
    if ( pack.locked ) {
      console.log(`OpenLegend | Compendium ${pack.collection} is locked and was not migrated; ${lockedNote}`);
      continue;
    }
    await attempt(`compendium ${pack.collection}`, async () => {
      let updated = 0;
      for ( const doc of await pack.getDocuments() ) {
        updated += await ((pack.documentName === "Actor") ? ofActor(doc) : embedded(doc));
      }
      return updated;
    });
  }
  return count;
}

/**
 * The 1.3.0 update of effects whose subject the user picks, over the whole
 * world (see migrateEffectsInWorld for what that covers). Safe to run again:
 * data that is already current is not touched.
 * @returns {Promise<number>} How many effects were updated.
 */
export function migrateEffectPrompts() {
  return migrateEffectsInWorld({
    update: promptEffectUpdate,
    stored: migrateStoredEffect,
    lockedNote: "its effects keep working as they are."
  });
}

/* -------------------------------------------- */
/*  "Show Icon?: Never" becomes Hidden           */
/* -------------------------------------------- */

/*
 * Up to 1.2.0 an Active Effect's sheet had Foundry's "Show Icon?" dropdown.
 * Since 1.3.0 it has a Hidden tick box instead, with the players a hidden effect
 * still shows to (see helpers/effect-hidden.mjs). The step below rewrites the
 * effects a world holds that were saved with "Never" as Hidden ones: the GM sees
 * them from now on, and can untick Hidden or tick players on their sheet; the
 * players go on not seeing them. Effects saved with "If Temporary" or "Always"
 * are left alone.
 *
 * The Detection Aura markers of the system's Effects compendium are in the new
 * shape already. An effect the step cannot reach (a module's or a locked
 * compendium's) keeps working: a stored Never is still read as hidden, and is
 * rewritten when the effect is put on a character.
 */

/** The update bringing one effect document up to date, or null. */
function hiddenEffectUpdate(effect) {
  const next = hiddenFromShowIcon(effect.toObject());
  if ( !next ) return null;
  return {
    _id: effect.id,
    showIcon: next.showIcon,
    "flags.openlegend.hidden": next.hidden,
    "flags.openlegend.visibleTo": next.visibleTo
  };
}

/**
 * The 1.3.0 update of effects set to never show their icon, over the whole
 * world (see migrateEffectsInWorld for what that covers). Safe to run again:
 * data that is already current is not touched.
 * @returns {Promise<number>} How many effects were updated.
 */
export function migrateHiddenEffects() {
  return migrateEffectsInWorld({
    update: hiddenEffectUpdate,
    stored: migrateHiddenEffect,
    lockedNote: "an effect of it set to never show its icon is still treated as hidden."
  });
}

/* -------------------------------------------- */
/*  NPC alternate forms: max HP and defenses     */
/* -------------------------------------------- */

/*
 * An NPC's max HP and defenses are numbers the GM sets, not ones worked out
 * from its attributes, so up to 1.2.0 all the forms of an NPC with the
 * Alternate Form feat shared the one stored set. Since 1.3.0 each form keeps
 * its own (`profile.hpMax` and `profile.defenses`, see module/forms.mjs). The
 * two steps below give every form of an existing NPC the max HP and the
 * defenses the NPC has now, so nothing changes until the GM sets a form's own.
 *
 * A form they cannot reach (in a locked or module compendium) keeps working:
 * it takes the NPC's values as they are the first time the NPC transforms
 * into it.
 */

const FORM_DEFENSES = ["guard", "toughness", "resolve"];

/** An actor's stored max HP. */
function storedHpMax(actor) {
  return Math.max(0, Math.floor(Number(actor?._source?.system?.health?.max) || 0));
}

/** An actor's stored defenses, as { guard, toughness, resolve }. */
function storedDefenses(actor) {
  const out = {};
  for ( const key of FORM_DEFENSES ) out[key] = Number(actor?._source?.system?.defenses?.[key]?.value) || 0;
  return out;
}

const isNumber = value => (value !== undefined) && (value !== null) && (value !== "") && Number.isFinite(Number(value));

/**
 * Give the forms that have no max HP of their own the given one. Returns the
 * new forms array, or null when nothing needs to change.
 * @param {Array}  forms  An actor's `flags.openlegend.forms`.
 * @param {number} hpMax  The actor's stored max HP.
 */
export function migrateFormHp(forms, hpMax) {
  if ( !Array.isArray(forms) || !forms.length ) return null;
  const max = Math.max(0, Math.floor(Number(hpMax) || 0));
  let changed = false;
  const next = forms.map(form => {
    if ( !form || (typeof form !== "object") || isNumber(form.profile?.hpMax) ) return form;
    changed = true;
    return { ...form, profile: { ...form.profile, hpMax: max } };
  });
  return changed ? next : null;
}

/**
 * Give the forms each defense they have no value of their own for. Returns the
 * new forms array, or null when nothing needs to change.
 * @param {Array}  forms     An actor's `flags.openlegend.forms`.
 * @param {object} defenses  The actor's stored { guard, toughness, resolve }.
 */
export function migrateFormDefenses(forms, defenses) {
  if ( !Array.isArray(forms) || !forms.length ) return null;
  let changed = false;
  const next = forms.map(form => {
    if ( !form || (typeof form !== "object") ) return form;
    const own = (form.profile?.defenses && (typeof form.profile.defenses === "object")) ? form.profile.defenses : {};
    const missing = FORM_DEFENSES.filter(key => !isNumber(own[key]));
    if ( !missing.length ) return form;
    changed = true;
    const filled = { ...own };
    for ( const key of missing ) filled[key] = Number(defenses?.[key]) || 0;
    return { ...form, profile: { ...form.profile, defenses: filled } };
  });
  return changed ? next : null;
}

/**
 * Bring the alternate forms of every actor in the world up to date: unlinked
 * tokens on every scene, actors, and the world's own unlocked Actor
 * compendiums.
 * @param {Function} migrate  async actor → how much was updated (0 = nothing).
 * @param {Function} sharedOf actor → what its forms shared until now and
 *   `migrate` hands out to each, to tell whether a token still has its actor's.
 * @param {string}   lockedNote  What happens to an actor in a locked compendium.
 * @returns {Promise<number>} The sum of what `migrate` returned.
 */
async function migrateFormsInWorld(migrate, sharedOf, lockedNote) {
  let count = 0;
  const attempt = async (label, fn) => {
    try { count += await fn(); }
    catch ( err ) { console.error(`OpenLegend | Migration failed for ${label}:`, err); }
  };
  // An unlinked token that still has exactly its actor's forms and values is
  // left alone: updating the actor reaches it, and writing the forms onto the
  // token would stop it following later changes to the actor's forms.
  const same = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
  const followsActor = token => {
    const base = game.actors.get(token.actorId);
    return !!base
      && same(base._source?.flags?.openlegend?.forms, token.actor._source?.flags?.openlegend?.forms)
      && same(sharedOf(base), sharedOf(token.actor));
  };

  // Tokens BEFORE actors: a token whose forms or values differ from its actor's
  // (it transformed, or they were changed on the token) must get what IT has
  // now, not what its actor's forms are about to be given.
  for ( const scene of game.scenes ) {
    for ( const token of scene.tokens ) {
      if ( token.actorLink || !token.actor || followsActor(token) ) continue;
      await attempt(`token ${token.name} (${scene.name})`, () => migrate(token.actor));
    }
  }
  for ( const actor of game.actors ) {
    await attempt(`actor ${actor.name}`, () => migrate(actor));
  }
  for ( const pack of game.packs ) {
    if ( (pack.metadata.packageType !== "world") || (pack.documentName !== "Actor") ) continue;
    if ( pack.locked ) {
      console.log(`OpenLegend | Compendium ${pack.collection} is locked and was not migrated; ${lockedNote}`);
      continue;
    }
    await attempt(`compendium ${pack.collection}`, async () => {
      let updated = 0;
      for ( const doc of await pack.getDocuments() ) updated += await migrate(doc);
      return updated;
    });
  }
  return count;
}

/**
 * Bring the forms of every NPC in the world up to date.
 * @param {Function} fill    (forms, actor) → the new forms array, or null.
 * @param {Function} statOf  actor → the stored value `fill` hands out.
 * @returns {Promise<number>} How many NPCs were updated.
 */
function migrateNpcForms(fill, statOf) {
  return migrateFormsInWorld(async actor => {
    if ( actor?.type !== "npc" ) return 0;
    const next = fill(actor._source?.flags?.openlegend?.forms, actor);
    if ( !next ) return 0;
    await actor.update({ "flags.openlegend.forms": next });
    return 1;
  }, statOf, "an NPC's forms in it take the NPC's max HP and defenses the first time it transforms.");
}

/**
 * The 1.3.0 update of NPCs with alternate forms: every form gets, as its own,
 * the max HP its NPC has now. Safe to run again: a form that already has a max
 * HP is not touched.
 * @returns {Promise<number>} How many NPCs were updated.
 */
export function migrateFormHitPoints() {
  return migrateNpcForms((forms, actor) => migrateFormHp(forms, storedHpMax(actor)), storedHpMax);
}

/**
 * The 1.3.0 update of NPCs with alternate forms: every form gets, as its own,
 * the Guard, Toughness and Resolve its NPC has now. Safe to run again: a
 * defense a form already has is not touched.
 * @returns {Promise<number>} How many NPCs were updated.
 */
export function migrateFormDefenseValues() {
  return migrateNpcForms((forms, actor) => migrateFormDefenses(forms, storedDefenses(actor)), storedDefenses);
}

/* -------------------------------------------- */
/*  Alternate forms: perks and flaws             */
/* -------------------------------------------- */

/*
 * The Alternate Form feat makes each form a different character, with its own
 * perks and flaws. Up to 1.2.0 an actor's perks and flaws stayed on it whatever
 * form it was in; since 1.3.0 they belong to the form and are swapped with it,
 * like its feats and actions (see module/forms.mjs). The step below gives every
 * form of an existing character or NPC a copy of the perks and flaws the actor
 * has now, so no form loses any; from then on each form's are changed on their
 * own.
 *
 * An actor it cannot reach (in a locked or module compendium) is given the
 * copies the first time another of its forms is viewed or transformed into.
 */

/**
 * The 1.3.0 update of actors with alternate forms: every form gets its own copy
 * of the perks and flaws its actor has now. Safe to run again: a form that
 * already has its own is not touched.
 * @returns {Promise<number>} How many perks and flaws were copied into forms.
 */
export function migrateFormPerksFlaws() {
  // What a token must share with its actor to be left to follow it: its perks and
  // flaws AND the form it is in. The copies go to the forms an actor is NOT in, so
  // which forms get them depends on the active one. An unlinked token that
  // transformed on the scene is in another form than its actor, and stores no forms
  // of its own while they still match the actor's: given the actor's, the form it
  // returns to would have no perks or flaws. Such a token gets its own instead.
  const perksFlawsOf = actor => ({
    active: activeFormId(actor),
    items: (actor._source?.items ?? []).filter(i => PERK_FLAW_TYPES.includes(i?.type))
  });
  return migrateFormsInWorld(
    async actor => (await ensureFormPerksFlaws(actor))?.copied ?? 0,
    perksFlawsOf,
    "the forms of an actor in it are given the actor's perks and flaws the first time another form is viewed or transformed into."
  );
}

/**
 * "Auto-Target Area" is on by default since 1.4.0. A world that was already in
 * use with the setting never touched had it off, so off is saved for it. A new
 * world (never migrated, no actors or items yet) gets the new default, and a
 * value the GM saved is left alone.
 * @param {object} args
 * @param {string} args.systemId
 * @param {number} args.from  The data version the world had when it was opened.
 * @returns {Promise<boolean>}  Whether off was saved.
 */
export async function keepAutoTargetOff({ systemId, from }) {
  const key = "templateAutoTarget";
  if ( game.settings.get(systemId, key, { document: true })?._id ) return false;
  if ( !from && !game.actors.size && !game.items.size ) return false;
  await game.settings.set(systemId, key, false);
  return true;
}

/** Register the world setting that records how far this world has migrated. */
export function registerMigrationSetting(systemId) {
  game.settings.register(systemId, SETTING, {
    name: "Data Version",
    scope: "world",
    config: false,
    type: Number,
    default: 0
  });
}

/* -------------------------------------------- */
/*  Steps                                        */
/* -------------------------------------------- */

/**
 * The migration steps, oldest first. Each belongs to the release that needed
 * it and runs ONLY in a world whose data is older than that release (its
 * stored `dataVersion` is below the step's `version`): once, on the first GM
 * login after updating across that release. A world already past a step never
 * runs it again, so adding a step does not re-run the earlier ones.
 *
 *   version  The data version the world is at once the step has run.
 *   release  The system release that introduced the step.
 *   run      Changes the world's data. Its result is handed to `report`. Called
 *            with { systemId, from }, `from` being the data version the world had
 *            when it was opened (0 = never migrated, e.g. a new world).
 *   report   Optional. Tells the GM about it, after the step is recorded, so a
 *            failure here cannot make the step run again.
 *
 * To add a step, append it with the next `version`. A release that only
 * changes how something is worked out or displayed (nothing stored, e.g. the
 * alternate-form point allowances in 1.1.6) needs none.
 */
const STEPS = [
  {
    // Worlds last opened in 1.1.4 or earlier: the owned copies of feats whose
    // prerequisites were corrected in the compendium.
    version: 2,
    release: "1.1.5",
    run: migrateWorld,
    async report(count, { onReview } = {}) {
      if ( count ) {
        ui.notifications?.info(`Open Legend: updated the prerequisites of ${count} feat${count === 1 ? "" : "s"} to the current rules.`);
      }
      console.log(`OpenLegend | ${count} feat${count === 1 ? "" : "s"} updated.`);
      // Prerequisites are read top to bottom with explicit groups since 1.1.5.
      // What a feat saved before that was meant to say cannot be known, so
      // nothing is converted: the feats it affects are shown to the GM instead.
      const review = await findFeatsToReview();
      if ( review.length ) onReview?.(review);
    }
  },
  {
    // Worlds last opened in 1.2.0 or earlier: copies of Bolster (and of any
    // effect made from it) move to change rows whose subject the user picks.
    version: 3,
    release: "1.3.0",
    run: migrateEffectPrompts,
    async report(count) {
      if ( count ) {
        ui.notifications?.info(`Open Legend: updated ${count} effect${count === 1 ? "" : "s"} that let${count === 1 ? "s" : ""} you choose what ${count === 1 ? "it affects" : "they affect"} (such as Bolster) to the new format.`);
      }
      console.log(`OpenLegend | ${count} effect${count === 1 ? "" : "s"} with a chosen subject updated.`);
    }
  },
  {
    // Worlds last opened in 1.2.0 or earlier: every form of an NPC with alternate
    // forms gets, as its own, the max HP the NPC has now.
    version: 4,
    release: "1.3.0",
    run: migrateFormHitPoints,
    async report(count) {
      // The GM is told once, by the defenses step below.
      console.log(`OpenLegend | ${count} NPC${count === 1 ? "" : "s"} with alternate forms given a max HP per form.`);
    }
  },
  {
    // The same for the defenses, which an NPC's forms shared as well.
    version: 5,
    release: "1.3.0",
    run: migrateFormDefenseValues,
    async report(count) {
      if ( count ) {
        ui.notifications?.info(`Open Legend: ${count} NPC${count === 1 ? "" : "s"} with alternate forms now ${count === 1 ? "has" : "have"} a max HP and defenses for each form. Every form keeps the values the NPC had; change a form's on its own tab.`);
      }
      console.log(`OpenLegend | ${count} NPC${count === 1 ? "" : "s"} with alternate forms given defenses per form.`);
    }
  },
  {
    // Worlds last opened in 1.2.0 or earlier: perks and flaws, which stayed on
    // the actor whatever its form, are copied into each of its forms.
    version: 6,
    release: "1.3.0",
    run: migrateFormPerksFlaws,
    async report(count) {
      if ( count ) {
        ui.notifications?.info("Open Legend: perks and flaws now belong to each alternate form. Every form of your characters keeps the perks and flaws they had; change a form's on its own tab.");
      }
      console.log(`OpenLegend | ${count} perk${count === 1 ? "" : "s"} and flaw${count === 1 ? "" : "s"} copied into alternate forms.`);
    }
  },
  {
    // Worlds last opened in 1.2.0 or earlier: the "Show Icon?" dropdown of an
    // effect's sheet is gone, and effects saved with "Never" become Hidden ones.
    version: 7,
    release: "1.3.0",
    run: migrateHiddenEffects,
    async report(count) {
      if ( count ) {
        ui.notifications?.info(`Open Legend: ${count} effect${count === 1 ? "" : "s"} set to never show ${count === 1 ? "its" : "their"} icon ${count === 1 ? "is" : "are"} now Hidden: you see ${count === 1 ? "it" : "them"}, the players do not. Untick "Hidden" on an effect's sheet to show it to everyone.`, { permanent: true });
      }
      console.log(`OpenLegend | ${count} effect${count === 1 ? "" : "s"} set to never show an icon made hidden.`);
    }
  },
  {
    // Worlds last opened in 1.3.1 or earlier: "Auto-Target Area" became on by
    // default, for new worlds only.
    version: 8,
    release: "1.4.0",
    run: keepAutoTargetOff
  }
];

/** The data version of a fully migrated world: the newest step's. */
export const DATA_VERSION = STEPS.reduce((v, s) => Math.max(v, s.version), 0);

/**
 * The steps a world at data version `from` still has to run, oldest first:
 * those introduced after it, and no others.
 * @param {number} from     The world's stored data version (0 = never migrated).
 * @param {Array}  [steps]  The steps to choose from.
 * @returns {Array}
 */
export function pendingSteps(from, steps = STEPS) {
  const current = Number(from) || 0;
  return steps.filter(s => s.version > current).sort((a, b) => a.version - b.version);
}

/**
 * Run the migration steps this world has not been through yet (see STEPS), and
 * record each one as it completes. Only the active GM runs them, so two
 * connected GMs never migrate at once.
 * @param {string}   systemId
 * @param {object}   [options]
 * @param {Function} [options.onReview]  Called with the feats whose
 *   prerequisites read differently now (see findFeatsToReview), if any.
 */
export async function migrateWorldIfNeeded(systemId, { onReview } = {}) {
  if ( !game.users?.activeGM?.isSelf ) return;
  const current = Number(game.settings.get(systemId, SETTING)) || 0;
  for ( const step of pendingSteps(current) ) {
    const result = await step.run({ systemId, from: current });
    await game.settings.set(systemId, SETTING, step.version);
    console.log(`OpenLegend | World data migrated to version ${step.version} (system ${step.release}).`);
    await step.report?.(result, { onReview });
  }
}
