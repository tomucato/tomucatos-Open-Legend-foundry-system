

export function numberGuard(number){
   return Math.max(0, Math.floor(Number(number) || 0));
}

/**
 * Candidate documents of an Item type for a selection list: visible world items
 * that are not marked Private come first (so a GM's customised copy wins over a
 * same-named compendium entry), then the named system compendium's documents,
 * deduped by name.
 * @param {string} type    Item type, e.g. "bane".
 * @param {string} packId  Compendium id, e.g. "tomucatos-open-legend-rpg-system.banes".
 * @returns {Promise<Item[]>}
 */
export async function selectableDocuments(type, packId) {
  const docs = [];
  const seen = new Set();
  for ( const item of game.items ?? [] ) {
    if ( item.type !== type ) continue;
    if ( !item.visible || item.system?.private ) continue;
    if ( seen.has(item.name) ) continue;
    seen.add(item.name);
    docs.push(item);
  }
  const pack = game.packs?.get(packId);
  if ( pack ) {
    for ( const doc of await pack.getDocuments() ) {
      if ( !seen.has(doc.name) ) docs.push(doc);
    }
  }
  return docs;
}
/**
 * The weapons a weapon choice offers (Attack Specialization, Longshot, Martial
 * Focus, a feat whose choice is a weapon…), one per BASE TYPE: the system's
 * Weapons compendium, then the world's own weapons — the Items directory the
 * user can see (theirs, and what the GM shares) — that are not marked Private,
 * like the bane and boon pickers. A world weapon whose base type is already a
 * system weapon's adds nothing (it counts as that weapon); one with a new base
 * type ("Chakram") is a new choice. `base` is the Base Type (the name when it
 * is blank); `name` the label shown. Sorted by name.
 * @returns {Promise<Array<{name: string, base: string, img: string}>>}
 */
export async function weaponChoices() {
  const seen = new Set();
  const weapons = [];
  const add = (name, base, img) => {
    name = String(name ?? "").trim();
    base = String(base || name).trim();
    if ( !base || seen.has(base.toLowerCase()) ) return;
    seen.add(base.toLowerCase());
    weapons.push({ name, base, img: img || "" });
  };
  const pack = game.packs?.get("tomucatos-open-legend-rpg-system.weapons");
  if ( pack ) {
    try {
      for ( const e of await pack.getIndex({ fields: ["system.baseType"] }) ) {
        if ( e.type && (e.type !== "weapon") ) continue;
        add(e.name, e.system?.baseType, e.img);
      }
    } catch ( err ) {
      console.warn("OpenLegend | Could not read the Weapons compendium", err);
    }
  }
  for ( const item of game.items ?? [] ) {
    if ( (item.type !== "weapon") || !item.visible || item.system?.private ) continue;
    add(item.name, item.system?.baseType, item.img);
  }
  return weapons.sort((a, b) => a.name.localeCompare(b.name));
}
