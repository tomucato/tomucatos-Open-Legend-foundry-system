/**
 * The encounter: an actor of type `encounter` in which the GM plans a combat. It
 * weighs a list of enemies against a party and says how hard the fight is, by the
 * Encounter Difficulty table of the rules.
 *
 *  - `system.budget` says what the enemies are compared with: "party", the summed
 *    levels of the members of `system.party` (a party actor's uuid), or "fixed",
 *    the number in `system.fixedLevel`.
 *  - `system.enemies` holds a row per kind of enemy: { id, uuid, count, minion }.
 *    The encounter copies nothing from the actors: its sheet
 *    (sheets/encounter-sheet.mjs) shows them as they are now.
 *
 * A boss is worth four times its level, and three minions one creature of theirs.
 * A minion's current HP is a quarter of its maximum. That is written to its TOKENS,
 * never to the actor in the sidebar, which other rows and encounters use as well.
 */
import {
  ENCOUNTER_TYPE, PARTY_TYPE, freeSpaceFinder, partyMembers, resolveActors
} from "./party.mjs";

/** The actor types that can be an enemy: those that have a level. */
export const ENEMY_TYPES = ["character", "npc", "boss", "companion"];

/** The Encounter Difficulty table: the total NPC level, as a multiple of the party's. */
export const DIFFICULTIES = [
  { id: "easy", label: "Easy", factor: 0.5 },
  { id: "moderate", label: "Moderate", factor: 1 },
  { id: "hard", label: "Hard", factor: 2 }
];

/** The most copies one row can hold. */
export const MAX_COUNT = 99;

const DEFAULT_IMAGE = "systems/tomucatos-open-legend-rpg-system/icons/encounter.svg";

/* -------------------------------------------- */
/*  Reading an encounter                        */
/* -------------------------------------------- */

const wholeNumber = value => Math.max(0, Math.floor(Number(value) || 0));

/** What a new encounter starts with. Anything the creation data says stands. */
export function encounterDefaults(data = {}) {
  return (!data?.img || (data.img === CONST.DEFAULT_TOKEN)) ? { img: DEFAULT_IMAGE } : {};
}

/** The party the encounter is planned for, or null. */
export function encounterParty(encounter) {
  const [party] = resolveActors([encounter.system.party]);
  return party?.type === PARTY_TYPE ? party : null;
}

/**
 * The members of a party with the level each brings. A minion has a power level
 * instead, which the table does not count: its `level` is null.
 * @param {Actor} party
 * @returns {{actor: Actor, level: number|null}[]}
 */
export function partyLevels(party) {
  return partyMembers(party).map(actor => ({
    actor, level: actor.system.level === undefined ? null : wholeNumber(actor.system.level)
  }));
}

/** The level the enemies are compared with. */
export function budgetLevel(encounter) {
  if ( encounter.system.budget === "fixed" ) return wholeNumber(encounter.system.fixedLevel);
  return partyLevels(encounterParty(encounter)).reduce((sum, { level }) => sum + (level ?? 0), 0);
}

/** The rows whose actor still exists, each with its actor. */
export function encounterEnemies(encounter) {
  return (encounter.system.enemies ?? []).flatMap(entry => {
    const [actor] = resolveActors([entry.uuid]);
    return actor ? [{ ...entry, actor, count: Math.max(1, wholeNumber(entry.count)), minion: canBeMinion(actor) && !!entry.minion }] : [];
  });
}

/** Whether an enemy can be traded for minions. A boss is the opposite of one. */
export const canBeMinion = actor => actor.type !== "boss";

/** What one enemy is worth in THIRDS of a level, so that minions add up without rounding. */
const worthInThirds = (actor, minion) => wholeNumber(actor.system.level) * (actor.type === "boss" ? 12 : minion ? 1 : 3);

/** What a row is worth, in levels. */
export const enemyWorth = ({ actor, minion, count }) => (worthInThirds(actor, minion) * count) / 3;

/** The current HP of a fresh minion: a quarter of its hit points, rounded up, and at least 1. */
export const minionHp = actor => Math.max(1, Math.ceil((Number(actor.system.health?.max) || 0) / 4));

/**
 * Weigh the enemies against the party.
 * @param {number} level  The party's total level (budgetLevel).
 * @param {number} total  The enemies' total level.
 * @returns {{difficulty: object|null, budgets: object[]}}
 *   The row of the table the total is nearest to (null without a level or enemies),
 *   and every row with its target and what is missing (`left` > 0) or too much (< 0).
 */
export function assess(level, total) {
  const budgets = DIFFICULTIES.map(row => ({ ...row, target: level * row.factor, left: (level * row.factor) - total }));
  const difficulty = (level > 0) && (total > 0)
    // On a tie the harder one: the GM is better warned than surprised.
    ? budgets.reduce((best, row) => Math.abs(row.left) <= Math.abs(best.left) ? row : best)
    : null;
  return { difficulty, budgets };
}

/* -------------------------------------------- */
/*  Changing an encounter                       */
/* -------------------------------------------- */

/** Changes to the rows run one after the other: two quick clicks must both count. */
let queue = Promise.resolve();

/**
 * Change the rows of an encounter. Those whose actor is gone are dropped with it.
 * @param {Actor} encounter
 * @param {(rows: object[]) => (object[]|void)} change  Edits the rows in place, or returns new ones.
 */
function editEnemies(encounter, change) {
  const run = queue.then(() => {
    if ( !encounter.isOwner ) return;
    const rows = encounterEnemies(encounter).map(({ id, uuid, count, minion }) => ({ id, uuid, count, minion }));
    return encounter.update({ "system.enemies": change(rows) ?? rows });
  });
  queue = run.catch(() => {});
  return run;
}

/** Compare with a party: its uuid is stored and it becomes the budget. */
export async function setParty(encounter, party) {
  if ( party.inCompendium ) return void ui.notifications?.warn("Import the party into the world first.");
  return encounter.update({ "system.party": party.uuid, "system.budget": "party" });
}

/**
 * Add an actor to the enemies. One that is there already, and no minion, gets one
 * more copy; a unique actor (its token is linked to it) is added once. An actor of
 * a compendium is imported into the world first.
 * @param {Actor} encounter
 * @param {Actor} actor
 * @param {string} [beforeId]  The row it is put in front of; last when left out.
 */
export async function addEnemy(encounter, actor, beforeId = "") {
  if ( !ENEMY_TYPES.includes(actor.type) ) {
    const why = {
      minion: "it has a power level instead of a level. Add an NPC and tick Minion instead.",
      mount: "mounts and vehicles have no level."
    }[actor.type] ?? "only characters, NPCs, bosses and companions can.";
    ui.notifications?.warn(`${actor.name} cannot be an enemy of an encounter: ${why}`);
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

  await editEnemies(encounter, rows => {
    const same = rows.find(row => (row.uuid === actor.uuid) && !row.minion);
    if ( same ) {
      if ( actor.prototypeToken.actorLink ) ui.notifications?.info(`${actor.name} is already in this encounter.`);
      else same.count = Math.min(MAX_COUNT, same.count + 1);
      return;
    }
    const at = rows.findIndex(row => row.id === beforeId);
    rows.splice(at < 0 ? rows.length : at, 0, { id: foundry.utils.randomID(), uuid: actor.uuid, count: 1, minion: false });
  });
  return actor;
}

/** Take a row out. Its actor and its tokens are untouched. */
export const removeEnemy = (encounter, id) => editEnemies(encounter, rows => rows.filter(row => row.id !== id));

/** Move a row to the place of another one, or to the end. */
export function moveEnemy(encounter, id, targetId) {
  if ( id === targetId ) return;
  return editEnemies(encounter, rows => {
    const to = rows.findIndex(row => row.id === targetId);
    const from = rows.findIndex(row => row.id === id);
    if ( from < 0 ) return;
    const [row] = rows.splice(from, 1);
    rows.splice(to < 0 ? rows.length : to, 0, row);
  });
}

/**
 * Set how many of an enemy there are.
 * @param {Actor} encounter
 * @param {string} id
 * @param {(count: number) => number} change  The new number, from the present one.
 */
export function setCount(encounter, id, change) {
  return editEnemies(encounter, rows => {
    const row = rows.find(row => row.id === id);
    if ( row ) row.count = Math.max(1, Math.min(MAX_COUNT, wholeNumber(change(row.count))));
  });
}

/**
 * Make a row's enemies minions, or full creatures again. Their tokens that are on a
 * scene already follow: a new minion drops to a quarter of its HP, and one that is
 * no longer a minion gets its full HP back, unless it has been wounded since.
 * @param {Actor} encounter
 * @param {string} id
 * @param {boolean} minion
 */
export async function setMinion(encounter, id, minion) {
  await editEnemies(encounter, rows => {
    const row = rows.find(row => row.id === id);
    if ( row ) row.minion = minion;
  });
  for ( const scene of game.scenes ) {
    for ( const token of enemyTokens(encounter, id, scene) ) {
      const actor = token.actor;
      if ( !actor?.isOwner ) continue;
      const current = Number(actor.system.health?.value) || 0;
      const quarter = minionHp(actor);
      const value = minion ? Math.min(current, quarter) : (current >= quarter) ? actor.system.health.max : current;
      if ( value !== current ) await actor.update({ "system.health.value": value });
    }
  }
}

/* -------------------------------------------- */
/*  Tokens                                      */
/* -------------------------------------------- */

/** The tokens placed from a row that are on a scene (the one shown, by default). */
export function enemyTokens(encounter, id, scene = canvas?.scene) {
  return scene?.tokens.filter(token => {
    const from = token.flags?.openlegend?.encounter;
    return (from?.id === encounter.id) && (from.enemy === id);
  }) ?? [];
}

/**
 * Create one token of a row on the scene shown.
 * @param {Actor} encounter
 * @param {object} enemy  A row of encounterEnemies.
 * @param {(token: TokenDocument) => object} position  Where the token goes.
 * @param {boolean} hidden
 */
async function placeToken(encounter, { id, actor, count, minion }, position, hidden) {
  const data = {
    hidden: hidden && game.user.isGM,
    sort: Math.max(canvas.tokens.getMaxSort() + 1, 0),
    flags: { openlegend: { encounter: { id: encounter.id, enemy: id } } }
  };
  // Several of a kind, and minions, each have hit points of their own.
  if ( minion || (count > 1) ) data.actorLink = false;
  if ( minion ) data.delta = { system: { health: { value: minionHp(actor) } } };
  const token = await actor.getTokenDocument(data, { parent: canvas.scene });
  token.updateSource(position(token));
  return token.constructor.create(token.toObject(), { parent: canvas.scene });
}

/** Whether the user may place tokens at a drop point, telling them when not. */
function canPlace({ x, y }) {
  if ( !canvas.dimensions.rect.contains(x, y) ) return false;
  if ( game.user.can("TOKEN_CREATE") ) return true;
  ui.notifications?.warn("You do not have permission to create new Tokens!");
  return false;
}

/**
 * An enemy dragged from the encounter sheet onto the map: place one token of it.
 * @param {object} data  The drop data: `encounter` (its uuid), `enemy` (the row's id), `x`, `y`.
 * @param {DragEvent} [event]
 */
export async function dropEnemy(data, event) {
  if ( !canPlace(data) ) return;
  const encounter = await fromUuid(data.encounter);
  const enemy = encounter && encounterEnemies(encounter).find(row => row.id === data.enemy);
  if ( !enemy ) return;
  if ( !enemy.actor.isOwner ) return void ui.notifications?.warn(`You do not own ${enemy.actor.name}.`);
  if ( enemyTokens(encounter, enemy.id).length >= enemy.count ) {
    return void ui.notifications?.warn(enemy.count === 1 ? `${enemy.actor.name} is already on this scene.`
      : `All ${enemy.count} of ${enemy.actor.name} are already on this scene.`);
  }
  canvas.tokens.activate();
  await placeToken(encounter, enemy, token => CONFIG.Token.objectClass._getDropActorPosition(token,
    { x: data.x, y: data.y, elevation: data.elevation }, { snap: !event?.shiftKey }), !!event?.altKey);
}

/**
 * The encounter itself dragged from the sidebar onto the map: place every enemy
 * that is not on the scene yet around that point. An encounter has no token.
 * @param {object} data  The drop data: `uuid`, `x`, `y`.
 * @param {DragEvent} [event]
 */
export async function dropEncounter(data, event) {
  if ( !canPlace(data) ) return;
  const encounter = await fromUuid(data.uuid);
  if ( !encounter?.isOwner ) return;
  const enemies = encounterEnemies(encounter);
  if ( !enemies.length ) return void ui.notifications?.warn(`${encounter.name} has no enemies yet.`);
  const waiting = enemies.flatMap(enemy => {
    const missing = enemy.actor.isOwner ? enemy.count - enemyTokens(encounter, enemy.id).length : 0;
    return Array(Math.max(0, missing)).fill(enemy);
  });
  if ( !waiting.length ) return void ui.notifications?.info(`Every enemy of ${encounter.name} is already on this scene.`);

  const center = { x: data.x, y: data.y };
  const findPlace = freeSpaceFinder({
    center, elevation: data.elevation,
    blocked: to => CONFIG.Canvas.polygonBackends.move.testCollision(center, to, { type: "move", mode: "any" })
  });
  canvas.tokens.activate();
  // One by one, so that Foundry numbers the tokens of a kind.
  for ( const enemy of waiting ) await placeToken(encounter, enemy, findPlace, !!event?.altKey);
}

/* -------------------------------------------- */
/*  Hooks                                       */
/* -------------------------------------------- */

/** Keep the open encounter sheets in step with their enemies, their party and the scene's tokens. */
export function registerEncounter() {
  const pending = new Set();
  let everything = false;
  const shows = encounter => {
    const party = encounterParty(encounter);
    return [...encounterEnemies(encounter).map(({ actor }) => actor.id), ...(party ? [party.id, ...partyMembers(party).map(a => a.id)] : [])];
  };
  const redraw = foundry.utils.debounce(() => {
    for ( const app of foundry.applications.instances.values() ) {
      if ( !app.rendered || (app.document?.type !== ENCOUNTER_TYPE) ) continue;
      if ( everything || shows(app.document).some(id => pending.has(id)) ) app.render();
    }
    pending.clear();
    everything = false;
  }, 50);
  const follow = document => {
    let actor = document;
    while ( actor && (actor.documentName !== "Actor") ) actor = actor.parent;
    if ( !actor || (actor.type === ENCOUNTER_TYPE) ) return;
    pending.add(actor.id);      // an unlinked token's actor has the id of its world actor
    redraw();
  };
  for ( const hook of ["updateActor", "createItem", "updateItem", "deleteItem",
    "createActiveEffect", "updateActiveEffect", "deleteActiveEffect"] ) Hooks.on(hook, follow);
  // Gone from what the sheet shows: nothing is left to look it up by.
  const all = () => { everything = true; redraw(); };
  Hooks.on("deleteActor", all);
  Hooks.on("canvasReady", all);
  const token = document => { if ( document.flags?.openlegend?.encounter ) all(); };
  Hooks.on("createToken", token);
  Hooks.on("deleteToken", token);
}
