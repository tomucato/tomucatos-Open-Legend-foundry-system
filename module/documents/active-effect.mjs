import { promptTokensAt, effectLevel } from "../helpers/effect-prompts.mjs";
import { conditionsHold } from "../helpers/effect-conditions.mjs";

/**
 * Open Legend Active Effect: every effect can be a power-level-scaled
 * condition.
 *
 * Each change row may carry a Level (edited on the effect config's Changes
 * tab, stored in `flags.openlegend.changeLevels` parallel to system.changes),
 * and the effect has a current Power Level (`flags.openlegend.powerLevel`).
 * At application time, a row applies when its level is at or below the current
 * power level AND no same-key row has a higher qualifying level — i.e. for
 * every key, the strongest row the current level unlocks wins. Rows at level 0
 * (the default) are an always-active baseline.
 *
 * Example — Demoralized: rows "disadvantage 1 @ level 3", "disadvantage 2
 * @ level 6", "disadvantage 3 @ level 8". At PL 6 only the second row applies;
 * stepping the effect's power level up or down (Effects tab) re-applies the
 * matching row. Below level 3 the condition is purely descriptive.
 *
 * An effect can be HIDDEN (`flags.openlegend.hidden`): it then shows — its icon on
 * the token and in the Effects Panel, its row on the sheets — to the GM and to
 * the players named in `flags.openlegend.visibleTo` (user ids) only. It applies
 * all the same. See {@link OpenLegendActiveEffect#isHidden}.
 *
 * A row's subject can also be left for the user to pick when the effect is put
 * on a character (see EFFECTS.PROMPT_SUBJECT_KEY and helpers/effect-prompts.mjs):
 * the row stores a placeholder key plus the set to pick from, and the pick is
 * kept in flags.openlegend.changeChoices. Until picked, the row does nothing.
 *
 * A row can also apply "Only while" its conditions hold (flags.openlegend.
 * changeConditions, see EFFECTS.effectConditions): Hit Points below half, a bane
 * on the token, armor worn… Conditions about an attack ("Attack's damage type is
 * Fire") make the row one that does nothing on the sheet and is applied when an
 * attack against the character is resolved ({@link attackModifiers}).
 */
export class OpenLegendActiveEffect extends ActiveEffect {

  /**
   * Decorate each change row with its per-row level and modifier type from the
   * parallel flag arrays, so both survive the deepClone the Actor's
   * change-application loop makes and are visible to {@link
   * OpenLegendActiveEffect.applyChange}.
   *
   * A row whose subject the user picks gets `prompt` ({tokens, options, choice})
   * and, once picked, the chosen subject as its key together with the phase that
   * subject needs — so the rest of the system only ever sees a normal subject.
   * Both are worked out from the stored row each time, because this can run more
   * than once on the same prepared data.
   * @override
   */
  prepareDerivedData() {
    super.prepareDerivedData();
    const cfg = CONFIG.OPENLEGEND ?? {};
    const fl = this.flags?.openlegend ?? {};

    // A hidden effect shows its icon to those who may see it, and to nobody else.
    // Worked out here, per client and on prepared data only (the stored value is
    // untouched): Foundry's token, the system's own token badges and the Effects
    // Panel all go by `showIcon`, so they follow without knowing about hiding.
    if ( this.isHidden ) {
      const SHOW = CONST.ACTIVE_EFFECT_SHOW_ICON;
      this.showIcon = this.canBeSeenBy(game.user) ? SHOW.ALWAYS : SHOW.NEVER;
    }

    const levels = fl.changeLevels;
    const modes = fl.changeModes;
    const conditions = fl.changeConditions;
    const stored = this._source?.system?.changes ?? [];
    (this.system?.changes ?? []).forEach((change, i) => {
      if ( Array.isArray(levels) ) change.level = Math.max(0, Math.floor(Number(levels[i]) || 0));
      if ( Array.isArray(modes) ) change.modifierType = (modes[i] === "advdis") ? "advdis" : "flat";
      // A condition "Chosen when applied" reads the pick stored on the effect
      // (one per condition type); unpicked, it keeps the marker and never holds.
      change.conditions = (cfg.normalizeConditions?.(conditions?.[i]) ?? []).map(cond => {
        if ( cond.value !== cfg.CONDITION_ASK ) return cond;
        const picked = String(fl.conditionChoices?.[cond.type] ?? "");
        return picked ? { ...cond, value: picked, asked: true } : cond;
      });

      const raw = stored[i];
      if ( !raw || !cfg.isPromptKey?.(raw.key) ) return;
      const tokens = promptTokensAt(fl, raw.key, i);
      const options = cfg.expandPromptTokens(tokens);
      const picked = String(fl.changeChoices?.[i] ?? "");
      const choice = options.includes(picked) ? picked : "";
      change.prompt = { tokens, options, choice };
      change.key = choice || cfg.PROMPT_SUBJECT_KEY;
      change.phase = choice
        ? cfg.changePhaseFor(choice, change.modifierType === "advdis", change.conditions.length > 0)
        : raw.phase;
    });
  }

  /**
   * Whether the effect is hidden: shown to the GM, and to the players it names,
   * only. An effect saved before there was a Hidden toggle, with Foundry's "Show
   * Icon" set to Never, counts as hidden too: that is what Never was used for
   * (a GM's marker), except that not even the GM saw it.
   * @type {boolean}
   */
  get isHidden() {
    const flag = this.flags?.openlegend?.hidden;
    if ( (flag !== undefined) && (flag !== null) ) return !!flag;
    return this._source?.showIcon === CONST.ACTIVE_EFFECT_SHOW_ICON.NEVER;
  }

  /**
   * Whether a user may see the effect: anyone when it is not hidden; otherwise a
   * GM, and the players ticked for it (`flags.openlegend.visibleTo`).
   * @param {User} [user]
   * @returns {boolean}
   */
  canBeSeenBy(user = game.user) {
    if ( !this.isHidden ) return true;
    if ( !user ) return false;
    if ( user.isGM ) return true;
    const allowed = this.flags?.openlegend?.visibleTo;
    return Array.isArray(allowed) && allowed.includes(user.id);
  }

  /**
   * Resolve a change row (subject in change.key + its modifier type) to the
   * actual data path it writes and the signed delta it contributes. Returns
   * null when the row is a no-op (e.g. an adv/dis modifier on a flat-only
   * subject like Speed, or a flat modifier on a roll scope).
   *
   * Mapping:
   *   - FLAT      → the subject's `flat` data path; value as authored.
   *   - ADV/DIS   → per-attribute or global roll flag; a "penalty" action
   *                 flips the sign so it grants DISADVANTAGE. (For flat, the
   *                 penalty sign is already baked into change.value at submit
   *                 time, so adv/dis is the only place we re-sign here.)
   * @param {object} change  A change row carrying `modifierType` (defaults flat).
   * @returns {{key: string, keys?: string[], signed: boolean}|null}  `keys`: every path a multi-path subject (All Defenses) writes.
   */
  static resolveTarget(change) {
    // A subject the user has not picked yet (e.g. Bolster before an attribute is
    // chosen): a no-op. Once picked, prepareDerivedData has already swapped the
    // placeholder for the chosen subject.
    if ( CONFIG.OPENLEGEND?.isPromptKey?.(change.key) ) return null;
    const subjects = CONFIG.OPENLEGEND?.effectSubjects ?? {};
    const subject = subjects[change.key];
    if ( !subject ) return { key: change.key, signed: false }; // off-catalog: apply as-authored

    // Half / Double (native "multiply") scale the subject's NUMBER, so they only
    // make sense on a flat-numeric subject — a no-op on roll scopes (which have
    // no number). The modifier type is irrelevant for these.
    // A subject that writes several paths (All Defenses) resolves to its own id
    // as the key, so the strongest-row-wins check keeps it apart from a single
    // defense, and lists the real paths in `keys`.
    const flatTarget = subject.flatAll
      ? { key: `openlegend.subject.${change.key}`, keys: subject.flatAll, signed: false }
      : (subject.flat ? { key: subject.flat, signed: false } : null);
    if ( change.type === "multiply" ) return flatTarget;

    const advdis = (change.modifierType === "advdis");
    if ( !advdis ) {
      // Flat modifier: change the stat number in place. No-op on roll scopes.
      return flatTarget;
    }

    // Adv/dis modifier: grant advantage / disadvantage on the relevant rolls.
    // The sign of the value selects which (negative → disadvantage); the config
    // sheet has already negated "penalty" values, so we just route by subject.
    if ( subject.attr ) return { key: `flags.openlegend.attrMod.${subject.attr}`, signed: true };
    if ( subject.rollScope === "all" ) return { key: "flags.openlegend.rollMod", signed: true };
    if ( subject.rollScope === "attack" ) return { key: "flags.openlegend.attackMod", signed: true };
    if ( subject.rollScope === "non-attack" ) return { key: "flags.openlegend.nonAttackMod", signed: true };
    return null; // adv/dis on a flat-only subject (defense, Speed, HP) does nothing
  }

  /**
   * Whether a change row is active at the effect's current power level: its
   * level must be reached, and no row of the same GROUP may have a higher level
   * that is also reached (the strongest unlocked row per group wins — so an
   * attribute's flat and adv/dis rows don't compete). A row's group is the
   * target it resolves to plus its conditions: a "+3 while below half HP" row
   * does not push out an unconditional one.
   *
   * Whether the conditions hold is not checked here (see {@link applyChange} and
   * {@link attackModifiers}).
   * @param {object} change  A change row (or its clone) carrying `level`.
   * @param {object} [options]
   * @param {boolean} [options.attack]  Judge rows that apply when an attack is
   *   resolved: group a row with no target on the sheet by its subject.
   * @returns {boolean}
   */
  isChangeActive(change, { attack = false } = {}) {
    const fl = this.flags?.openlegend ?? {};
    const level = Math.max(0, Math.floor(Number(change.level) || 0));
    const sig = CONFIG.OPENLEGEND?.conditionSignature ?? (() => "");
    const groupOf = c => {
      const target = OpenLegendActiveEffect.resolveTarget(c)?.key ?? (attack ? `subject.${c.key}` : null);
      return target ? `${target}|${sig(c.conditions)}` : null;
    };
    const group = groupOf(change);
    if ( !group ) return false; // no-op rows never "win"

    // Stacking condition (e.g. Fatigued): the current level is the STACK count,
    // a separate axis from power level. Every row whose tier ≤ the stack is
    // active — effects accumulate (no strongest-wins filter).
    if ( fl.stacking ) {
      const stack = Math.max(0, Math.floor(Number(fl.stackLevel) || 0));
      return level <= stack;
    }

    // Normal leveled effect: the level is a POWER-LEVEL threshold (on a feat,
    // its tier), and for each group only the strongest unlocked row wins.
    const pl = effectLevel(this);
    if ( level > pl ) return false;
    return !(this.system?.changes ?? []).some(other =>
      (groupOf(other) === group)
      && (Math.max(0, Math.floor(Number(other.level) || 0)) > level)
      && (Math.max(0, Math.floor(Number(other.level) || 0)) <= pl)
    );
  }

  /**
   * Whether a change row is in force right now, for the sheets and the Effects
   * Panel: its level is reached ({@link isChangeActive}) and its conditions hold
   * for the character the effect is on. A row that waits for an attack (Damage
   * Taken, or a condition about the attack) counts as in force while its other
   * conditions hold: it is ready for the next attack.
   * @param {object} change  A prepared change row.
   * @returns {boolean}
   */
  isChangeLive(change) {
    const cfg = CONFIG.OPENLEGEND ?? {};
    const isAttackCond = cfg.isAttackCondition ?? (() => false);
    const conds = change.conditions ?? [];
    const attackRow = conds.some(isAttackCond);
    if ( !this.isChangeActive(change, { attack: attackRow }) ) return false;
    const actor = (this.parent instanceof Actor) ? this.parent : this.parent?.parent;
    if ( !(actor instanceof Actor) ) return true;
    return conditionsHold(conds.filter(c => !isAttackCond(c)), actor, { effect: this });
  }

  /**
   * Apply a change row, after (1) skipping rows the current power level doesn't
   * activate and (2) rewriting the row's key/value from its subject + modifier
   * type (see {@link resolveTarget}). A resolved no-op row applies nothing.
   * Rows from effects without our flags fall through to core behavior.
   * @override
   */
  static applyChange(targetDoc, change, options) {
    const effect = change.effect;
    if ( (effect instanceof OpenLegendActiveEffect) ) {
      if ( !effect.isChangeActive(change) ) return {};
      const resolved = OpenLegendActiveEffect.resolveTarget(change);
      if ( !resolved ) return {};
      // "Only while": every condition must hold. A row with a condition about an
      // attack waits for one (attackModifiers). A row applied before the sheet is
      // worked out reads the worked-out values of the last preparation.
      const conds = change.conditions ?? [];
      if ( conds.length ) {
        if ( conds.some(c => CONFIG.OPENLEGEND?.isAttackCondition?.(c)) ) return {};
        const derived = (change.phase === "final") ? null : (targetDoc?._olConditionState ?? null);
        if ( !conditionsHold(conds, targetDoc, { effect, derived }) ) return {};
      }
      if ( resolved.keys ) {
        const result = {};
        for ( const key of resolved.keys ) {
          const rewritten = foundry.utils.mergeObject(change, { key }, { inplace: false });
          Object.assign(result, super.applyChange(targetDoc, rewritten, options));
        }
        return result;
      }
      if ( resolved.key !== change.key ) {
        // Apply against the resolved path. Adv/dis flags accumulate by ADD so
        // multiple sources stack; preserve the authored type for flat targets.
        const rewritten = foundry.utils.mergeObject(change, {
          key: resolved.key,
          type: resolved.signed ? "add" : change.type
        }, { inplace: false });
        const result = super.applyChange(targetDoc, rewritten, options);
        if ( resolved.signed ) OpenLegendActiveEffect.#recordRollModSource(targetDoc, effect, resolved.key, change.value);
        return result;
      }
    }
    return super.applyChange(targetDoc, change, options);
  }

  /**
   * Note which effect gave an adv/dis roll flag its value, so the roll dialog can
   * name the source ("Fatigued") instead of a bare "Active effects". Kept on the
   * actor as `_olRollModSources[flagKey][label] = net`, cleared in prepareBaseData.
   * The label is the effect's name, plus the item that carries it when that
   * item (a bane, boon, feat…) has a different name.
   * @param {Actor} actor
   * @param {ActiveEffect} effect
   * @param {string} key    The resolved flag path, e.g. flags.openlegend.nonAttackMod.
   * @param {*} value       The row's signed value.
   */
  static #recordRollModSource(actor, effect, key, value) {
    const n = Number(value);
    if ( !actor || !Number.isFinite(n) || (n === 0) ) return;
    const item = (effect.parent instanceof Item) ? effect.parent : null;
    const name = effect.name || item?.name || "Active effect";
    const label = (item && item.name && (item.name !== name)) ? `${name} (${item.name})` : name;
    const map = (actor._olRollModSources ??= {});
    const byLabel = (map[key] ??= {});
    byLabel[label] = (byLabel[label] ?? 0) + n;
  }

  /**
   * What the actor's effects do to an attack made against it, worked out when the
   * attack is resolved: the rows on a defense that carry a condition about the
   * attack ("Guard −3 only while the attack's damage type is Fire"). Rows without
   * an attack condition are already in the defense on the sheet and are not
   * counted again.
   *
   * Bonus / Penalty rows add up first, Half / Double then scale the result, and
   * an Override replaces it.
   * @param {Actor} actor             The character attacked.
   * @param {object} attack
   * @param {string} attack.damageType  The attack's damage type key ("" for none).
   * @param {string} attack.defense     The defense it targets ("guard"…).
   * @returns {{defense: (value: number) => number, defenseSources: string[]}}
   */
  static attackModifiers(actor, attack = {}) {
    const subjects = CONFIG.OPENLEGEND?.effectSubjects ?? {};
    const isAttackCond = CONFIG.OPENLEGEND?.isAttackCondition ?? (() => false);
    const defensePath = `system.defenses.${attack.defense}.value`;
    const def = { add: 0, mult: 1, override: null, sources: new Set() };
    for ( const effect of (actor?.allApplicableEffects?.() ?? []) ) {
      if ( !(effect instanceof OpenLegendActiveEffect) || !effect.active ) continue;
      for ( const change of (effect.system?.changes ?? []) ) {
        const subject = subjects[change.key];
        if ( !subject || (change.modifierType === "advdis") ) continue;
        const conds = change.conditions ?? [];
        if ( !conds.some(isAttackCond) ) continue;
        if ( !(subject.flatAll ?? [subject.flat]).includes(defensePath) ) continue;
        if ( !effect.isChangeActive(change, { attack: true }) ) continue;
        if ( !conditionsHold(conds, actor, { attack, effect }) ) continue;
        const value = Number(change.value);
        if ( !Number.isFinite(value) ) continue;
        if ( change.type === "multiply" ) def.mult *= value;
        else if ( change.type === "override" ) def.override = value;
        else def.add += value;
        def.sources.add(effect.name);
      }
    }
    return {
      defense: v => Math.floor((def.override !== null) ? def.override : ((v + def.add) * def.mult)),
      defenseSources: [...def.sources]
    };
  }


  /**
   * Keep a bane/boon condition's name tag in sync when its level changes
   * (Effects tab steppers, config sheet, macros). A stacking condition shows
   * "Name Level N" off stackLevel; a normal one shows "Name PL N" off powerLevel.
   * @override
   */
  async _preUpdate(changed, options, user) {
    const source = this.flags?.openlegend?.fromBane ?? this.flags?.openlegend?.fromBoon;
    if ( !source || ("name" in changed) ) return super._preUpdate(changed, options, user);

    const stacking = foundry.utils.getProperty(changed, "flags.openlegend.stacking")
      ?? this.flags?.openlegend?.stacking;
    if ( stacking ) {
      const newStack = foundry.utils.getProperty(changed, "flags.openlegend.stackLevel");
      if ( newStack !== undefined ) {
        const n = Math.max(1, Math.floor(Number(newStack) || 1));
        changed.name = `${source} Level ${n}`;
      }
    } else {
      const newPl = foundry.utils.getProperty(changed, "flags.openlegend.powerLevel");
      if ( newPl !== undefined ) {
        const pl = Math.max(0, Math.floor(Number(newPl) || 0));
        changed.name = pl ? `${source} PL ${pl}` : source;
      }
    }
    return super._preUpdate(changed, options, user);
  }
}
