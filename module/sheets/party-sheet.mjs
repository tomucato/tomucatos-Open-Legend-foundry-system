/**
 * The sheet of a party (module/party.mjs). Three tabs:
 *
 *  Overview          a slot per member, filled by dropping an actor: token image
 *                    (its owner drags it onto the map), HP, defenses, the
 *                    attributes above 0 and the banes and boons it is under;
 *  Stash             what each member carries and their wealth level, and the
 *                    items the party shares, with Take and Give;
 *  Hangar / Stable   the party's mounts and vehicles, drawn like the members.
 *
 * What a player is shown of the actors that are not theirs is the GM's choice
 * (Configure OPL). Everything on the sheet is read from the actors themselves.
 */
import { openPartyConfig } from "../dialogs/party-config.mjs";
import { ACTOR_TYPE_LABELS, actorStats } from "../helpers/actor-stats.mjs";
import {
  STASH_TYPES, addToParty, canSee, copyToStash, giveFromStash, handOver, ownedMembers, partyHangar,
  partyMembers, removeFromParty, shownAs, stashAllowed, takeFromStash
} from "../party.mjs";

const { HandlebarsApplicationMixin } = foundry.applications.api;
const { ActorSheetV2 } = foundry.applications.sheets;

/** How many slots the Overview draws at least; there is always an empty one to drop on. */
const MIN_SLOTS = 4;

const SECTIONS = { weapon: "Weapons", armor: "Armor", gear: "Adventuring Gear" };

export class OpenLegendPartySheet extends HandlebarsApplicationMixin(ActorSheetV2) {

  /** @override */
  static DEFAULT_OPTIONS = {
    classes: ["openlegend", "sheet", "actor", "ol-party-sheet"],
    position: { width: 780, height: 720 },
    window: { resizable: true },
    form: { submitOnChange: true, closeOnSubmit: false },
    actions: {
      configureOpenLegend: OpenLegendPartySheet.#onConfigure,
      memberOpen: OpenLegendPartySheet.#onMemberOpen,
      memberRemove: OpenLegendPartySheet.#onMemberRemove,
      stashTake: OpenLegendPartySheet.#onStashTake,
      stashGive: OpenLegendPartySheet.#onStashGive,
      stashOpen: OpenLegendPartySheet.#onStashOpen,
      stashDelete: OpenLegendPartySheet.#onStashDelete
    }
  };

  /** @override */
  static PARTS = {
    body: {
      template: "systems/tomucatos-open-legend-rpg-system/templates/actor/party-sheet.hbs",
      root: true,
      templates: [
        "templates/generic/tab-navigation.hbs",
        "systems/tomucatos-open-legend-rpg-system/templates/actor/parts/party-row.hbs",
        "systems/tomucatos-open-legend-rpg-system/templates/actor/parts/row-stats.hbs"
      ],
      scrollable: [""]
    }
  };

  /** @override */
  static TABS = {
    primary: {
      tabs: [
        { id: "overview", label: "Overview" },
        { id: "stash", label: "Stash" },
        { id: "hangar", label: "Hangar / Stable" }
      ],
      initial: "overview"
    }
  };

  /** What is typed in the stash's search box: kept while the sheet is open. */
  #filter = "";

  /** The member cards of the Stash tab that are unfolded, by uuid. */
  #unfolded = new Set();

  /* -------------------------------------------- */

  /** "Configure OPL" in the header menu (⋮), for the GM. @override */
  _getHeaderControls() {
    const controls = super._getHeaderControls();
    if ( !game.user.isGM ) return controls;
    const entry = { action: "configureOpenLegend", icon: "fa-solid fa-sliders", label: "Configure OPL" };
    const after = controls.findIndex(control => control.action === "configureSheet");
    controls.splice(after < 0 ? controls.length : after + 1, 0, entry);
    return controls;
  }

  /** @override */
  _onClose(options) {
    this.#filter = "";
    this.#unfolded.clear();
    return super._onClose(options);
  }

  /* -------------------------------------------- */
  /*  Context                                     */
  /* -------------------------------------------- */

  /** @override */
  async _prepareContext(options) {
    const context = await super._prepareContext(options);
    const party = this.document;
    const members = partyMembers(party);
    const hangar = partyHangar(party);
    const canEdit = this.isEditable;

    context.actor = party;
    context.canEdit = canEdit;
    context.members = members.map(actor => this.#memberRow(actor, canEdit));
    context.emptySlots = Array.from({ length: canEdit ? Math.max(1, MIN_SLOTS - members.length) : 0 }, (_, i) => i);
    context.hangar = hangar.map(actor => this.#mountRow(actor, canEdit));

    // Stash: the members' loads beside the shared items.
    context.loads = members.map(actor => this.#loadCard(actor));
    const wealth = members.filter(actor => actor.system.wealthLevel !== undefined);
    context.averageWealth = (wealth.length && wealth.every(actor => canSee(party, "inventory", actor)))
      ? (wealth.reduce((sum, actor) => sum + (Number(actor.system.wealthLevel) || 0), 0) / wealth.length)
        .toLocaleString(game.i18n.lang, { maximumFractionDigits: 1 })
      : "";
    context.summary = [
      `${members.length} member${members.length === 1 ? "" : "s"}`,
      hangar.length === 1 ? "1 mount or vehicle" : `${hangar.length} mounts and vehicles`
    ].join(" · ");

    const canTake = !game.user.isGM && stashAllowed(party, "take") && (ownedMembers(party).length > 0);
    const canGive = stashAllowed(party, "give") && (members.length > 0);
    context.canAdd = stashAllowed(party, "add");
    context.filter = this.#filter;
    const items = party.items.contents.sort((a, b) => (a.sort - b.sort) || a.name.localeCompare(b.name));
    context.stash = Object.entries(SECTIONS).map(([type, label]) => ({
      label,
      items: items.filter(item => item.type === type).map(item => ({
        id: item.id, name: item.name, img: item.img,
        wealthLevel: item.system.wealthLevel, quantity: item.system.quantity,
        bulky: item.system.bulky, heavy: item.system.heavy,
        canTake, canGive, draggable: canTake || canGive
      }))
    }));
    return context;
  }

  /** What every row says of an actor: who it is, and what the user may do with it. */
  #baseRow(actor, canEdit) {
    const shown = shownAs(this.document, actor);
    return {
      uuid: actor.uuid,
      ...shown,
      isOwner: actor.isOwner,
      canOpen: shown.known && actor.testUserPermission(game.user, "LIMITED"),
      canRemove: canEdit
    };
  }

  #memberRow(actor, canEdit) {
    const base = this.#baseRow(actor, canEdit);
    const sys = actor.system;
    const level = (actor.type === "minion") ? `Power level ${sys.powerLevel}` : `Level ${sys.level}`;
    return {
      ...base,
      subtitle: base.known ? [`${level} ${ACTOR_TYPE_LABELS[actor.type] ?? ""}`.trim(), sys.archetype].filter(Boolean).join(" · ") : "",
      ...actorStats(actor, field => canSee(this.document, field, actor))
    };
  }

  #mountRow(actor, canEdit) {
    const sys = actor.system;
    const sees = canSee(this.document, "hangar", actor);
    const damage = CONFIG.OPENLEGEND.mountDamageState(actor);
    const speedMode = CONFIG.OPENLEGEND.mountSpeedModes[sys.speedMode] ?? "";
    const pilots = (sys.pilots ?? []).map(uuid => uuid ? foundry.utils.fromUuidSync(uuid, { strict: false }) : null)
      .filter(pilot => pilot && shownAs(this.document, pilot).known).map(pilot => pilot.name);
    return {
      ...this.#baseRow(actor, canEdit),
      isMount: true,
      subtitle: sees ? `Wealth level ${sys.wealthLevel} · Speed ${sys.speed?.value ?? 0}' ${speedMode.toLowerCase()}`.trim() : "",
      damage: sees ? damage : null,
      pilots: sees ? pilots.join(", ") : "",
      ...actorStats(actor, () => sees)
    };
  }

  /** A member's card in the Stash tab: load, wealth level and the items carried. */
  #loadCard(actor) {
    const carry = canSee(this.document, "inventory", actor) ? actor.system.carry : null;
    const card = { ...this.#baseRow(actor, false), visible: !!carry, open: this.#unfolded.has(actor.uuid) };
    if ( !carry ) return card;
    return {
      ...card,
      wealthLevel: actor.system.wealthLevel ?? "—",
      stats: [
        { label: "Items", value: carry.count, max: carry.max, over: carry.overCount },
        { label: "Heavy", value: carry.heavy, max: carry.heavyMax, over: carry.overHeavy, warn: carry.heavyEncumbered },
        { label: "Bulky", value: carry.bulky, max: carry.bulkyMax, over: carry.overBulky, warn: carry.bulkyEncumbered }
      ],
      items: actor.items.filter(item => STASH_TYPES.includes(item.type))
        .sort((a, b) => a.name.localeCompare(b.name))
        .map(item => ({
          uuid: item.uuid, name: item.name, img: item.img,
          quantity: item.system.quantity > 1 ? item.system.quantity : "",
          bulky: item.system.bulky, heavy: item.system.heavy
        }))
    };
  }

  /* -------------------------------------------- */
  /*  Rendering                                   */
  /* -------------------------------------------- */

  /** @override */
  async _onRender(context, options) {
    await super._onRender(context, options);
    // The box is no field of the party: it works for players too, whose sheet has
    // its fields disabled, and what is typed in it is never submitted.
    const search = this.element.querySelector(".ol-party-search input");
    if ( search ) {
      search.disabled = false;
      search.addEventListener("change", event => event.stopPropagation());
      search.addEventListener("keydown", event => { if ( event.key === "Enter" ) event.preventDefault(); });
      search.addEventListener("input", () => { this.#filter = search.value; this.#narrowStash(); });
      this.#narrowStash();
    }
    for ( const card of this.element.querySelectorAll("details.ol-party-load") ) {
      card.addEventListener("toggle", () => {
        if ( card.open ) this.#unfolded.add(card.dataset.memberUuid);
        else this.#unfolded.delete(card.dataset.memberUuid);
      });
    }
  }

  /** Show the stash items whose name holds what is typed in the search box. */
  #narrowStash() {
    const text = this.#filter.trim().toLowerCase();
    for ( const section of this.element.querySelectorAll(".ol-party-stash .inv-section") ) {
      const rows = [...section.querySelectorAll("[data-item-id]")];
      for ( const row of rows ) row.hidden = !!text && !row.dataset.name.toLowerCase().includes(text);
      section.hidden = !!text && rows.every(row => row.hidden);
    }
  }

  /* -------------------------------------------- */
  /*  Drag and drop                               */
  /* -------------------------------------------- */

  /** Players who may put items into the stash can drop on the sheet too. @override */
  _canDragDrop() {
    return this.isEditable || stashAllowed(this.document, "add");
  }

  /** @override */
  async _onDragStart(event) {
    const { memberUuid, itemUuid, itemId } = event.currentTarget.dataset;
    let data = null;
    if ( itemUuid ) data = { type: "Item", uuid: itemUuid };
    else if ( itemId ) data = this.document.items.get(itemId)?.toDragData();
    // `party` marks the drag for the canvas, which places a linked token (dropMember).
    else if ( memberUuid ) data = { type: "Actor", uuid: memberUuid, party: this.document.uuid };
    if ( !data ) return;
    event.stopPropagation();       // an item inside a member's card is not the member
    event.dataTransfer.setData("text/plain", JSON.stringify(data));
  }

  /** @override */
  async _onDropActor(event, actor) {
    if ( !this.isEditable ) return null;
    const before = event.target.closest?.("[data-slot-uuid]")?.dataset.slotUuid;
    const added = await addToParty(this.document, actor, before);
    // A mount dropped on the Overview lands on another tab, and the other way round.
    if ( added ) this.changeTab(added.type === "mount" ? "hangar" : "overview", "primary");
    return added;
  }

  /** @override */
  async _onDropItem(event, item) {
    const party = this.document;
    if ( !STASH_TYPES.includes(item?.type) ) {
      ui.notifications.warn("The stash holds weapons, armor and gear only.");
      return null;
    }
    const uuid = event.target.closest?.(".ol-party-load")?.dataset.memberUuid;
    const member = uuid ? partyMembers(party).find(actor => actor.uuid === uuid) : null;
    const source = item.parent;

    if ( source === party ) {
      if ( !member ) return party.isOwner ? super._onDropItem(event, item) : null;
      if ( member.isOwner && !game.user.isGM ) await takeFromStash(party, item, member);
      else await giveFromStash(party, item, member);
    }
    else if ( source?.documentName === "Actor" ) {
      if ( source === member ) return null;
      if ( !source.isOwner ) {
        ui.notifications.warn(`You do not own ${shownAs(party, source).name}.`);
        return null;
      }
      await handOver(party, item, member ?? party);
    }
    else await copyToStash(party, item);
    return item;
  }

  /* -------------------------------------------- */
  /*  Actions                                     */
  /* -------------------------------------------- */

  /** @this {OpenLegendPartySheet} */
  static async #onConfigure() {
    await openPartyConfig(this.document);
  }

  /** @this {OpenLegendPartySheet} */
  static async #onMemberOpen(event, target) {
    const actor = await fromUuid(target.closest("[data-member-uuid]")?.dataset.memberUuid);
    actor?.sheet.render({ force: true });
  }

  /** @this {OpenLegendPartySheet} */
  static async #onMemberRemove(event, target) {
    await removeFromParty(this.document, target.closest("[data-member-uuid]")?.dataset.memberUuid);
  }

  #itemOf(target) {
    return this.document.items.get(target.closest("[data-item-id]")?.dataset.itemId);
  }

  /** @this {OpenLegendPartySheet} */
  static async #onStashTake(event, target) {
    const item = this.#itemOf(target);
    if ( item ) await takeFromStash(this.document, item);
  }

  /** @this {OpenLegendPartySheet} */
  static async #onStashGive(event, target) {
    const item = this.#itemOf(target);
    if ( item ) await giveFromStash(this.document, item);
  }

  /** @this {OpenLegendPartySheet} */
  static #onStashOpen(event, target) {
    this.#itemOf(target)?.sheet.render({ force: true });
  }

  /** @this {OpenLegendPartySheet} */
  static async #onStashDelete(event, target) {
    if ( this.isEditable ) await this.#itemOf(target)?.deleteDialog();
  }
}
