/**
 * Summoned monsters (Summon Creature boon).
 *
 * Every user has ONE "summoned monsters" Actors folder, remembered on the User
 * document (`flags.<system>.summonFolder`). The minion actors filed in it are the
 * creatures that user can assign to the slots of a Summon Creature action; when
 * the action is used, its chat card carries one draggable chip per assigned
 * minion, to drop on the scene as a token.
 *
 *  - The GM's client creates each user's folder ONCE (a "Summoned Monsters" folder
 *    with one sub-folder per user) and records that on the user, so a folder that
 *    is later deleted or swapped for another is never recreated.
 *  - Any user can point their own setting at another Actors folder from the
 *    system settings menu (a GM can set it for every user).
 *  - Foundry shows a player only the folders holding an actor they can see, so one
 *    player's folder stays hidden from the others as long as its minions aren't
 *    shared with them.
 */

import { searchableSelect } from "./helpers/searchable-select.mjs";

const SYSTEM_ID = "tomucatos-open-legend-rpg-system";

/** World setting: the id of the "Summoned Monsters" parent folder (created once). */
const ROOT_SETTING = "summonRootFolder";

/** User flags: the chosen folder id, and whether the GM already made one for the user. */
const FOLDER_FLAG = "summonFolder";
const CREATED_FLAG = "summonFolderCreated";

/** Register the (hidden) world setting behind the one-time parent folder. */
export function registerSummonSettings() {
  game.settings.register(SYSTEM_ID, ROOT_SETTING, {
    scope: "world",
    config: false,
    type: String,
    default: ""
  });
}

/* -------------------------------------------- */
/*  Folders                                     */
/* -------------------------------------------- */

/**
 * A user's summoned-monsters folder, or null if none is set (or it was deleted).
 * @param {User} [user]
 * @returns {Folder|null}
 */
export function userSummonFolder(user = game.user) {
  const folder = game.folders?.get(user?.getFlag(SYSTEM_ID, FOLDER_FLAG) ?? "");
  return (folder?.type === "Actor") ? folder : null;
}

/**
 * Give every user who never had one a summoned-monsters folder. Runs on the
 * active GM's client only (players can't create folders, and two GMs must not
 * both create them). Each user is handled once: the flag stays set even if the
 * folder is deleted or the user picks another one.
 * @returns {Promise<void>}
 */
export async function ensureSummonFolders() {
  const activeGM = game.users.activeGM ?? game.users.find(u => u.isGM && u.active);
  if ( !game.user.isGM || (activeGM && (activeGM.id !== game.user.id)) ) return;
  const pending = game.users.filter(u => !u.getFlag(SYSTEM_ID, CREATED_FLAG));
  if ( !pending.length ) return;

  // The parent folder is itself created only once, ever.
  let rootId = game.settings.get(SYSTEM_ID, ROOT_SETTING);
  if ( !rootId ) {
    const root = await Folder.implementation.create({ name: "Summoned Monsters", type: "Actor" });
    rootId = root?.id ?? "";
    if ( rootId ) await game.settings.set(SYSTEM_ID, ROOT_SETTING, rootId);
  }
  const parent = game.folders.get(rootId)?.id ?? null;

  for ( const user of pending ) {
    const folder = await Folder.implementation.create({
      name: user.name,
      type: "Actor",
      folder: parent,
      flags: { [SYSTEM_ID]: { summonOwner: user.id } }
    });
    if ( !folder ) continue;
    await user.update({ [`flags.${SYSTEM_ID}`]: { [FOLDER_FLAG]: folder.id, [CREATED_FLAG]: true } });
  }
}

/**
 * The folders whose minions `user` may assign to an action of `actor`: a player
 * only ever sees their own folder; a GM sees the folder of each player who owns
 * the actor (to set a player's action up for them), then their own.
 * @param {Actor|null} actor
 * @param {User} [user]
 * @returns {Folder[]}
 */
export function summonFoldersFor(actor, user = game.user) {
  if ( !user?.isGM ) return [userSummonFolder(user)].filter(Boolean);
  const owners = actor ? game.users.filter(u => !u.isGM && actor.testUserPermission(u, "OWNER")) : [];
  return [...new Set([...owners.map(u => userSummonFolder(u)), userSummonFolder(user)].filter(Boolean))];
}

/** The minion actors filed in a folder or any of its sub-folders. */
function minionsIn(folder) {
  const ids = new Set([folder.id, ...folder.getSubfolders(true).map(f => f.id)]);
  return game.actors.filter(a => (a.type === "minion") && ids.has(a.folder?.id));
}

/**
 * The minions `user` may assign to an action of `actor`, sorted by power level
 * then name.
 * @param {Actor|null} actor
 * @param {User} [user]
 * @returns {Array<{uuid: string, name: string, powerLevel: number, folder: string}>}
 */
export function summonableMinions(actor, user = game.user) {
  const out = [];
  const seen = new Set();
  for ( const folder of summonFoldersFor(actor, user) ) {
    for ( const minion of minionsIn(folder) ) {
      if ( seen.has(minion.uuid) ) continue;
      seen.add(minion.uuid);
      out.push({
        uuid: minion.uuid,
        name: minion.name,
        powerLevel: Math.floor(Number(minion.system?.powerLevel) || 0),
        folder: folder.name
      });
    }
  }
  return out.sort((a, b) => (a.powerLevel - b.powerLevel) || a.name.localeCompare(b.name));
}

/**
 * A minion created without a folder goes to its creator's summoned-monsters
 * folder — the one place the Summon action looks. (A player can't see their own
 * folder while it is empty, so they couldn't file the first minion by hand.)
 * Bound to preCreateActor, which runs on the creating user's client.
 * @param {Actor} actor
 */
export function fileNewMinion(actor) {
  if ( (actor.type !== "minion") || actor.folder || actor.pack ) return;
  const folder = userSummonFolder(game.user);
  if ( folder ) actor.updateSource({ folder: folder.id });
}

/* -------------------------------------------- */
/*  Action slots                                */
/* -------------------------------------------- */

/** Whether an action invokes a Summon boon. */
export function isSummonAction(sys = {}) {
  return (sys.actionCategory === "boon") && /summon/i.test(String(sys.boonName ?? ""));
}

/** How many creatures a Summon action calls: its creature count, or one. */
export function summonSlotCount(sys = {}) {
  return (sys.targets === "summon") ? Math.max(1, Math.floor(Number(sys.summonCount ?? 1) || 1)) : 1;
}

/** The minion uuid assigned to each slot of a Summon action ("" = unassigned). */
export function summonSlots(sys = {}) {
  const stored = Array.isArray(sys.summonActors) ? sys.summonActors : [];
  return Array.from({ length: summonSlotCount(sys) }, (_, i) => String(stored[i] ?? ""));
}

/* -------------------------------------------- */
/*  Chat card                                   */
/* -------------------------------------------- */

/**
 * The chat-card chips of a Summon action: one per slot, each a minion to drag
 * onto the scene (a standard Actor drop, so core places the token). Shown whether
 * the invocation succeeded or not — the GM decides what a failure summons — and
 * to everyone: a player who may not create tokens leaves the drag to the GM.
 * @param {object} sys  The action's system data.
 * @returns {string}    HTML, or "" when the action isn't a Summon.
 */
export function renderSummonHandles(sys = {}) {
  if ( !isSummonAction(sys) ) return "";
  const escape = foundry.utils.escapeHTML ?? (s => s);
  const chips = [];
  for ( const uuid of summonSlots(sys) ) {
    const actor = uuid ? foundry.utils.fromUuidSync(uuid, { strict: false }) : null;
    if ( !actor ) continue;
    const label = `${escape(actor.name)} (PL ${Math.floor(Number(actor.system?.powerLevel) || 0)})`;
    const payload = escape(JSON.stringify({ type: "Actor", uuid }));
    chips.push(`
    <span class="ol-summon-handle" draggable="true" data-summon="${payload}"
          data-tooltip="Drag onto the scene to place ${label}. If you can't place tokens, the GM can drag it.">
      <i class="fas fa-ghost"></i> ${label}
    </span>`);
  }
  if ( !chips.length ) {
    return `<div class="ol-summon-none"><i class="fas fa-ghost"></i> No creatures are assigned to this action's summon slots.</div>`;
  }
  return `<div class="ol-summon-handles"><div class="ol-summon-title">Summoned creatures — drag onto the scene</div>${chips.join("")}</div>`;
}

/**
 * Make a chat card's summon chips draggable. Bound to renderChatMessageHTML.
 * @param {ChatMessage} message
 * @param {HTMLElement} html
 */
export function wireSummonHandles(message, html) {
  for ( const handle of html.querySelectorAll(".ol-summon-handle") ) {
    handle.addEventListener("dragstart", ev => {
      const payload = handle.dataset.summon;
      if ( payload ) ev.dataTransfer.setData("text/plain", payload);
      ev.dataTransfer.effectAllowed = "copy";
    });
  }
}

/* -------------------------------------------- */
/*  Settings menu                               */
/* -------------------------------------------- */

const { ApplicationV2, HandlebarsApplicationMixin } = foundry.applications.api;

/**
 * "Summoned Monsters Folder" settings menu. A player picks their own folder; a GM
 * gets one row per user.
 */
export class OpenLegendSummonFolderConfig extends HandlebarsApplicationMixin(ApplicationV2) {

  /** @override */
  static DEFAULT_OPTIONS = {
    id: "openlegend-summon-folder-config",
    classes: ["openlegend", "ol-defense-report", "ol-dialog", "ol-summon-folder-config"],
    tag: "form",
    window: { title: "Summoned Monsters Folder", icon: "fas fa-ghost", contentClasses: ["standard-form"] },
    position: { width: 480 },
    form: { handler: OpenLegendSummonFolderConfig.#onSubmit, closeOnSubmit: true }
  };

  /** @override */
  static PARTS = {
    body: { template: "systems/tomucatos-open-legend-rpg-system/templates/apps/summon-folder-config.html" }
  };

  /** The full path of a folder ("Summoned Monsters / Ana"). */
  static #path(folder) {
    return [...folder.ancestors].reverse().concat(folder).map(f => f.name).join(" / ");
  }

  /**
   * The Actors folders `user` may pick. A GM picks among all of them. A player
   * picks among the folders made for them and the ones they can see into — never
   * another player's private folder.
   */
  static #choices(user, current) {
    const folders = game.folders.filter(f => f.type === "Actor");
    const allowed = game.user.isGM ? folders : folders.filter(f =>
      (f.id === current?.id)
      || (f.getFlag(SYSTEM_ID, "summonOwner") === user.id)
      || game.actors.some(a => (a.folder?.id === f.id) && a.testUserPermission(user, "LIMITED")));
    return allowed
      .map(f => ({ id: f.id, label: OpenLegendSummonFolderConfig.#path(f), selected: f.id === current?.id }))
      .sort((a, b) => a.label.localeCompare(b.label));
  }

  /** @override */
  async _prepareContext() {
    const users = game.user.isGM ? game.users.contents : [game.user];
    return {
      isGM: game.user.isGM,
      rows: users.map(user => {
        const current = userSummonFolder(user);
        return {
          id: user.id,
          name: user.name,
          minions: current ? minionsIn(current).length : 0,
          hasFolder: !!current,
          choices: OpenLegendSummonFolderConfig.#choices(user, current)
        };
      })
    };
  }

  /** @override — the folder pickers are searchable boxes ("— None —" included). */
  _onRender(context, options) {
    super._onRender?.(context, options);
    for ( const select of this.element.querySelectorAll("select") ) searchableSelect(select, { allowEmpty: true });
  }

  /** Save each row's folder on its user (a player can only write their own). */
  static async #onSubmit(event, form, formData) {
    const picks = foundry.utils.expandObject(formData.object).folder ?? {};
    for ( const [userId, folderId] of Object.entries(picks) ) {
      const user = game.users.get(userId);
      if ( !user || (!game.user.isGM && (user.id !== game.user.id)) ) continue;
      if ( (user.getFlag(SYSTEM_ID, FOLDER_FLAG) ?? "") === folderId ) continue;
      await user.setFlag(SYSTEM_ID, FOLDER_FLAG, folderId);
    }
    // Open Summon action sheets list the minions of the folder: refresh them.
    for ( const app of foundry.applications.instances.values() ) {
      if ( app.document?.type === "action" ) app.render();
    }
  }
}
