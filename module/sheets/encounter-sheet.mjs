/**
 * The sheet of an encounter (module/encounter.mjs), on one page:
 *
 *  Compared with   a party, dropped on the sheet, or a fixed total level;
 *  Difficulty      the enemies' total level against the Easy, Moderate and Hard
 *                  budgets of the rules;
 *  Enemies         a row per kind of enemy, drawn like a party's member, with how
 *                  many there are, whether they are minions, and what they are
 *                  worth. The image is dragged onto the map to place a token.
 */
import { ACTOR_TYPE_LABELS, actorStats, hpBar } from "../helpers/actor-stats.mjs";
import {
  MAX_COUNT, addEnemy, assess, budgetLevel, canBeMinion, encounterEnemies, encounterParty, enemyTokens, enemyWorth,
  minionHp, moveEnemy, partyLevels, removeEnemy, setCount, setMinion, setParty
} from "../encounter.mjs";
import { PARTY_TYPE, tokenImage } from "../party.mjs";

const { HandlebarsApplicationMixin } = foundry.applications.api;
const { ActorSheetV2 } = foundry.applications.sheets;

/** How far the difficulty bar reaches, as a multiple of the party's level. */
const BAR_REACH = 2.4;

/** A number of levels as the sheet writes it: thirds are cut to one decimal. */
const levels = value => value.toLocaleString(game.i18n.lang, { maximumFractionDigits: 1 });
const nLevels = value => `${levels(value)} level${Math.abs(value - 1) < 0.05 ? "" : "s"}`;

export class OpenLegendEncounterSheet extends HandlebarsApplicationMixin(ActorSheetV2) {

  /** @override */
  static DEFAULT_OPTIONS = {
    classes: ["openlegend", "sheet", "actor", "ol-party-sheet", "ol-encounter-sheet"],
    position: { width: 780, height: 760 },
    window: { resizable: true },
    form: { submitOnChange: true, closeOnSubmit: false },
    actions: {
      partyOpen: OpenLegendEncounterSheet.#onPartyOpen,
      partyRemove: OpenLegendEncounterSheet.#onPartyRemove,
      enemyOpen: OpenLegendEncounterSheet.#onEnemyOpen,
      enemyRemove: OpenLegendEncounterSheet.#onEnemyRemove,
      enemyMore: OpenLegendEncounterSheet.#onEnemyMore,
      enemyFewer: OpenLegendEncounterSheet.#onEnemyFewer
    }
  };

  /** @override */
  static PARTS = {
    body: {
      template: "systems/tomucatos-open-legend-rpg-system/templates/actor/encounter-sheet.hbs",
      root: true,
      templates: ["systems/tomucatos-open-legend-rpg-system/templates/actor/parts/row-stats.hbs"],
      scrollable: [""]
    }
  };

  /* -------------------------------------------- */
  /*  Context                                     */
  /* -------------------------------------------- */

  /** An encounter has no token of its own to configure. @override */
  _getHeaderControls() {
    return super._getHeaderControls().filter(({ action }) => !["configurePrototypeToken", "showTokenArtwork"].includes(action));
  }

  /** @override */
  async _prepareContext(options) {
    const context = await super._prepareContext(options);
    const encounter = this.document;
    const party = encounterParty(encounter);
    const enemies = encounterEnemies(encounter);
    const level = budgetLevel(encounter);
    const total = enemies.reduce((sum, enemy) => sum + enemyWorth(enemy), 0);
    const count = enemies.reduce((sum, enemy) => sum + enemy.count, 0);

    context.actor = encounter;
    context.canEdit = this.isEditable;
    context.fixed = encounter.system.budget === "fixed";
    context.fixedLevel = encounter.system.fixedLevel;
    context.party = party && this.#partyCard(party);
    context.difficulty = this.#difficulty(level, total);
    context.enemies = enemies.map(enemy => this.#enemyRow(enemy));
    context.maxCount = MAX_COUNT;
    context.summary = [
      `${count} ${count === 1 ? "enemy" : "enemies"}`,
      ...(context.difficulty.label ? [context.difficulty.label] : [])
    ].join(" · ");
    return context;
  }

  #partyCard(party) {
    const members = partyLevels(party);
    return {
      name: party.name, img: tokenImage(party),
      canOpen: party.testUserPermission(game.user, "LIMITED"),
      total: members.reduce((sum, member) => sum + (member.level ?? 0), 0),
      members: members.map(({ actor, level }) => ({ name: actor.name, level }))
    };
  }

  /** The difficulty: its name, the bar with the three budgets on it, and a tile per budget. */
  #difficulty(level, total) {
    const { difficulty, budgets } = assess(level, total);
    const percent = value => Math.max(0, Math.min(100, (value / (level * BAR_REACH)) * 100));
    const label = difficulty?.label ?? "";
    // The rules stop at Hard: a fight beyond it says by how much.
    const over = difficulty?.id === "hard" ? Math.max(0, -difficulty.left) : 0;
    let note = "";
    if ( !level ) note = this.document.system.budget === "fixed" ? "Enter the total level to compare the enemies with." : "Drop a party with members who have a level, or use a fixed level.";
    else if ( !total ) note = "Add enemies to see how hard the encounter is.";
    else if ( over > 0.05 ) note = `${nLevels(over)} over the Hard budget`;
    return {
      id: difficulty?.id ?? "none", label, note,
      total: levels(total), level: levels(level),
      fill: level ? percent(total) : 0,
      budgets: budgets.map(row => ({
        id: row.id, label: row.label, factor: `× ${levels(row.factor)}`,
        target: levels(row.target), at: level ? percent(row.target) : 0,
        current: row.id === difficulty?.id,
        state: !level ? "" : Math.abs(row.left) < 0.05 ? "On budget" : row.left > 0 ? `${levels(row.left)} left` : `${levels(-row.left)} over`
      }))
    };
  }

  #enemyRow(enemy) {
    const { id, actor, count, minion } = enemy;
    const stats = actorStats(actor);
    if ( minion ) stats.hp = hpBar(Math.min(stats.hp.value, minionHp(actor)), stats.hp.max, stats.hp.lethal);
    const tokens = enemyTokens(this.document, id);
    const type = ACTOR_TYPE_LABELS[actor.type] ?? "";
    return {
      id, count, minion, name: actor.name, img: tokenImage(actor),
      isOwner: actor.isOwner,
      canOpen: actor.testUserPermission(game.user, "LIMITED"),
      canBeMinion: canBeMinion(actor),
      minionTip: `Three minions are worth one creature of their level, and their current HP is a quarter of its hit points, rounded up (${minionHp(actor)}).`,
      subtitle: [`Level ${actor.system.level ?? 0} ${type}`.trim(), actor.system.archetype].filter(Boolean).join(" · "),
      worth: nLevels(enemyWorth(enemy)),
      worthTip: actor.type === "boss" ? "A boss is worth 4 times its level."
        : minion ? "A minion is worth a third of its level." : "Worth its level.",
      // The tokens on the map have hit points of their own: say how each is doing.
      placed: tokens.length,
      tokens: tokens.map(({ name, actor }) => {
        const hp = hpBar(Number(actor?.system.health?.value) || 0, Number(actor?.system.health?.max) || 0);
        return { name, ...hp, down: hp.value <= 0 };
      }),
      ...stats
    };
  }

  /* -------------------------------------------- */
  /*  Rendering                                   */
  /* -------------------------------------------- */

  /** @override */
  async _onRender(context, options) {
    await super._onRender(context, options);
    // A row's controls are no fields of the form: they change that row alone.
    for ( const input of this.element.querySelectorAll("[data-enemy-count], [data-enemy-minion]") ) {
      input.addEventListener("change", event => {
        event.stopPropagation();
        if ( !this.isEditable ) return;
        const id = input.closest("[data-enemy-id]").dataset.enemyId;
        if ( "enemyMinion" in input.dataset ) setMinion(this.document, id, input.checked);
        else setCount(this.document, id, () => input.value);
      });
      input.addEventListener("keydown", event => {
        if ( event.key !== "Enter" ) return;
        event.preventDefault();      // Enter would submit the sheet, not the number
        input.blur();
      });
    }
  }

  /* -------------------------------------------- */
  /*  Drag and drop                               */
  /* -------------------------------------------- */

  /** @override */
  async _onDragStart(event) {
    const row = this.#rowOf(event.currentTarget);
    if ( !row ) return;
    event.stopPropagation();
    // `encounter` and `enemy` mark the drag for the canvas, which places the token (dropEnemy).
    event.dataTransfer.setData("text/plain", JSON.stringify({
      type: "Actor", uuid: row.uuid, encounter: this.document.uuid, enemy: row.id
    }));
  }

  /** A row dropped on another one of this encounter takes its place. @override */
  async _onDrop(event) {
    const data = foundry.applications.ux.TextEditor.implementation.getDragEventData(event);
    if ( data.encounter !== this.document.uuid ) return super._onDrop(event);
    if ( this.isEditable ) await moveEnemy(this.document, data.enemy, this.#idAt(event.target));
  }

  /** @override */
  async _onDropActor(event, actor) {
    if ( !this.isEditable ) return null;
    if ( actor.type === PARTY_TYPE ) {
      await setParty(this.document, actor);
      return actor;
    }
    return addEnemy(this.document, actor, this.#idAt(event.target));
  }

  /** An encounter carries no items. @override */
  async _onDropItem() {
    return null;
  }

  /** Nor effects. @override */
  async _onDropActiveEffect() {
    return null;
  }

  /* -------------------------------------------- */
  /*  Actions                                     */
  /* -------------------------------------------- */

  #idAt(element) {
    return element?.closest?.("[data-enemy-id]")?.dataset.enemyId ?? "";
  }

  #rowOf(element) {
    const id = this.#idAt(element);
    return encounterEnemies(this.document).find(row => row.id === id);
  }

  /** @this {OpenLegendEncounterSheet} */
  static #onPartyOpen() {
    encounterParty(this.document)?.sheet.render({ force: true });
  }

  /** @this {OpenLegendEncounterSheet} */
  static async #onPartyRemove() {
    if ( this.isEditable ) await this.document.update({ "system.party": "" });
  }

  /** @this {OpenLegendEncounterSheet} */
  static #onEnemyOpen(event, target) {
    this.#rowOf(target)?.actor.sheet.render({ force: true });
  }

  /** @this {OpenLegendEncounterSheet} */
  static async #onEnemyRemove(event, target) {
    if ( this.isEditable ) await removeEnemy(this.document, this.#idAt(target));
  }

  /** @this {OpenLegendEncounterSheet} */
  static async #onEnemyMore(event, target) {
    if ( this.isEditable ) await setCount(this.document, this.#idAt(target), count => count + 1);
  }

  /** @this {OpenLegendEncounterSheet} */
  static async #onEnemyFewer(event, target) {
    if ( this.isEditable ) await setCount(this.document, this.#idAt(target), count => count - 1);
  }
}
