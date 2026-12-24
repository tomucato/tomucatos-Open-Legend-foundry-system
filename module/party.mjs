/**
 * The party: an actor of type `party` that groups the characters and NPCs who
 * travel together, a stash of items they share, and their mounts and vehicles.
 *
 *  - `system.members` and `system.hangar` hold the uuids of world actors. The
 *    party copies nothing from them: its sheet (sheets/party-sheet.mjs) shows
 *    the actors as they are now.
 *  - The stash is the party's own embedded items (weapons, armor, gear).
 *  - `system.visibility` says what a player sees of the members they do not own
 *    (canSee), `system.stash` which players may take, give and put in
 *    (stashAllowed). The GM sets both under Configure OPL
 *    (dialogs/party-config.mjs), and is never limited by them.
 *
 * A player can write only to the actors they own, and rarely may create tokens.
 * Moving an item between the stash and a character, and placing a member's token,
 * are therefore REQUESTS (submit): run on the spot when the user may write
 * everything they touch, otherwise by the active GM's client, which checks them
 * against the party's settings first.
 */
import { OpenLegendDialog } from "./helpers/dialog.mjs";

export const PARTY_TYPE = "party";

/** The other actor that only groups actors: the encounter (module/encounter.mjs). */
export const ENCOUNTER_TYPE = "encounter";

/** Whether an actor is a group (a party, an encounter) and no creature of its own. */
export const isGroupActor = actor => [PARTY_TYPE, ENCOUNTER_TYPE].includes(actor?.type);

/** The item types a stash holds: what a character carries. */
export const STASH_TYPES = ["weapon", "armor", "gear"];

/** The actor types that fill a member slot. Mounts go to the hangar. */
export const MEMBER_TYPES = ["character", "npc", "boss", "companion", "minion"];

/** What the sheet can keep from the players who do not own a member. */
export const VISIBILITY_FIELDS = [
  { id: "identity", label: "Name and image", hint: "When off, the member is shown as “Unknown”." },
  { id: "hp", label: "Hit points" },
  { id: "defenses", label: "Defenses" },
  { id: "attributes", label: "Attributes" },
  { id: "effects", label: "Banes and boons" },
  { id: "inventory", label: "Carried items and wealth level", hint: "The Stash tab's member cards. When off, the average wealth level is not shown either." },
  { id: "hangar", label: "Mounts and vehicles", hint: "The stats in the Hangar / Stable. When off, only the name and image are shown." }
];

/** What a player can be allowed to do with the stash. */
export const STASH_ACTIONS = [
  { id: "take", label: "Take", hint: "Take an item for a character they own" },
  { id: "give", label: "Give", hint: "Give an item to another party member" },
  { id: "add", label: "Put in", hint: "Put an item of a character they own into the stash" }
];

/** The image of a new party and of its token, shipped with the system. */
const DEFAULT_IMAGE = "systems/tomucatos-open-legend-rpg-system/icons/party.svg";
const PARTY_QUERY = "openlegend.partyRequest";

const escape = text => foundry.utils.escapeHTML?.(String(text ?? "")) ?? String(text ?? "");
const quantityOf = item => Math.max(1, Math.floor(Number(item?.system?.quantity) || 1));

/* -------------------------------------------- */
/*  Reading a party                             */
/* -------------------------------------------- */

/**
 * Whether an actor is a party or an encounter, telling the user that it can carry
 * no bane, boon or effect: the guard of everything that puts one on an actor.
 * @param {Actor} actor
 * @returns {boolean}
 */
export function isPartyActor(actor) {
  if ( !isGroupActor(actor) ) return false;
  const [group, members] = (actor.type === PARTY_TYPE) ? ["A party", "members"] : ["An encounter", "enemies"];
  ui.notifications?.warn(`${group} has no banes, boons or effects of its own: put them on its ${members}.`);
  return true;
}

/** The actors a list of uuids points to, leaving out those that are gone. */
export function resolveActors(uuids) {
  const actors = [];
  for ( const uuid of uuids ?? [] ) {
    const actor = uuid ? foundry.utils.fromUuidSync(uuid, { strict: false }) : null;
    if ( actor?.documentName === "Actor" ) actors.push(actor);
  }
  return actors;
}

/** The party's members, in the order of its slots. */
export const partyMembers = party => resolveActors(party?.system?.members);

/** The party's mounts and vehicles. */
export const partyHangar = party => resolveActors(party?.system?.hangar);

/** The members a user owns (every member, for a GM). */
export const ownedMembers = (party, user = game.user) =>
  partyMembers(party).filter(actor => actor.testUserPermission(user, "OWNER"));

/**
 * Whether a user sees a part of a member (or of a mount) on the party sheet: the
 * GM and the actor's owners always, anyone else unless the GM turned it off.
 * @param {Actor} party
 * @param {string} field  A VISIBILITY_FIELDS id.
 * @param {Actor} actor
 * @param {User} [user]
 * @returns {boolean}
 */
export function canSee(party, field, actor, user = game.user) {
  if ( user?.isGM || actor.testUserPermission(user, "OWNER") ) return true;
  return party.system?.visibility?.[field] !== false;
}

/** What a player may do with the stash when the GM has not decided: anything, if one of the members is theirs. */
export function stashDefault(party, user) {
  return party.testUserPermission(user, "OWNER") || (ownedMembers(party, user).length > 0);
}

/**
 * Whether a user may take from, give from or put into the stash.
 * @param {Actor} party
 * @param {"take"|"give"|"add"} action
 * @param {User} [user]
 * @returns {boolean}
 */
export function stashAllowed(party, action, user = game.user) {
  if ( !user ) return false;
  if ( user.isGM ) return true;
  const { allow, deny } = party.system?.stash ?? {};
  if ( deny?.[action]?.includes(user.id) ) return false;
  if ( allow?.[action]?.includes(user.id) ) return true;
  return stashDefault(party, user);
}

/** A still picture of an actor's token: its token image, or its portrait when that is a video or a wildcard. */
export function tokenImage(actor) {
  const token = actor.prototypeToken;
  const src = token?.texture?.src;
  if ( src && !token.randomImg && (src !== CONST.DEFAULT_TOKEN) && !/\.(webm|mp4|m4v|ogv|ogg)$/i.test(src) ) return src;
  return actor.img || CONST.DEFAULT_TOKEN;
}

/** The name and picture a user is shown for a member: "Unknown" when the GM hides who it is. */
export function shownAs(party, actor, user = game.user) {
  if ( (actor === party) || canSee(party, "identity", actor, user) ) return { name: actor.name, img: tokenImage(actor), known: true };
  return { name: "Unknown", img: CONST.DEFAULT_TOKEN, known: false };
}

/**
 * What a new party starts with: visible to every player, and a friendly token
 * linked to it. Anything the creation data says stands.
 * @param {Actor} actor
 * @param {object} data  The creation data.
 * @returns {object}     Changes for updateSource.
 */
export function partyDefaults(actor, data = {}) {
  const changes = {};
  const token = data?.prototypeToken ?? {};
  if ( data?.ownership?.default === undefined ) changes["ownership.default"] = CONST.DOCUMENT_OWNERSHIP_LEVELS.OBSERVER;
  if ( token.actorLink === undefined ) changes["prototypeToken.actorLink"] = true;
  if ( token.disposition === undefined ) changes["prototypeToken.disposition"] = CONST.TOKEN_DISPOSITIONS.FRIENDLY;
  if ( token.displayName === undefined ) changes["prototypeToken.displayName"] = CONST.TOKEN_DISPLAY_MODES.HOVER;
  if ( !data?.img || (data.img === CONST.DEFAULT_TOKEN) ) {
    changes.img = DEFAULT_IMAGE;
    if ( !token.texture?.src || (token.texture.src === CONST.DEFAULT_TOKEN) ) changes["prototypeToken.texture.src"] = DEFAULT_IMAGE;
  }
  return changes;
}

/* -------------------------------------------- */
/*  Members                                     */
/* -------------------------------------------- */

/**
 * Put an actor in a slot of the party: a mount or vehicle in the hangar, anyone
 * else among the members. One that is already there moves to the new place. An
 * actor of a compendium is imported into the world first.
 * @param {Actor} party
 * @param {Actor} actor
 * @param {string} [beforeUuid]  The uuid of the actor whose slot it takes; last when left out.
 * @returns {Promise<Actor|null>}
 */
export async function addToParty(party, actor, beforeUuid = "") {
  if ( !party?.isOwner || !actor ) return null;
  const list = (actor.type === "mount") ? "hangar" : "members";
  if ( (list === "members") && !MEMBER_TYPES.includes(actor.type) ) {
    ui.notifications?.warn(actor.type === PARTY_TYPE ? "A party cannot join another party." : `${actor.name} cannot join a party.`);
    return null;
  }
  if ( actor.inCompendium ) {
    if ( !Actor.implementation.canUserCreate(game.user) ) {
      ui.notifications?.warn("You do not have permission to import that actor into the world.");
      return null;
    }
    actor = await game.actors.importFromCompendium(game.packs.get(actor.pack), actor.id);
    if ( !actor ) return null;
  }
  // The token of an unlinked actor stands for its world actor.
  if ( actor.isToken ) actor = game.actors.get(actor.id) ?? actor;

  const uuids = resolveActors(party.system[list]).map(a => a.uuid);
  const from = uuids.indexOf(actor.uuid);
  let to = beforeUuid ? uuids.indexOf(beforeUuid) : -1;
  if ( from >= 0 ) {
    if ( (to < 0) || (to === from) ) return actor;
    uuids.splice(from, 1);      // `to` now is the slot it was dropped on, in either direction
  }
  if ( to < 0 ) to = uuids.length;
  uuids.splice(to, 0, actor.uuid);
  await party.update({ [`system.${list}`]: uuids });
  return actor;
}

/** Take an actor out of the party. The actor itself is untouched. */
export async function removeFromParty(party, uuid) {
  if ( !party?.isOwner ) return;
  const without = list => resolveActors(party.system[list]).map(a => a.uuid).filter(u => u !== uuid);
  await party.update({ "system.members": without("members"), "system.hangar": without("hangar") });
}

/* -------------------------------------------- */
/*  Requests                                    */
/* -------------------------------------------- */

/** Requests run one at a time, so that two players cannot take the same item. */
let queue = Promise.resolve();
function enqueue(request) {
  const run = queue.then(() => execute(request));
  queue = run.catch(() => {});
  return run;
}

/**
 * Carry out a request on this client.
 * @returns {Promise<{error?: string}>}  `error` tells the user why it was refused.
 */
async function execute(request) {
  const user = game.users.get(request.userId);
  if ( !user ) return { error: "Unknown user." };
  if ( request.op === "move" ) return executeMove(request, user);
  if ( request.op === "tokens" ) return executeTokens(request, user);
  return { error: "Unknown request." };
}

/**
 * Run a request here when this user may write everything it touches, on the
 * active GM's client otherwise. A refusal is shown to the user.
 * @param {object} request
 * @param {boolean} direct  Whether this user can run it.
 * @returns {Promise<boolean>}  Whether it was done.
 */
async function submit(request, direct) {
  request = { ...request, userId: game.user.id };
  let result;
  try {
    if ( direct ) result = await enqueue(request);
    else {
      const gm = game.users.activeGM;
      if ( !gm ) {
        ui.notifications?.warn("A GM must be logged in to do that.");
        return false;
      }
      result = await gm.query(PARTY_QUERY, request, { timeout: 20000 });
    }
  } catch ( err ) {
    console.error("OpenLegend | Party request failed:", err);
    result = { error: "That could not be done. See the console for details." };
  }
  if ( result?.error ) ui.notifications?.warn(result.error);
  return !result?.error;
}

/* -------------------------------------------- */
/*  The stash                                   */
/* -------------------------------------------- */

/** Whether two items are the same thing, so that one can join the other's stack. */
function stacksWith(a, b) {
  if ( (a.type !== b.type) || (a.name !== b.name) || (a.img !== b.img) || a.effects.size || b.effects.size ) return false;
  const plain = item => {
    const system = item.toObject().system;
    for ( const key of ["quantity", "equipped", "equipHands"] ) delete system[key];
    return system;
  };
  const [x, y] = [plain(a), plain(b)];
  return foundry.utils.isEmpty(foundry.utils.diffObject(x, y)) && foundry.utils.isEmpty(foundry.utils.diffObject(y, x));
}

/** Put copies of an item on an actor: on top of the same item there, or as a new one. */
async function stackOn(actor, item, count) {
  const stack = actor.items.find(i => stacksWith(i, item));
  if ( stack ) return stack.update({ "system.quantity": quantityOf(stack) + count });
  const data = item.toObject();
  for ( const key of ["_id", "folder", "sort", "ownership"] ) delete data[key];
  data.system.quantity = count;
  if ( "equipped" in data.system ) data.system.equipped = false;
  return actor.createEmbeddedDocuments("Item", [data]);
}

/** Why a user may not move an item from one actor to another, or "" when they may. */
function moveRefusal(user, party, source, target) {
  if ( user.isGM ) return "";
  const isMember = actor => (party.system.members ?? []).includes(actor.uuid);
  const owns = actor => actor.testUserPermission(user, "OWNER");
  if ( source === party ) {
    if ( !isMember(target) ) return `${target.name} is not a member of ${party.name}.`;
    if ( owns(target) ) return stashAllowed(party, "take", user) ? "" : "The GM does not let you take items from the stash.";
    return stashAllowed(party, "give", user) ? "" : "The GM does not let you give items from the stash.";
  }
  if ( !owns(source) ) return `You do not own ${source.name}.`;
  if ( target === party ) return stashAllowed(party, "add", user) ? "" : "The GM does not let you put items into the stash.";
  return isMember(target) ? "" : `${target.name} is not a member of ${party.name}.`;
}

async function executeMove({ partyUuid, itemUuid, targetUuid, quantity }, user) {
  const [party, item, target] = await Promise.all([partyUuid, itemUuid, targetUuid].map(uuid => fromUuid(uuid)));
  const source = item?.parent;
  if ( !item || (source?.documentName !== "Actor") ) return { error: "That item is no longer there." };
  if ( (party?.type !== PARTY_TYPE) || (target?.documentName !== "Actor") ) return { error: "That character is no longer there." };
  if ( source === target ) return {};
  if ( !STASH_TYPES.includes(item.type) ) return { error: "Only weapons, armor and gear can be moved." };
  const refusal = moveRefusal(user, party, source, target);
  if ( refusal ) return { error: refusal };

  const have = quantityOf(item);
  const count = Math.max(1, Math.min(have, Math.floor(Number(quantity) || 1)));
  await stackOn(target, item, count);
  if ( count >= have ) await item.delete();
  else await item.update({ "system.quantity": have - count });
  return {};
}

/** Move an item of the stash, or of a member, to the stash or a member. */
async function moveItem(party, item, target, quantity) {
  const done = await submit(
    { op: "move", partyUuid: party.uuid, itemUuid: item.uuid, targetUuid: target.uuid, quantity },
    item.parent.isOwner && target.isOwner
  );
  if ( done ) ui.notifications?.info(`${item.name}${quantity > 1 ? ` ×${quantity}` : ""} → ${shownAs(party, target).name}`);
  return done;
}

/**
 * Ask who gets an item and how many of it, as far as there is a choice.
 * @returns {Promise<{target: Actor, quantity: number}|null>}  Null when cancelled.
 */
async function promptMove({ party, item, targets, title, label, preferred = null }) {
  const have = quantityOf(item);
  if ( (targets.length === 1) && (have === 1) ) return { target: targets[0], quantity: 1 };
  const chosen = targets.includes(preferred) ? preferred : targets[0];
  const who = targets.length > 1 ? `
    <div class="form-group">
      <label for="ol-party-target">${escape(label)}</label>
      <div class="form-fields"><select id="ol-party-target" name="target">${targets.map((actor, i) => {
        const shown = shownAs(party, actor);
        // Several can be "Unknown": their slot tells them apart.
        const name = shown.known ? shown.name : `${shown.name} (slot ${partyMembers(party).indexOf(actor) + 1})`;
        return `<option value="${i}" data-img="${escape(shown.img)}"${actor === chosen ? " selected" : ""}>${escape(name)}</option>`;
      }).join("")}</select></div>
    </div>` : "";
  const amount = have > 1 ? `
    <div class="form-group">
      <label for="ol-party-quantity">Quantity <span class="units">(of ${have})</span></label>
      <div class="form-fields"><input type="number" id="ol-party-quantity" name="quantity" min="1" max="${have}" step="1" value="1"></div>
    </div>` : "";
  const answer = await OpenLegendDialog.wait({
    window: { title, icon: "fa-solid fa-box-open" },
    classes: ["openlegend", "ol-party-move"],
    content: `
      <p class="ol-party-move-item"><img src="${escape(item.img)}" alt=""> <strong>${escape(item.name)}</strong></p>
      ${who}${amount}`,
    rejectClose: false,
    buttons: [
      { action: "ok", label: title.split(" ")[0], icon: "fas fa-check", default: true, callback: (event, button) => ({
        target: targets[Number(button.form.elements.target?.value ?? 0)] ?? targets[0],
        quantity: Math.max(1, Math.min(have, Math.floor(Number(button.form.elements.quantity?.value) || 1)))
      }) },
      { action: "cancel", label: "Cancel", icon: "fas fa-xmark", callback: () => null }
    ]
  });
  return answer?.target ? answer : null;
}

/**
 * Take an item of the stash for a character of the user's.
 * @param {Actor} party
 * @param {Item} item
 * @param {Actor} [target]  The character; asked for when the user owns several members.
 */
export async function takeFromStash(party, item, target = null) {
  if ( !stashAllowed(party, "take") ) return void ui.notifications?.warn("The GM does not let you take items from the stash.");
  const targets = target ? [target] : ownedMembers(party);
  if ( !targets.length ) return void ui.notifications?.warn("None of the party's members is yours.");
  const answer = await promptMove({ party, item, targets, title: "Take Item", label: "For", preferred: game.user.character });
  return answer ? moveItem(party, item, answer.target, answer.quantity) : false;
}

/** Give an item of the stash to a party member. */
export async function giveFromStash(party, item, target = null) {
  if ( !stashAllowed(party, "give") ) return void ui.notifications?.warn("The GM does not let you give items from the stash.");
  const targets = target ? [target] : partyMembers(party);
  if ( !targets.length ) return void ui.notifications?.warn("The party has no members yet.");
  const answer = await promptMove({ party, item, targets, title: "Give Item", label: "Give to" });
  return answer ? moveItem(party, item, answer.target, answer.quantity) : false;
}

/** Hand an item of the user's character to the stash, or straight to another member. */
export async function handOver(party, item, target = party) {
  const answer = await promptMove({ party, item, targets: [target], title: target === party ? "Stash Item" : "Give Item", label: "Give to" });
  return answer ? moveItem(party, item, answer.target, answer.quantity) : false;
}

/** Copy an item of the Items directory or a compendium into the stash. */
export async function copyToStash(party, item) {
  if ( !party.isOwner ) return void ui.notifications?.warn("Only items your characters carry can be put into the stash.");
  return stackOn(party, item, quantityOf(item));
}

/* -------------------------------------------- */
/*  Tokens                                      */
/* -------------------------------------------- */

async function executeTokens({ partyUuid, sceneId, tokens, hidden }, user) {
  const party = await fromUuid(partyUuid);
  const scene = game.scenes.get(sceneId);
  if ( (party?.type !== PARTY_TYPE) || !scene ) return { error: "That party or scene is no longer there." };
  const known = new Set([...(party.system.members ?? []), ...(party.system.hangar ?? [])]);
  const data = [];
  let sort = Math.max(0, ...scene.tokens.map(t => t.sort ?? 0));
  for ( const { uuid, position } of tokens ) {
    const actor = known.has(uuid) ? await fromUuid(uuid) : null;
    if ( !actor || scene.tokens.some(t => t.actorId === actor.id) ) continue;
    if ( !actor.testUserPermission(user, "OWNER") && !party.testUserPermission(user, "OWNER") ) {
      return { error: `You do not own ${actor.name}.` };
    }
    // Linked, whatever the actor's own setting: the party sheet shows the actor,
    // so what happens to the token has to happen to it.
    const token = await actor.getTokenDocument({ actorLink: true, hidden: !!hidden && user.isGM, sort: ++sort }, { parent: scene });
    token.updateSource(position);
    data.push(token.toObject());
  }
  if ( data.length ) await scene.createEmbeddedDocuments("Token", data);
  return {};
}

function submitTokens(party, tokens, hidden = false) {
  const direct = game.user.isGM || (game.user.can("TOKEN_CREATE")
    && tokens.every(({ uuid }) => foundry.utils.fromUuidSync(uuid, { strict: false })?.isOwner));
  return submit({ op: "tokens", partyUuid: party.uuid, sceneId: canvas.scene.id, tokens, hidden }, direct);
}

/** Whether an actor has a token on the scene shown. */
const onScene = actor => canvas.scene.tokens.some(t => t.actorId === actor.id);

/**
 * A member (or a mount) dragged from the party sheet onto the map: place its
 * token there. Its owner may, even without Foundry's permission to create tokens.
 * @param {object} data  The drop data: `uuid` (the actor), `party` (its uuid), `x`, `y`.
 * @param {DragEvent} [event]
 */
export async function dropMember(data, event) {
  const [party, actor] = await Promise.all([fromUuid(data.party), fromUuid(data.uuid)]);
  if ( !party || !actor || !canvas.dimensions.rect.contains(data.x, data.y) ) return;
  if ( !actor.isOwner ) return void ui.notifications?.warn(`You do not own ${actor.name}.`);
  if ( onScene(actor) ) return void ui.notifications?.warn(`${actor.name} is already on this scene.`);
  const token = await actor.getTokenDocument({}, { parent: canvas.scene });
  const position = CONFIG.Token.objectClass._getDropActorPosition(token,
    { x: data.x, y: data.y, elevation: data.elevation }, { snap: !event?.shiftKey });
  if ( await submitTokens(party, [{ uuid: actor.uuid, position }], !!event?.altKey) ) canvas.tokens.activate();
}

/**
 * Unload the party: place the token of every member who has none on the scene
 * around the party's token, in the nearest free spaces it can reach without
 * passing a wall.
 * @param {Token} partyToken
 */
export async function unloadParty(partyToken) {
  const party = partyToken?.actor;
  if ( party?.type !== PARTY_TYPE ) return;
  const members = partyMembers(party);
  if ( !members.length ) return void ui.notifications?.warn(`${party.name} has no members yet.`);
  const waiting = members.filter(actor => !onScene(actor));
  if ( !waiting.length ) return void ui.notifications?.info(`Every member of ${party.name} is already on this scene.`);

  const home = partyToken.document._source;
  const size = canvas.grid.size;
  const center = { x: home.x + ((home.width || 1) * size) / 2, y: home.y + ((home.height || 1) * size) / 2 };
  const findPlace = freeSpaceFinder({
    center, elevation: home.elevation,
    blocked: to => partyToken.checkCollision(to, { type: "move", mode: "any", origin: center })
  });
  const tokens = [];
  for ( const actor of waiting ) {
    const token = await actor.getTokenDocument({}, { parent: canvas.scene });
    tokens.push({ uuid: actor.uuid, position: findPlace(token) });
  }
  return submitTokens(party, tokens);
}

/**
 * Finds places for tokens around a point of the scene shown: each call returns the
 * nearest free space the token fits in and that can be reached from the point, and
 * counts it as taken from then on. Used by a party unloading and by an encounter.
 * @param {object} options
 * @param {{x: number, y: number}} options.center  The point, in canvas pixels.
 * @param {number} [options.elevation]             The elevation; the level's own when left out.
 * @param {(to: {x: number, y: number}) => boolean} options.blocked  Whether a wall stands between.
 * @returns {(token: TokenDocument) => object}     The position to give a token.
 */
export function freeSpaceFinder({ center, elevation, blocked }) {
  const size = canvas.grid.size;
  const box = ({ x, y, width, height }) => ({ x, y, w: (width || 1) * size, h: (height || 1) * size });
  const taken = canvas.scene.tokens.map(t => box(t._source));
  // A pixel of slack, so that neighbours do not count as overlapping.
  const free = b => !taken.some(o => (b.x + 1 < o.x + o.w) && (o.x + 1 < b.x + b.w) && (b.y + 1 < o.y + o.h) && (o.y + 1 < b.y + b.h));
  const area = canvas.dimensions.sceneRect;
  const inside = b => (b.x >= area.x - 1) && (b.y >= area.y - 1) && (b.x + b.w <= area.right + 1) && (b.y + b.h <= area.bottom + 1);

  // Offsets from the point in half spaces, nearest first: tokens of an
  // even size sit between the spaces of the others.
  const REACH = 24;
  const offsets = [];
  for ( let dx = -REACH; dx <= REACH; dx++ ) for ( let dy = -REACH; dy <= REACH; dy++ ) offsets.push([dx / 2, dy / 2]);
  offsets.sort((a, b) => Math.hypot(...a) - Math.hypot(...b));

  return token => {
    const place = point => CONFIG.Token.objectClass._getDropActorPosition(token, { ...point, elevation }, { snap: true });
    let position = null;
    for ( const [dx, dy] of offsets ) {
      const at = place({ x: center.x + dx * size, y: center.y + dy * size });
      const b = box(at);
      if ( !inside(b) || !free(b) ) continue;
      if ( blocked({ x: b.x + b.w / 2, y: b.y + b.h / 2 }) ) continue;
      position = at;
      break;
    }
    position ??= place(center);      // walled in: on the point itself
    taken.push(box(position));
    return position;
  };
}

/* -------------------------------------------- */
/*  Hooks                                       */
/* -------------------------------------------- */

/**
 * Wire the party: the GM-side handler of the players' requests, and the open
 * party sheets following the actors they show.
 */
export function registerParty() {
  CONFIG.queries ??= {};
  CONFIG.queries[PARTY_QUERY] = (request, { user }) => {
    if ( !game.user.isGM ) return { error: "Only a GM can do that." };
    return enqueue({ ...request, userId: user.id });      // who really asks, not who the request says
  };

  const pending = new Set();
  const redraw = foundry.utils.debounce(() => {
    for ( const app of foundry.applications.instances.values() ) {
      if ( app.rendered && (app.document?.type === PARTY_TYPE) && app.document.system
        && [...app.document.system.members, ...app.document.system.hangar].some(uuid => pending.has(uuid)) ) app.render();
    }
    pending.clear();
  }, 50);
  const follow = document => {
    let actor = document;
    while ( actor && (actor.documentName !== "Actor") ) actor = actor.parent;
    if ( !actor || (actor.type === PARTY_TYPE) ) return;
    pending.add(actor.uuid);
    redraw();
  };
  for ( const hook of ["updateActor", "deleteActor", "createItem", "updateItem", "deleteItem",
    "createActiveEffect", "updateActiveEffect", "deleteActiveEffect"] ) Hooks.on(hook, follow);
}
