import { promptTokensAt, featOf } from "../helpers/effect-prompts.mjs";
import { searchableSelect } from "../helpers/searchable-select.mjs";
import { conditionRefLists } from "../helpers/effect-conditions.mjs";

const { ActiveEffectConfig } = foundry.applications.sheets;

/**
 * Open Legend Active Effect config. Departures from core, all on the Changes
 * tab — each change row is authored as Subject + Action + Modifier:
 *
 *   1. The "key" field is a dropdown of SUBJECTS (attributes, defenses,
 *      resources, and the "All Rolls"/"All Attacks" roll scopes) from
 *      CONFIG.OPENLEGEND.effectChangeKeys — no raw data paths. An off-catalog
 *      key already on the effect is kept as an option so nothing breaks.
 *
 *   2. "Action" (renamed from the native "type") offers Bonus (+) / Penalty (−)
 *      / Override (=). It is mapped to a native change type and value sign at
 *      submit: bonus → add, penalty → add with the value negated, override →
 *      override.
 *
 *   3. "Modifier" (new) offers Flat / Adv-Dis, stored in
 *      flags.openlegend.changeModes parallel to system.changes. A flat modifier
 *      changes the stat number; an adv/dis modifier grants advantage (bonus) or
 *      disadvantage (penalty) on the subject's rolls (resolved at apply time by
 *      OpenLegendActiveEffect.resolveTarget). Adv/dis on a flat-only subject is
 *      a no-op.
 *
 *   4. Every effect can scale by power level: each row has a Level column
 *      (flags.openlegend.changeLevels) and the tab carries the effect's Power
 *      Level (flags.openlegend.powerLevel). For each resolved target, the
 *      strongest unlocked row applies. Level 0 rows are an always-active
 *      baseline.
 *
 *   5. A row's subject can be left for the user to pick when the effect is put
 *      on a character: the Subject list's first entry is "Ask the user…", and
 *      the row then shows the set to pick from — groups ("Any Defense") and
 *      single subjects, added from a searchable list and shown as removable
 *      chips. The set is stored in flags.openlegend.changePrompts, a pick already
 *      made in flags.openlegend.changeChoices, both parallel to system.changes
 *      (see EFFECTS.PROMPT_SUBJECT_KEY). Rows offering the same set share one
 *      answer; a row with another set is asked about when its Level is reached.
 *
 *   6. A row can apply "Only while" conditions hold (Hit Points below half, a
 *      bane on the token, the attack's damage type…): the lines under the row,
 *      stored in flags.openlegend.changeConditions parallel to system.changes
 *      (see EFFECTS.effectConditions). The lines are drawn from a hidden input
 *      holding the row's list as JSON, the one thing that is saved.
 *
 * Every dropdown of the sheet is a searchable box (helpers/searchable-select.mjs).
 *
 * The application phase is still assigned automatically from the subject: flat
 * changes to values recomputed in prepareDerivedData (defenses, max HP) get the
 * "final" phase so derivation doesn't overwrite them.
 */
export class OpenLegendActiveEffectConfig extends ActiveEffectConfig {

  /**
   * @override Keep the per-row Modifier flag array aligned when rows are added/removed.
   * The sheet wears the system's dialog style: `ol-defense-report` is its palette
   * and `ol-dialog` its rows and boxes (see "Dialogs" in css/openlegend.css).
   */
  static DEFAULT_OPTIONS = {
    classes: ["ol-defense-report", "ol-dialog", "ol-effect-config"],
    window: { resizable: true },
    position: { width: 660 },
    actions: {
      addChange: OpenLegendActiveEffectConfig.#onAddChange,
      deleteChange: OpenLegendActiveEffectConfig.#onDeleteChange,
      removePromptToken: OpenLegendActiveEffectConfig.#onRemovePromptToken,
      clearPromptChoice: OpenLegendActiveEffectConfig.#onClearPromptChoice,
      addCondition: OpenLegendActiveEffectConfig.#onAddCondition,
      removeCondition: OpenLegendActiveEffectConfig.#onRemoveCondition
    }
  };

  /** @override Swap the changes-tab template for ours (adds Power Level + Level
   *  column), and the details tab for ours (drops the unused Effect Origin +
   *  Status Conditions fields this system never reads). */
  static PARTS = {
    ...ActiveEffectConfig.PARTS,
    details: {
      template: "systems/tomucatos-open-legend-rpg-system/templates/effects/details.hbs",
      scrollable: [""]
    },
    changes: {
      template: "systems/tomucatos-open-legend-rpg-system/templates/effects/changes.hbs",
      templates: ["systems/tomucatos-open-legend-rpg-system/templates/effects/change.hbs"],
      // The header and the rows scroll as one box, sideways and down.
      scrollable: [".ol-effect-changes-scroll"]
    }
  };

  /** @override Expose the effect's current level (power level, or stack level if
   *  this is a stacking condition) + the stacking flag to the changes tab. */
  async _preparePartContext(partId, context) {
    const partContext = await super._preparePartContext(partId, context);
    if ( partId === "changes" ) {
      // The banes, boons, feats, perks and flaws a condition can name.
      this.#refLists = await conditionRefLists();
      const fl = this.document.flags?.openlegend ?? {};
      const stacking = !!fl.stacking;
      partContext.stacking = stacking;
      partContext.currentLevel = Math.max(0, Math.floor(Number(stacking ? fl.stackLevel : fl.powerLevel) || 0));
      // On a feat the level is the feat's tier: the field reads "Starting
      // Level" and its tooltip says so (with the tier it is at, once owned).
      const feat = featOf(this.document);
      partContext.onFeat = !!feat;
      partContext.featTier = (feat?.actor && !stacking) ? Math.max(0, Math.floor(Number(feat.system?.purchasedTier) || 0)) : 0;
    }
    // Details tab: Hidden, and the players a hidden effect still shows to. A
    // GM's to decide: a player is not offered either.
    if ( partId === "details" ) {
      const shownTo = this.document.flags?.openlegend?.visibleTo;
      partContext.canHide = !!game.user?.isGM;
      partContext.hidden = !!this.document.isHidden;
      partContext.players = game.users.filter(u => !u.isGM)
        .map(u => ({ id: u.id, name: u.name, selected: Array.isArray(shownTo) && shownTo.includes(u.id) }))
        .sort((a, b) => a.name.localeCompare(b.name));
    }
    return partContext;
  }

  /** @override Render a change row with the subject/action/modifier dropdowns and Level input. */
  async _renderChange(context) {
    const { change, index } = context;
    if ( typeof change.value !== "string" ) change.value = JSON.stringify(change.value);
    Object.assign(
      change,
      ["key", "type", "value", "phase", "priority"].reduce((paths, fieldName) => {
        paths[`${fieldName}Path`] = `system.changes.${index}.${fieldName}`;
        return paths;
      }, {}));

    const cfg = CONFIG.OPENLEGEND ?? {};
    const fl = this.document.flags?.openlegend ?? {};

    // A subject the user picks ("Ask the user…"): the set it offers, and the
    // pick already made on an effect that is on a character. A row saved with
    // the pre-1.3.0 placeholder shows (and is then saved) as the current one.
    const isPrompt = !!cfg.isPromptKey?.(change.key);
    const tokens = isPrompt ? promptTokensAt(fl, change.key, index) : [];
    if ( isPrompt ) change.key = cfg.PROMPT_SUBJECT_KEY;
    const picked = String(fl.changeChoices?.[index] ?? "");
    change.isPrompt = isPrompt;
    change.promptTokens = tokens.join(",");
    change.promptPath = `flags.openlegend.changePrompts.${index}`;
    change.choicePath = `flags.openlegend.changeChoices.${index}`;
    change.choice = (isPrompt && cfg.expandPromptTokens(tokens).includes(picked)) ? picked : "";
    change.choiceLabel = cfg.effectSubjects?.[change.choice]?.label ?? "";
    context.promptKey = cfg.PROMPT_SUBJECT_KEY;
    // On a feat a row's Level is a tier.
    context.onFeat = !!featOf(this.document) && !fl.stacking;
    context.promptOptions = OpenLegendActiveEffectConfig.#promptOptions();

    const groups = CONFIG.OPENLEGEND?.effectChangeKeys ?? [];
    context.keyGroups = groups;
    // Preserve an off-catalog key (hand-written, or from a module) as its own
    // selectable option rather than silently rebinding the change.
    const known = isPrompt || groups.some(g => change.key in g.keys);
    context.unknownKey = (!known && change.key) ? change.key : "";

    context.actions = CONFIG.OPENLEGEND?.effectActions ?? {};
    context.modifierTypes = CONFIG.OPENLEGEND?.effectModifierTypes ?? {};

    // Action (bonus/penalty/override/half/double) is DERIVED from the native
    // value + type — it is not stored. A negative ADD reads back as a "penalty";
    // a "multiply" by ½ / 2 reads back as half / double. The value box shows
    // the amount without its sign (the user only ever types a positive number);
    // the Action <select> posts as olActions[i] and _processFormData signs the
    // native value from it, so a penalty is still stored negative for core.
    const numeric = Number(change.value);
    const factors = CONFIG.OPENLEGEND?.effectFactorActions ?? {};
    if ( change.type === "multiply" ) {
      change.action = (numeric === 2) ? "double" : "half";
    } else if ( change.type === "override" ) {
      change.action = "override";
    } else {
      change.action = (Number.isFinite(numeric) && (numeric < 0)) ? "penalty" : "bonus";
    }
    // Half / Double are self-contained factor operations: no value or modifier
    // input. The template disables those fields when one is selected.
    change.factorAction = change.action in factors;

    // Toggle subjects (e.g. "Lose Attribute Defense Bonuses") are pure on/off
    // flags. Behind the scenes we force value 1 / override so the flag is truthy;
    // the user never edits the Action / Value / Modifier — the template disables
    // them and the value shows the canonical 1.
    change.toggleAction = (CONFIG.OPENLEGEND?.toggleSubjectKeys ?? new Set()).has(change.key);
    if ( change.toggleAction ) {
      change.action = "override";
      change.value = "1";
    }
    change.displayValue = OpenLegendActiveEffectConfig.#magnitude(change.value);

    // Modifier type (flat/advdis), from the flag array parallel to changes.
    // Toggle subjects are always flat.
    const modes = this.document.flags?.openlegend?.changeModes;
    change.modifierType = (!change.toggleAction && Array.isArray(modes) && (modes[index] === "advdis")) ? "advdis" : "flat";
    change.modePath = `flags.openlegend.changeModes.${index}`;

    // Per-row level, from the flag array parallel to system.changes.
    const levels = this.document.flags?.openlegend?.changeLevels;
    change.level = Math.max(0, Math.floor(Number(Array.isArray(levels) ? levels[index] : 0) || 0));
    change.levelPath = `flags.openlegend.changeLevels.${index}`;

    // "Only while" conditions, from the flag array parallel to system.changes.
    change.conditionsPath = `flags.openlegend.changeConditions.${index}`;
    change.conditionsJson = JSON.stringify(cfg.normalizeConditions?.(fl.changeConditions?.[index]) ?? []);

    return foundry.applications.handlebars.renderTemplate(
      "systems/tomucatos-open-legend-rpg-system/templates/effects/change.hbs", context
    );
  }

  /**
   * @override
   * Normalize the per-row Modifier and Level flag arrays (object-with-numeric-
   * keys → array) and align them to the change rows; assign each change's
   * application phase from its subject + modifier. Native key/value/type/
   * priority are submitted directly (value carries its sign), so core's
   * add/delete keep working; we only manage the parallel flag arrays (Modifier,
   * Level, and the user-picked rows' set + pick).
   */
  _processFormData(event, form, formData) {
    const submitData = super._processFormData(event, form, formData);
    this.#processHidden(form, submitData);
    const fl = submitData.flags?.openlegend ?? {};
    const changes = submitData.system?.changes;
    const changeList = foundry.utils.isPlainObject(changes)
      ? Object.values(changes)
      : (Array.isArray(changes) ? changes : []);
    const changeCount = changeList.length;
    const factors = CONFIG.OPENLEGEND?.effectFactorActions ?? {};

    // Read the parallel flag arrays BY INDEX (not Object.values) — a disabled
    // Modifier <select> on a Half/Double row isn't posted, leaving a gap in the
    // sparse object; collapsing with Object.values would misalign later rows.
    const byIndex = (obj, i) => foundry.utils.isPlainObject(obj) ? obj[i] : (Array.isArray(obj) ? obj[i] : undefined);

    const finalKeys = CONFIG.OPENLEGEND?.finalPhaseChangeKeys;
    const toggleKeys = CONFIG.OPENLEGEND?.toggleSubjectKeys ?? new Set();
    const subjects = CONFIG.OPENLEGEND?.effectSubjects ?? {};
    const cfg = CONFIG.OPENLEGEND ?? {};
    const modes = [];
    const levels = [];
    const prompts = [];
    const choices = [];
    const conditions = [];
    const actions = submitData.olActions;
    delete submitData.olActions;                         // the Action selects: not a field
    changeList.forEach((change, i) => {
      conditions[i] = cfg.normalizeConditions?.(byIndex(fl.changeConditions, i)) ?? [];

      // A subject the user picks keeps its set, and the pick already made while
      // the set still offers it; any other row carries neither.
      const isPrompt = !!cfg.isPromptKey?.(change?.key);
      if ( isPrompt ) change.key = cfg.PROMPT_SUBJECT_KEY;
      prompts[i] = isPrompt ? cfg.normalizePromptTokens(byIndex(fl.changePrompts, i)) : [];
      const picked = String(byIndex(fl.changeChoices, i) ?? "");
      choices[i] = (isPrompt && cfg.expandPromptTokens(prompts[i]).includes(picked)) ? picked : "";

      // Toggle subjects (boolean flags): their Action / Value / Modifier inputs are
      // disabled, so backfill the canonical override 1 / flat / initial here — this
      // is what makes the flag reliably truthy regardless of what's posted.
      const isToggle = toggleKeys.has(change?.key);
      if ( isToggle ) {
        change.type = "override";
        change.value = "1";
        modes[i] = "flat";
        levels[i] = Math.max(0, Math.floor(Number(byIndex(fl.changeLevels, i)) || 0));
        change.phase = "initial";
        return;
      }

      // Half / Double rows post type="multiply"; their value input is disabled,
      // so backfill the factor here and force flat (adv/dis is meaningless).
      const isFactor = (change?.type === "multiply");
      if ( isFactor ) {
        const v = Number(change.value);
        change.value = String((v === 2) ? 2 : ((v === 0.5) ? 0.5 : (Math.abs(v) >= 1.5 ? 2 : 0.5)));
      }
      // The Value box holds a positive amount; the Action gives it its sign. A
      // row whose Action wasn't posted keeps the sign it was stored with.
      else if ( !OpenLegendActiveEffectConfig.#isBlank(change?.value) ) {
        const mag = Number(OpenLegendActiveEffectConfig.#magnitude(change.value));
        const action = byIndex(actions, i);
        const negative = (change.type === "add")
          && ((action === "penalty") || ((action === undefined) && (Number(change.value) < 0)));
        if ( Number.isFinite(mag) ) change.value = String(negative ? -mag : mag);
      }
      modes[i] = isFactor ? "flat" : ((byIndex(fl.changeModes, i) === "advdis") ? "advdis" : "flat");
      levels[i] = Math.max(0, Math.floor(Number(byIndex(fl.changeLevels, i)) || 0));

      // Phase: a flat change to a derived value (defenses, Speed, max HP) applies
      // "final"; adv/dis writes a flag (never derived) → always initial. Factor
      // ops on a derived subject are flat too, so they follow the same rule.
      // A row with conditions applies as late as it can (see changePhaseFor).
      const flat = (modes[i] !== "advdis");
      change.phase = cfg.changePhaseFor
        ? cfg.changePhaseFor(change.key, !flat, conditions[i].length > 0)
        : ((flat && finalKeys?.has(change.key) && subjects[change.key]?.flat) ? "final" : "initial");
    });

    foundry.utils.setProperty(submitData, "flags.openlegend.changeModes", modes.slice(0, changeCount));
    foundry.utils.setProperty(submitData, "flags.openlegend.changeLevels", levels.slice(0, changeCount));
    foundry.utils.setProperty(submitData, "flags.openlegend.changePrompts", prompts.slice(0, changeCount));
    foundry.utils.setProperty(submitData, "flags.openlegend.changeChoices", choices.slice(0, changeCount));
    foundry.utils.setProperty(submitData, "flags.openlegend.changeConditions", conditions.slice(0, changeCount));
    return submitData;
  }

  /**
   * @override
   * When the Action <select> changes, rewrite the row's native value + type to
   * match (so the choice lives in fields core persists), and enable/disable the
   * Value and Modifier inputs:
   *   - bonus   → type add   (value box keeps |v|; signed + on save)
   *   - penalty → type add   (value box keeps |v|; signed − on save)
   *   - override→ type override
   *   - half    → type multiply, value 0.5, Value + Modifier disabled
   *   - double  → type multiply, value 2,   Value + Modifier disabled
   */
  _onChangeForm(formConfig, event) {
    const el = event.target;

    // A control of an "Only while" line: not a form field. Write the line back to
    // the row's list (a new condition type starts afresh and redraws the line).
    const line = el?.closest?.("[data-cond-line]");
    if ( line ) {
      this.#onConditionControl(line, el);
      return;
    }

    // The "add to the choice" picker of a user-picked row: not a form field. Add
    // the picked group / subject to the row's set and empty the picker again.
    if ( el?.matches?.("select[data-prompt-add]") ) {
      const token = el.value;
      if ( token ) {
        el.value = "";
        this.#editPromptTokens(el.closest("li"), tokens => [...tokens, token]);
      }
      return;
    }

    // Subject (key) changed: if it's now a toggle subject, force the row to the
    // canonical override 1 / flat and disable the Action / Value / Modifier so the
    // user can't (and needn't) touch them. Re-enable them otherwise.
    if ( el?.matches?.('select[name$=".key"]') ) {
      const toggleKeys = CONFIG.OPENLEGEND?.toggleSubjectKeys ?? new Set();
      const row = el.closest("li");
      // "Ask the user…" shows the row's set of choices; any other subject hides it.
      const promptSet = row?.querySelector(".ol-prompt-set");
      if ( promptSet ) promptSet.hidden = (el.value !== CONFIG.OPENLEGEND?.PROMPT_SUBJECT_KEY);
      const isToggle = toggleKeys.has(el.value);
      const actionSelect = row?.querySelector('select[data-action-select]');
      const valueInput = row?.querySelector('input[name$=".value"]');
      const typeInput = row?.querySelector('[name$=".type"]');
      const modeSelect = row?.querySelector('select[name*=".changeModes."]');
      if ( isToggle ) {
        if ( typeInput ) typeInput.value = "override";
        if ( valueInput ) valueInput.value = "1";
        if ( actionSelect ) actionSelect.value = "override";
        if ( modeSelect ) modeSelect.value = "flat";
        OpenLegendActiveEffectConfig.#refreshSearchBox(actionSelect, modeSelect);
      }
      if ( actionSelect ) actionSelect.disabled = isToggle;
      if ( valueInput ) valueInput.readOnly = isToggle;
      if ( modeSelect ) modeSelect.disabled = isToggle;
    }

    // The Value box takes a positive amount only: a typed "-3" becomes "3" and
    // the Action (Bonus / Penalty) alone decides the sign.
    if ( el?.matches?.('input[name^="system.changes."][name$=".value"]') && !el.readOnly ) {
      el.value = OpenLegendActiveEffectConfig.#magnitude(el.value);
    }

    if ( el?.matches?.('select[data-action-select]') ) {
      const row = el.closest("li");
      const valueInput = row?.querySelector('input[name$=".value"]');
      const typeInput = row?.querySelector('[name$=".type"]');
      const modeSelect = row?.querySelector('select[name*=".changeModes."]');
      const action = el.value;
      const factors = CONFIG.OPENLEGEND?.effectFactorActions ?? {};
      const isFactor = action in factors;

      if ( typeInput ) typeInput.value = isFactor ? "multiply" : ((action === "override") ? "override" : "add");
      if ( valueInput ) {
        if ( isFactor ) valueInput.value = String(factors[action]);
        else if ( action !== "override" ) {
          // The box only ever shows a positive amount; the sign is applied on save.
          valueInput.value = OpenLegendActiveEffectConfig.#magnitude(valueInput.value);
        }
        // readonly (not disabled) so the factor value still submits on save.
        valueInput.readOnly = isFactor;
      }
      // Half / Double are inherently flat number operations — disable (and reset)
      // the Modifier select so it can't claim adv/dis.
      if ( modeSelect ) {
        if ( isFactor ) modeSelect.value = "flat";
        modeSelect.disabled = isFactor;
        OpenLegendActiveEffectConfig.#refreshSearchBox(modeSelect);
      }
    }
    super._onChangeForm(formConfig, event);
  }

  /**
   * A change value without its sign, as the Value box shows it ("-3" → "3").
   * Blank or non-numeric text is kept as it is.
   * @param {*} value
   * @returns {string}
   */
  static #magnitude(value) {
    if ( OpenLegendActiveEffectConfig.#isBlank(value) ) return "";
    const n = Number(value);
    return Number.isFinite(n) ? String(Math.abs(n)) : String(value);
  }

  /** @param {*} value  @returns {boolean}  Whether a change value is empty. */
  static #isBlank(value) {
    return (value === null) || (value === undefined) || (String(value).trim() === "") || (value === "null");
  }

  /**
   * Hidden and its "Shown To" boxes (Details tab): store the ticked players as
   * `flags.openlegend.visibleTo`, and retire a "Show Icon: Never" saved before
   * the toggle existed — once Hidden is stored for the effect it alone decides,
   * so a GM who unticks it gets the icon back. Nothing is touched when the
   * fields were not offered (a player's sheet).
   * @param {HTMLFormElement} form
   * @param {object} submitData   Mutated.
   */
  #processHidden(form, submitData) {
    delete submitData.olVisibleTo;                       // the boxes' own name: not a field
    const box = form?.querySelector('input[name="flags.openlegend.hidden"]');
    if ( !box ) return;
    submitData.flags ??= {};
    submitData.flags.openlegend ??= {};
    submitData.flags.openlegend.hidden = box.checked;
    submitData.flags.openlegend.visibleTo = [...form.querySelectorAll('input[name="olVisibleTo"]:checked')].map(i => i.value);
    if ( this.document._source.showIcon === CONST.ACTIVE_EFFECT_SHOW_ICON.NEVER ) {
      submitData.showIcon = CONST.ACTIVE_EFFECT_SHOW_ICON.ALWAYS;
    }
  }

  /* -------------------------------------------- */
  /*  Searchable boxes and user-picked rows        */
  /* -------------------------------------------- */

  /**
   * @override
   * Turn every dropdown of the change rows into a searchable box, and draw the
   * chips of each user-picked row's set. Runs after every render, so rows added
   * by a re-render are covered (a select already converted is left alone).
   */
  _onRender(context, options) {
    super._onRender(context, options);
    for ( const row of this.element.querySelectorAll(".tab.changes ol[data-changes] > li") ) {
      this.#drawPromptChips(row);
      searchableSelect(row.querySelector('select[name$=".key"]'));
      searchableSelect(row.querySelector("select[data-action-select]"));
      searchableSelect(row.querySelector('select[name*=".changeModes."]'));
      searchableSelect(row.querySelector("select[data-prompt-add]"), { placeholder: "Add a group or a subject…" });
      this.#drawConditions(row);
    }
    // The dropdowns of the other tabs (duration units, expiry, icon display) too.
    for ( const select of this.element.querySelectorAll(".tab:not(.changes) select") ) {
      searchableSelect(select, { allowEmpty: true });
    }
    // Hidden (Details tab): the "Shown To" players are offered only while it is ticked.
    const hidden = this.element.querySelector('input[name="flags.openlegend.hidden"]');
    const shownTo = this.element.querySelector(".ol-effect-visible-to");
    if ( hidden && shownTo ) hidden.addEventListener("change", () => { shownTo.hidden = !hidden.checked; });
  }

  /**
   * Make the searchable box of each given select show the value just set on it
   * from code. A "change" that does not bubble reaches the box's own listener
   * but not the form's, so nothing is processed twice.
   * @param {...(HTMLSelectElement|null)} selects
   */
  static #refreshSearchBox(...selects) {
    for ( const select of selects ) select?.dispatchEvent(new Event("change"));
  }

  /**
   * What the "add to the choice" picker lists: the named groups, then every
   * single subject that takes a value (an on/off subject cannot be offered).
   * @returns {Array<{group: string, options: Record<string, string>}>}
   */
  static #promptOptions() {
    const cfg = CONFIG.OPENLEGEND ?? {};
    const toggles = cfg.toggleSubjectKeys ?? new Set();
    return [
      {
        group: "Groups",
        options: Object.fromEntries(Object.entries(cfg.effectPromptGroups ?? {})
          .map(([id, group]) => [`group:${id}`, group.label]))
      },
      ...(cfg.effectChangeKeys ?? []).map(g => ({
        group: g.group,
        options: Object.fromEntries(Object.entries(g.keys).filter(([key]) => !toggles.has(key)))
      }))
    ];
  }

  /**
   * Draw a user-picked row's set as chips, from its hidden input (the one thing
   * that is saved). Each chip removes its group / subject from the set.
   * @param {HTMLLIElement} row
   */
  #drawPromptChips(row) {
    const cfg = CONFIG.OPENLEGEND ?? {};
    const holder = row?.querySelector("[data-prompt-chips]");
    if ( !holder ) return;
    const tokens = cfg.normalizePromptTokens(row.querySelector("[data-prompt-tokens]")?.value);
    const chips = tokens.map(token => {
      const chip = document.createElement("span");
      chip.className = "ol-prompt-chip";
      chip.dataset.token = token;
      chip.append(cfg.promptTokenLabel(token));
      const remove = document.createElement("a");
      remove.dataset.action = "removePromptToken";
      remove.dataset.tooltip = "Remove from the choice";
      remove.setAttribute("aria-label", `Remove ${cfg.promptTokenLabel(token)} from the choice`);
      const icon = document.createElement("i");
      icon.className = "fa-solid fa-xmark";
      remove.append(icon);
      chip.append(remove);
      return chip;
    });
    if ( !chips.length ) {
      const empty = document.createElement("em");
      empty.className = "ol-prompt-empty";
      empty.textContent = "nothing yet";
      chips.push(empty);
    }
    holder.replaceChildren(...chips);
  }

  /**
   * Change a user-picked row's set in the form (saved with the sheet, like every
   * other field). A pick the new set no longer offers is forgotten.
   * @param {HTMLLIElement} row
   * @param {(tokens: string[]) => string[]} edit
   */
  #editPromptTokens(row, edit) {
    const cfg = CONFIG.OPENLEGEND ?? {};
    const input = row?.querySelector("[data-prompt-tokens]");
    if ( !input ) return;
    const tokens = cfg.normalizePromptTokens(edit(cfg.normalizePromptTokens(input.value)));
    input.value = tokens.join(",");
    const choice = row.querySelector("[data-prompt-choice]");
    if ( choice?.value && !cfg.expandPromptTokens(tokens).includes(choice.value) ) {
      OpenLegendActiveEffectConfig.#forgetChoice(row);
    }
    this.#drawPromptChips(row);
  }

  /** Empty a row's stored pick and hide its "Chosen" note. */
  static #forgetChoice(row) {
    const choice = row?.querySelector("[data-prompt-choice]");
    if ( choice ) choice.value = "";
    const note = row?.querySelector("[data-prompt-choice-note]");
    if ( note ) note.hidden = true;
  }

  /**
   * Remove a group / subject from a user-picked row's set (its chip's ✕).
   * @this {OpenLegendActiveEffectConfig}
   */
  static #onRemovePromptToken(event, target) {
    const token = target.closest("[data-token]")?.dataset.token;
    this.#editPromptTokens(target.closest("li"), tokens => tokens.filter(t => t !== token));
  }

  /**
   * Forget the subject picked for a row, so the user is asked again when the
   * effect is saved.
   * @this {OpenLegendActiveEffectConfig}
   */
  static #onClearPromptChoice(event, target) {
    OpenLegendActiveEffectConfig.#forgetChoice(target.closest("li"));
  }

  /* -------------------------------------------- */
  /*  "Only while" conditions                     */
  /* -------------------------------------------- */

  /**
   * The banes, boons, feats, perks and flaws a condition can name, read when the
   * Changes tab is prepared (see conditionRefLists).
   * @type {Record<string, Array<{value: string, label: string, img: string}>>}
   */
  #refLists = {};

  /**
   * A row's conditions as the form holds them, lines not finished yet (no type
   * picked) included.
   * @param {HTMLLIElement} row
   * @returns {Array<{type: string, op: string, value: (number|string)}>}
   */
  static #readConditions(row) {
    const raw = row?.querySelector("[data-conditions-json]")?.value ?? "[]";
    try {
      const list = JSON.parse(raw || "[]");
      return Array.isArray(list) ? list.map(c => ({ type: String(c?.type ?? ""), op: String(c?.op ?? ""), value: c?.value ?? "" })) : [];
    } catch ( _err ) {
      return [];
    }
  }

  /** Write a row's conditions back to its hidden input and redraw them. */
  #writeConditions(row, list) {
    const input = row?.querySelector("[data-conditions-json]");
    if ( !input ) return;
    input.value = JSON.stringify(list);
    this.#drawConditions(row);
  }

  /**
   * Draw the "Only while" lines of a row from its hidden input: the condition, its
   * comparison, its number or what it names, and a remove button. Each dropdown is
   * a searchable box.
   * @param {HTMLLIElement} row
   */
  #drawConditions(row) {
    const holder = row?.querySelector("[data-cond-lines]");
    if ( !holder ) return;
    const list = OpenLegendActiveEffectConfig.#readConditions(row);
    holder.replaceChildren(...list.map((cond, j) => this.#conditionLine(cond, j)));
    row.querySelector("[data-conditions]")?.classList.toggle("has-conditions", list.length > 0);
    for ( const line of holder.querySelectorAll("[data-cond-line]") ) {
      searchableSelect(line.querySelector("select[data-cond-type]"), { placeholder: "Choose a condition…" });
      searchableSelect(line.querySelector("select[data-cond-op]"));
      searchableSelect(line.querySelector("select[data-cond-ref]"), { placeholder: "Type to search…" });
    }
  }

  /**
   * One "Only while" line.
   * @param {{type: string, op: string, value: (number|string)}} cond
   * @param {number} index
   * @returns {HTMLDivElement}
   */
  #conditionLine(cond, index) {
    const cfg = CONFIG.OPENLEGEND ?? {};
    const meta = cfg.effectConditions?.[cond.type];
    const make = (tag, props = {}) => Object.assign(document.createElement(tag), props);
    const option = (value, label, selected, img) => {
      const o = make("option", { value, textContent: label, selected });
      if ( img ) o.dataset.img = img;
      return o;
    };
    const line = make("div", { className: "ol-cond-line" });
    line.dataset.condLine = String(index);

    // The condition.
    const type = make("select", { className: "ol-cond-type" });
    type.dataset.condType = "";
    type.setAttribute("aria-label", "Condition");
    type.append(option("", "", !meta));
    for ( const g of (cfg.conditionGroups?.() ?? []) ) {
      const group = make("optgroup", { label: g.group });
      for ( const [id, label] of Object.entries(g.options) ) group.append(option(id, label, id === cond.type));
      type.append(group);
    }
    line.append(make("div", { className: "ol-cond-cell ol-cond-type-cell" }));
    line.lastChild.append(type);

    if ( meta ) {
      // The comparison.
      const ops = cfg.conditionOpsFor(cond.type);
      const op = make("select", { className: "ol-cond-op" });
      op.dataset.condOp = "";
      op.setAttribute("aria-label", "Comparison");
      const current = (cond.op in ops) ? cond.op : Object.keys(ops)[0];
      for ( const [k, label] of Object.entries(ops) ) op.append(option(k, label, k === current));
      line.append(make("div", { className: "ol-cond-cell ol-cond-op-cell" }));
      line.lastChild.append(op);

      // The number, or what the condition names.
      if ( meta.kind === "number" ) {
        const cell = make("div", { className: "ol-cond-cell ol-cond-value-cell" });
        const input = make("input", { type: "number", step: "any", value: String(Number(cond.value) || 0) });
        input.dataset.condValue = "";
        input.setAttribute("aria-label", "Value");
        cell.append(input);
        if ( meta.unit ) cell.append(make("span", { className: "ol-cond-unit", textContent: meta.unit }));
        line.append(cell);
      } else if ( meta.ref ) {
        const ref = make("select", { className: "ol-cond-ref" });
        ref.dataset.condRef = "";
        ref.setAttribute("aria-label", meta.label);
        ref.append(option("", "", !cond.value));
        const entries = [
          ...Object.entries(cfg.conditionRefOptions?.(meta.ref) ?? {}).map(([value, label]) => ({ value, label })),
          ...(this.#refLists[meta.ref] ?? [])
        ];
        if ( cond.value && !entries.some(e => e.value === cond.value) ) entries.push({ value: String(cond.value), label: String(cond.value) });
        for ( const e of entries ) ref.append(option(e.value, e.label, e.value === cond.value, e.img));
        line.append(make("div", { className: "ol-cond-cell ol-cond-value-cell" }));
        line.lastChild.append(ref);
      }
    }

    const remove = make("a", { className: "ol-cond-remove" });
    remove.dataset.action = "removeCondition";
    remove.dataset.tooltip = "Remove this condition";
    remove.setAttribute("aria-label", "Remove this condition");
    remove.append(make("i", { className: "fa-solid fa-xmark" }));
    line.append(remove);
    return line;
  }

  /**
   * A control of an "Only while" line changed: write it to the row's list. A new
   * condition type starts with its first comparison and an empty value.
   * @param {HTMLDivElement} line
   * @param {HTMLElement} el
   */
  #onConditionControl(line, el) {
    const cfg = CONFIG.OPENLEGEND ?? {};
    const row = line.closest("li");
    const index = Number(line.dataset.condLine);
    const list = OpenLegendActiveEffectConfig.#readConditions(row);
    const cond = list[index];
    if ( !cond ) return;
    if ( el.matches("select[data-cond-type]") ) {
      if ( el.value === cond.type ) return;
      const meta = cfg.effectConditions?.[el.value];
      cond.type = el.value;
      cond.op = Object.keys(cfg.conditionOpsFor?.(el.value) ?? {})[0] ?? "";
      cond.value = (meta?.kind === "number") ? ((el.value === "hpPct") ? 50 : 0) : "";
      this.#writeConditions(row, list);
      return;
    }
    if ( el.matches("select[data-cond-op]") ) cond.op = el.value;
    else if ( el.matches("input[data-cond-value]") ) cond.value = Number(el.value) || 0;
    else if ( el.matches("select[data-cond-ref]") ) cond.value = el.value;
    else return;
    // Only the hidden input changes: the line already shows what was picked.
    const input = row?.querySelector("[data-conditions-json]");
    if ( input ) input.value = JSON.stringify(list);
  }

  /**
   * Add an "Only while" line to a row; its condition is picked next.
   * @this {OpenLegendActiveEffectConfig}
   */
  static #onAddCondition(event, target) {
    const row = target.closest("li");
    const list = OpenLegendActiveEffectConfig.#readConditions(row);
    list.push({ type: "", op: "", value: "" });
    this.#writeConditions(row, list);
    // Open the new line's condition box at once.
    const lines = row.querySelectorAll("[data-cond-line]");
    lines[lines.length - 1]?.querySelector(".ol-search-select input")?.focus();
  }

  /**
   * Remove an "Only while" line.
   * @this {OpenLegendActiveEffectConfig}
   */
  static #onRemoveCondition(event, target) {
    const row = target.closest("li");
    const index = Number(target.closest("[data-cond-line]")?.dataset.condLine);
    const list = OpenLegendActiveEffectConfig.#readConditions(row);
    if ( !Number.isInteger(index) ) return;
    list.splice(index, 1);
    this.#writeConditions(row, list);
  }

  /**
   * Add a change row, then keep the parallel flag arrays (Modifier, Level, the
   * user-picked set and pick) aligned by appending a default entry for the new row.
   * @this {OpenLegendActiveEffectConfig}
   */
  static async #onAddChange() {
    const submitData = this._processFormData(null, this.form, new foundry.applications.ux.FormDataExtended(this.form));
    const changes = Object.values(submitData.system?.changes ?? {});
    changes.push(this.document.system.schema.fields.changes.element.getInitialValue());
    const fl = submitData.flags?.openlegend ?? {};
    return this.submit({ updateData: { system: { changes }, flags: { openlegend: {
      changeModes: [...(fl.changeModes ?? []), "flat"],
      changeLevels: [...(fl.changeLevels ?? []), 0],
      changePrompts: [...(fl.changePrompts ?? []), []],
      changeChoices: [...(fl.changeChoices ?? []), ""],
      changeConditions: [...(fl.changeConditions ?? []), []]
    } } } });
  }

  /**
   * Delete a change row, splicing the same index out of the parallel flag
   * arrays so they stay aligned.
   * @this {OpenLegendActiveEffectConfig}
   * @param {PointerEvent} event
   * @param {HTMLElement} target
   */
  static async #onDeleteChange(event, target) {
    const submitData = this._processFormData(null, this.form, new foundry.applications.ux.FormDataExtended(this.form));
    const changes = Object.values(submitData.system?.changes ?? {});
    const index = Number(target.closest("[data-index]")?.dataset.index);
    if ( !Number.isInteger(index) ) return;
    changes.splice(index, 1);
    const fl = submitData.flags?.openlegend ?? {};
    const without = list => { const next = [...(list ?? [])]; next.splice(index, 1); return next; };
    return this.submit({ updateData: { system: { changes }, flags: { openlegend: {
      changeModes: without(fl.changeModes),
      changeLevels: without(fl.changeLevels),
      changePrompts: without(fl.changePrompts),
      changeChoices: without(fl.changeChoices),
      changeConditions: without(fl.changeConditions)
    } } } });
  }
}
