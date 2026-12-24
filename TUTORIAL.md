# Tomucato's Open Legend RPG system(Unofficial) — User Tutorial

A practical guide to playing [Open Legend RPG](https://openlegendrpg.com/) with this Foundry VTT system. It covers making characters, rolling actions, working with banes & boons, and the automation the system runs for you.

> **Requirements:** Foundry VTT v14. All rules follow the Open Legend Community SRD.

## Table of contents

1. [Actors — who's who](#1-actors--whos-who)
2. [The character sheet tour](#2-the-character-sheet-tour)
3. [Items — the building blocks](#3-items--the-building-blocks)
4. [Actions — build once, roll forever](#4-actions--build-once-roll-forever)
5. [Rolling & the chat card](#5-rolling--the-chat-card)
    - [Changing targets after the roll](#changing-targets-after-the-roll)
    - [Running a macro when an action is rolled](#running-a-macro-when-an-action-is-rolled)
6. [Banes](#6-banes)
7. [Boons](#7-boons)
    - [Effects that ask what they affect](#effects-that-ask-what-they-affect)
    - [Effects that apply only while…](#effects-that-apply-only-while)
    - [Live Auras](#live-auras)
8. [Areas & templates](#8-areas--templates)
    - [Hidden effects](#hidden-effects)
9. [The Effects Panel](#9-the-effects-panel)
10. [Combat](#10-combat)
    - [Taking an attack from the sheet](#taking-an-attack-from-the-sheet)
11. [GM tools & settings](#11-gm-tools--settings)
    - [The Macros compendium](#the-macros-compendium)
12. [Companions, minions, and alternate forms](#12-companions-minions-and-alternate-forms)
13. [Automated feats reference](#13-automated-feats-reference)
14. [Parties and encounters](#14-parties-and-encounters)
    - [The Party sheet](#the-party-sheet)
    - [Planning an Encounter](#planning-an-encounter)
15. [Handy habits](#15-handy-habits)

---

## 1. Actors — who's who

Create actors from the sidebar. Eight types are available:

| Type | Use for | Notes |
|---|---|---|
| **Character** | Player characters | Full sheet: attributes, feats, perks/flaws, inventory, actions, wealth, legend points. |
| **NPC** | GM creatures & allies | Slimmer sheet, same core stats. |
| **Boss** | Major villains | Has **Boss Edge**: a value added as advantage to all of its attack rolls. |
| **Companion** | A PC's animal/construct/etc. companion (from the Companion feat) | Created via the feat — see [Companions](#12-companions-minions-and-alternate-forms). |
| **Minion** | Disposable small foes, and the creatures of the Summon Creature boon | Pick a Power Level (4–9); HP and defenses come from a fixed table. Only 6 attributes, no feats or inventory. |
| **Mount / Vehicle** | Steeds, ships, mechs | GM-set stats, a Damage Threshold track, optional Immune defenses, pilot seats, and Guided/Targeted Weapons automation. |
| **Party** | The group as a whole | Every member's HP, defenses, attributes, banes and boons on one sheet, a shared stash, a hangar for mounts and vehicles, and a token that unloads the members onto the map. See [The Party sheet](#the-party-sheet). |
| **Encounter** | Planning a combat (GM) | Drop a party (or type a fixed level) and the enemies: the sheet adds up their levels, minions and bosses included, and shows whether the fight is Easy, Moderate or Hard. Drag an enemy's image, or the whole encounter from the sidebar, onto the map to place the tokens. See [Planning an Encounter](#planning-an-encounter). |

| | |
|---|---|
| ![NPC sheet](docs/images/npc-sheet.png) | ![Boss sheet](docs/images/boss-sheet.png) |
| *NPC — slim sheet with a level-based build advisory.* | *Boss — same, plus the Boss Edge field.* |
| ![Minion sheet](docs/images/minion-sheet.png) | ![Mount / Vehicle sheet](docs/images/mount-sheet.png) |
| *Minion — Power Level fixes HP and defenses.* | *Mount / Vehicle — pilot seats, properties, Damage Threshold.* |

## 2. The character sheet tour

![The character sheet](docs/images/character-sheet.png)

**Header:** portrait, name, archetype fields, **Wealth Level**, **Legend Points** (0–10), and linked **Level** / **XP**.

**Configure OPL:** the menu at the top of the sheet's window (the three dots) has a **Configure OPL** entry. It opens the Open Legend settings of that one character, such as **Miss Options** (whether its missed attacks offer the miss choices: Default follows the world setting, On / Off override it).

**Level & XP are linked** (characters and companions): level 1 costs 0 XP, and every level after that is worth **3 XP** — so editing one field updates the other automatically (Level 2 ⇄ XP 3, Level 3 ⇄ XP 6, Level 6 ⇄ XP 15). Your point budgets scale with **XP, not just level**: **+3 attribute points and +1 feat point per XP** on top of the level-1 base (40 attribute / 6 feat). So partial-level XP counts too — at XP 5 (level 2) you have 55 attribute / 11 feat points; drop to XP 4 and it's 52 / 10. Change XP or Level and the attribute/feat pools update live.

**Left column — vitals & defenses:**

- **HP** with current / max. **Lethal damage** (see [Combat](#10-combat)) reduces your *maximum* HP; use the − / + controls next to it.
- **Guard, Toughness, Resolve** — derived from attributes, armor, and feats. Click the ⓘ icon beside any stat for a full "how was this calculated" report. Click a defense's **number** to take an attack on it (see [Taking an attack from the sheet](#taking-an-attack-from-the-sheet)).
- **Speed** and **Initiative** (click the d20 to roll initiative).

**Action menu:** the round button in the sheet's bottom-right corner stays in place while the sheet scrolls. Click it to fan your quick actions out above it as round icon buttons; hover a button for a tooltip that names and explains it. Click the round button again, or anywhere else on the sheet, to fold them away. If you would rather have the actions as a panel of labelled tiles under Defenses, set **Sheet Actions** to **Actions section** in the system settings (each user chooses their own).

- **Resist** — roll to shake off banes: 1d20 per bane, **10+ succeeds**. A **Potent** bane rolls at disadvantage 1. *Fatigued can never be removed by a resist roll.* Drag the button to the hotbar for a macro.
- **Rest** — heal lethal damage: 1 HP/day per Fortitude point (min 1), plus an attendant's best Creation/Presence/Learning. Also handles Fatigued recovery (one level per 24h of rest).
- **Hospitaler** (if you have the feat) — give targeted allies an immediate resist roll with advantage 1.
- **Battle Trance** (if you have the feat) — a toggle; while on you get its bonuses automatically.

![Battle Trance toggled on](docs/images/battle-trance.png)
*Battle Trance on: the sheet button lights up, a chat card announces the effects, and the bonuses (Toughness/Resolve +3, Guard floor) are already folded into the derived stats.*

**Tabs:** Attributes (with roll buttons per attribute), Actions, Feats, Inventory, Effects, Biography.

**Attribute rolls:** every Open Legend roll is `1d20 + attribute dice`, and **all dice explode** (max value → roll again and add). Advantage N = roll N extra attribute dice, keep the highest set; disadvantage keeps the lowest.

## 3. Items — the building blocks

Drag items from the compendiums (sidebar → Compendium Packs) onto a sheet:

- **Weapons / Armor / Gear** — equipment. Equip armor to gain its defense bonus (Fortitude requirements apply).
- **Actions** — reusable attacks/invocations you build once and roll repeatedly (see next section).
- **Banes / Boons** — the SRD conditions. Where you drop one decides what it does:
  - **On a sheet's Actions tab** — it becomes a bane/boon **action** the character can invoke (only if they have the attribute score it needs; otherwise a dialog explains why).
  - **On a token** (or anywhere else on a sheet) — it is **applied** to that actor/token as a condition, asking for the power level first.
- **Feats** — many are automated; see the [reference table](#13-automated-feats-reference).
- **Perks / Flaws** — narrative traits.
- **Effects** — droppable effect carriers (GM tools like the Detection markers; drop on a token to apply their Active Effects).

**Extraordinary Items:** open a weapon/armor/gear item and flag it *Extraordinary* to give it attribute bonuses, granted banes/boons (with invoke buttons), and extraordinary properties (Area, Potent, Defensive…). Attribute grants apply while the item is equipped.

**Reading items:** compendium items open read-only as a clean stat-block. To edit, import a copy to your world/sheet first.

## 4. Actions — build once, roll forever

Create an **Action** item on your sheet (Actions tab → +). Choose its **category**:

- **Damaging attack** — attribute vs. a defense (Guard/Toughness/Resolve); deals damage equal to the margin (damage type selectable).
- **Bane attack** — attribute vs. the bane's defense; on a hit the bane afflicts the target.
- **Boon invocation** — attribute vs. the boon's Challenge Rating (CR = 10 + 2 × power level). No power level is chosen on the action: the roll invokes the boon at the **highest level it clears**, up to what your attribute score allows, and the card's PL dropdown lets you grant a **lower** one instead — so a Haste roll that clears PL 6's CR is granted at PL 6, or at PL 2 or 4 if you pick them.
- **Interrupt / utility** — plain rolls.

**Targets** options:

- **Single** — no penalty.
- **Multiple** — pick a target count; disadvantage equals the count.
- **Area** — pick a shape (cube, cone, line, sphere…); disadvantage per the SRD. Area *weapons* negate multi-target penalties.
- **Summon Monster** (Summon boons only) — pick how many creatures to summon: the first is free, each additional adds **disadvantage 2**. Summoned creatures die permanently at 0 HP and can't invoke the boon themselves.

The sheet shows a live **Dice Modifiers** breakdown (multi-target penalties, feat reductions, weapon bonuses) so you can see the roll being assembled before you click.

**Tip:** on a weapon's sheet, click **Generate Action** to auto-build a damaging/bane action preconfigured with the weapon's attribute, grip, range, area, and damage type.

**Rolling with an item's attribute:** when the action's **Item** grants the attribute it uses (a Staff of Fire with Energy 5), the **Roll with** box below it lets you choose between the item's score and your own. Your own gains advantage 1 when it is one or two higher than the item's.

## 5. Rolling & the chat card

Click an action's roll button. The **roll dialog** shows every advantage/disadvantage source itemized (action, multi-targeting, feats, Boss Edge, weapon grip…) — adjust if needed, optionally spend **Legend Points** (each = advantage 1 and +1 to the total), and roll.

The **chat card** reads top-down:

1. **Title** — the action, with a context line (attribute · weapon · vs. defense) and tag pills (Advantage 2, Vicious Strike, Martial Focus…).
2. **The dice** — Foundry's roll block.
3. **Per-target rows** — **one mini-card per targeted token** (all of them, not just the first): the **roll total** vs. their defense/CR, a signed **margin pill**, and outcome chips (damage dealt, resistance, lethal split). Green = hit/success, red = miss/fail.
4. **Apply buttons** (GM): each row has its **own** buttons, so you apply to every target independently — **Apply N damage**, **Apply <bane>**, **Grant <boon>**. A damaging hit with margin **10+** also offers **+ Bane** (a rider bane of PL ≤ your attribute).

> **Targeting more than one token:** pressing **T** targets a *single* token and clears any previous target. To target several, hold **Shift** — Shift+T on each token, or shift-left-click them — so they all stay in your target set. If the card only lists one target, you almost certainly single-targeted; re-target with Shift (or use **Change targets**). As a shortcut, if you have **nothing** targeted but several tokens *selected* (click-drag a marquee, or shift-click to select), the roll resolves against that selection instead.
5. **Change targets** — re-resolves the *same roll* against a new target selection (see below).
6. **Interrupt?** — on attack cards; opens the **Defend** dialog so a defender can roll to raise their defense against this specific attack. Out-rolling the attack turns the hit into a miss (feats like Battlefield Retribution then fire automatically).
7. **On a miss** — damaging-attack cards list each missed target with the SRD miss options: deal 3 damage, inflict a PL ≤ 3 bane, or move 10' safely.

**Drag chips:** bane/boon cards include a draggable chip — drop it on any token to apply that bane/boon at the invoked power level, or drop it on the hotbar for a reusable macro.

### Changing targets after the roll

Every action card carries a snapshot of its roll, so the GM can re-aim it without ever re-rolling:

1. Target the correct token(s) on the canvas (as usual: hover + T, or right-click → target).
2. Click **Change targets** on the card.

The card's entire target section is rebuilt in place against the new selection — the **same roll total** is compared against each new target's defense or CR, and fresh per-target rows, apply buttons, margin riders, and miss options appear. Nothing about the dice changes; only who they're measured against.

This works even when the roll was made with **no targets at all** (the card shows "no targets" with the button still there), which enables a natural area-attack flow: roll first → drag the card's template onto the scene → let **Auto-Target Area** grab the covered tokens → **Change targets**. It also cleanly fixes the classic "rolled against last round's targets" mistake. Re-targeting is GM-only and can be repeated as many times as needed — each click replaces the previous target section.

### Running a macro when an action is rolled

An action can run a macro of yours, for example to play an animation. On the action's sheet, drag a macro from the Macros directory onto **On Roll Macro**. It runs once per roll, after the chat card is posted, however many targets there are.

Tick **Run only on success** to skip it on a failure. A damaging or bane attack succeeds when it hits at least one target (with no target there is no hit). A boon succeeds when the roll reaches the CR of at least one of its power levels, with or without a target.

A script macro can use these variables directly:

| Variable | What it is |
|---|---|
| `actor` | The character who rolled |
| `token`, `tokenDocument` | The token that rolled, and its document. `null` when the character has no token on the scene |
| `hitTargets` | Only the tokens the roll succeeded on: the targets an attack hit, or every target of a successful boon. Can be empty |
| `targets` | Every token you have targeted, hit or not |
| `results` | One entry per target, with `name`, `hit`, `damage`, `tokenUuid` and more |
| `action` (or `item`) | The action that was rolled |
| `roll`, `total` | The roll and its total. `null` for a boon that succeeds without a roll |
| `message` | The chat card |
| `speaker` | The chat speaker of the character who rolled |

```js
// Mark the caller and every token that was hit
if ( token ) canvas.ping(token.center);
for ( const target of hitTargets ) canvas.ping(target.center);
```

If a character has several linked tokens on the scene, select the one that acts before you roll: that one becomes `token`.

## 6. Banes

- **Applying:** via a hit bane attack (Apply button / chip), the margin-rider **+ Bane** button, or dropping a chip on a token.
- **Power-level effects:** the applied condition carries the mechanical changes for its PL and shows in the token, the sheet's Effects tab, and the Effects Panel.
- **Potent:** a bane applied as *Potent* forces resist rolls at disadvantage 1. Preselected automatically when invoking with an item that has the Potent property.
- **Resisting:** the sheet's **Resist** button, once per bane: 1d20, 10+ removes it. **Fatigued is excluded** — only rest (or Restoration) reduces it.

  ![Resist Banes dialog and chat results](docs/images/resist-banes.png)
  *The Resist dialog lists each bane (with its failed-resist tally and a Potent toggle); the chat card shows which rolls shook the bane off.*

- **Failed-resist tally:** each failed resist roll is counted **per application** of that bane (`failed N×`), shown on the resist dialog, the resist chat card, and the bane's Effects Panel card. This tracks progress toward durations that end after a set number of failures (e.g. Provoked's *Fail ×3 = 1 minute*). The count is scoped to the current application: remove and re-apply the bane and it starts fresh at zero.
- **Per-turn banes:** **Persistent Damage** auto-rolls its damage at the start of the bearer's turn (see Settings) with an apply card.
- **Stacking:** **Fatigued** stacks — re-applying raises its level (the token badge shows the number).
- **Nullify:** the Nullify bane is *instantaneous*: applying it immediately prompts which boon (of legal PL) to cancel, removes it, and marks the target so the same boon can't be re-granted for 1 minute.
- **Provoked:** applying it asks *who provokes* (GM picks from all scene tokens; a player from tokens they can see) and stores the answer. From then on, the afflicted creature's attack rolls that **don't target the provoker** are automatically seeded with the bane's disadvantage (PL − 3: PL 4 → 1 … PL 9 → 6), itemized in the roll dialog; targeting the provoker clears it. Toggleable via the *Provoked Bane Automation* setting.

## 7. Boons

Invoke through a boon action. On success, **Grant** buttons/chips apply the boon per target. Special automation:

- **Heal** — instantaneous: the healing dice (fixed by PL) roll immediately with apply buttons. **Extraordinary Healing** also restores lethal damage.
- **Regeneration** — heals automatically at the start of the bearer's turn.
- **Light** — the bearer's token emits light, radius = PL × 5 ft. Removing the boon restores the token's original lighting.
- **Detection** — prompts for a phenomenon (Holy / Unholy / Life / Death / Magic). While borne, that player *sees the GM's hidden Detection Aura glows* on tokens radiating it (see [GM tools](#11-gm-tools--settings)).

  ![Detection phenomenon prompt](docs/images/detection-prompt.png)

- **Invisible / Concealment** — prompts *which players can still see the bearer's token*; everyone else's client hides it (the GM always sees it). **Re-apply the boon to change the list.**

  ![Concealment visibility prompt](docs/images/concealment-visibility.png)
- **Resistance** — prompts for a damage type; raises the bearer's defenses vs. that type (+3/+6/+9 by PL, immune at PL 9).
- **Restoration** — instantaneous cure. The roll reaches the highest PL it clears (up to your attribute score); choose the level to apply from the card. All banes of PL ≤ your chosen level are cured **outright** (you don't need to have aimed high enough for the tougher banes to still clear these). The roll card lists **every** bane above the highest level your score can reach with its dispel CR (20 + 2 × PL) — the ones your roll met are marked ✓ (offered for dispel when granting, no extra roll), the ones it fell short of are shown ✗ so you can see the CR you'd have needed. **Fatigued special rules:** only one level is removed per Restoration (all levels if PL ≥ 7), and the target then can't benefit from Restoration-vs-Fatigued again for 24 hours (a marker effect the GM removes manually when time has passed).
- **Bolster** — prompts for the attribute it bolsters; the advantage on that attribute's rolls then follows the boon's power level (1 / 2 / 3 at PL 3 / 6 / 8) without asking again.
- **Shapeshift** — the target takes the shape of an NPC or character sheet from your **Shapeshift Forms** folder (one per user in the Actors sidebar; change it under system settings → *Shapeshift & Polymorph Forms Folder*; the Polymorph bane takes its forms from the same folder). Granting it opens a dialog to pick the form; from an action's chat card the power level and the invoker's Alteration score are already set, otherwise you choose them. While it lasts the target uses the form's Agility, Fortitude, Might and Perception (and its extraordinary attributes from PL 7), its speed and the movement modes the power level grants, its max HP when the form is an NPC sheet, and its token image and settings. Damage taken carries over. The dialog warns, without refusing, when the form is stronger than the Alteration score allows or when a movement mode is not (fully) gained. No sheet for the shape? Switch the dialog's **New Form** row to its **Quick form** tab (it is the one shown when the folder is empty) and type in a name and the form's attribute scores; the tab shown when you confirm is the form taken, and a quick form changes the attributes only, so speed and token stay the target's own. Tick **Also take the new form's actions** in the dialog to borrow its actions (and the weapons they use) too: they appear on the Actions tab with a *Shapeshift* mark and go when the boon does. **Remove the boon and everything is back to normal**; a shapeshifted sheet shows a bar with an **End** button for that. On a Shapeshift action's sheet you can assign the form to offer first.
- **Polymorph** (bane) — works like Shapeshift turned on an enemy: applying it opens the same dialog (a form from your **Shapeshift Forms** folder, or one typed in on the **Quick form** tab), with power levels 5, 6, 8 and 9. The target uses the form's Agility, Fortitude, Might and Perception, but none of its own scores drops by more than 2 / 3 / 5 / 7 at those levels; extraordinary attributes are untouched. No climb, fly or swim speed is gained. Max HP follows the new Fortitude, damage taken carries over, and the token takes the form's look. It all ends with the bane (a resist, the card's **Undo**, or the GM's **End** button on the sheet's bar).
- **Aura** — becomes a *live aura* that runs itself; see the dedicated section below.
- **Barrier** — choose its properties at grant; a Damaging barrier gets its own damage roll button.
- **Boon Focus** — single-target invocations of your focused boon *auto-succeed* with no roll; multi-target gets advantage by tier.

**Sustaining:** most lasting boons expire when their duration ends or when deleted (dropping sustain). Deleting an Aura removes everything it granted.

![Leveled boon effect — Haste on the Effects tab and its Active Effect editor](docs/images/boon-effect-levels.png)
*A granted boon (or bane) carries **leveled** mechanical rows — the sheet's Effects tab highlights the rows unlocked at its current power level (here Haste PL 6: Speed +20, Guard +2), and the Active Effect editor shows how each row is gated by Level.*

### Effects that ask what they affect

Any row of an Active Effect can leave its subject to whoever puts the effect on a character — this is how Bolster asks for its attribute, and you can build your own on a bane, a boon, an Effect item, or an item whose effect transfers to its owner.

- **Setting it up.** On the effect's **Changes** tab, pick **Ask the user…** as the row's Subject. A line appears under the row, *Offer a choice of*: add what may be picked from the searchable list — whole groups (*Any Attribute*, *Physical / Mental / Social / Extraordinary Attributes*, *Any Defense*, *Hit Points or Speed*, *Any Roll Scope*) and / or single subjects (*Guard*, *Speed*, *Might* …). Each shows as a chip you can remove.
- **When it is applied.** Dropping the bane / boon / effect on a token, granting it from a chat card, or gaining the item opens a dialog with one searchable box per choice. Cancelling applies nothing.
- **Raising the power level.** Rows that offer the **same** choice share one answer at every level, so the higher rows simply take over (Bolster). A row that offers a **different** choice asks again once the effect reaches its Level. *Example — Fortify, starting at PL 2: a PL 2 row offering Any Defense and a PL 4 row offering Any Attribute. Applying it asks for a defense; raising it to PL 4 asks for an attribute.*
- **Changing a pick.** The hand icon on the effect (sheet's Effects tab, or the Effects Panel card) asks again, with the current picks preselected. A row whose choice is still open is listed as *Choice of …* and does nothing until it is answered.

### Effects that apply only while…

Every row of an Active Effect can carry **conditions**: the row applies only while all of them hold, and stops by itself when one no longer does. On the effect's **Changes** tab, click **+ Add condition** under the row, pick the condition (searchable), how it compares and its number or what it names. *Examples:* Guard Bonus 5 *only while Hit Points, % of the Maximum < 50*; Might Bonus 1 *only while any bane is on the token*; Speed Bonus 10 *only while shapeshifted or polymorphed*.

- **Conditions** — *Incoming attack* (its damage type, the defense it targets), *Hit points* (HP, HP % of max, Lethal Damage), *Defenses*, *Attributes*, *Banes and boons* on the token, *Feats, perks and flaws* owned, *Equipment* (armor worn, a weapon / two weapons / a weapon with a property wielded), *Character* (Speed, Level, Wealth Level, Legend Points, shapeshifted).
- **Incoming-attack conditions** are checked when an attack against the character is resolved, so use them on a defense. The chat card names what changed: *−3 Guard (Fire Vulnerability)*.
- **Chosen when applied.** A condition that names something (a damage type, a defense, a bane, a boon, a feat…) can be set to *Chosen when applied*: whoever puts the effect on a character — taking the feat, applying the bane or boon — picks it then, in the same dialog as the *Ask the user…* subjects. Until it is picked, the row does nothing. Change the pick later with the effect's choose button on the Effects tab or in the Effects Panel.
- **A vulnerability feat.** Make a feat (tick *May be taken more than once* on its Details tab, edit mode, if it can be taken for several types). On its Effects tab add an effect with an **All Defenses** row, Penalty 3, *only while the attack's damage type is Chosen when applied*. A player taking the feat picks the damage type, the feat is named after it (*Vulnerability — Fire*), and only attacks of that type are affected.
- **Effects that grow with a feat's tier.** On a feat's effect, the rows' column is **Tier**: give a row Tier 1, Tier 2, and so on, and it applies once the feat is at that tier (Tier 0 always applies). Leave the effect's **Starting Tier** at 0 and it follows the feat. *Example:* All Defenses Bonus 1 at Tier 1, Bonus 2 at Tier 2, Bonus 3 at Tier 3 gives +1 / +2 / +3 as the feat is raised.

### Live Auras

When the Aura boon is granted, it configures what the bearer **radiates** — another boon (a *boon aura*) or a bane attack (a *bane aura*) — and a radius. From then on the aura is fully automatic:

- **The ring.** Every client sees a circle drawn around the bearer's token — green for a boon aura, red for a bane aura. It measures edge-to-edge: a creature whose nearest edge is within the radius is inside, exactly matching what the drawn circle encloses. The ring follows the token as it moves.
- **Boon aura** (allies, and the bearer itself): a friendly creature that **ends its turn inside** the aura automatically gains the radiated boon — no roll, no clicking. The moment it leaves the area (any movement, on anyone's turn), the granted boon is removed. Merely walking through or standing inside mid-turn grants nothing; the SRD trigger is *ending your turn* there.
- **Bane aura** (everyone except the bearer): a creature suffers an automatic **bane attack** when it **moves into** the area, and again when it **ends its turn** inside — but at most **once per round** per creature. Passing through during a drag doesn't count; what matters is where the move lands. The attack posts a normal bane-attack card (with apply buttons and the on-a-miss options bar), rolled with the aura's configured attacking attribute.
- **Ending it.** Delete the Aura condition from the bearer (dropping sustain, Nullify, etc.) and everything it granted disappears from every ally immediately.
- **Who runs it:** all of this executes once, on the GM's client — players just see the results. Multiple auras coexist fine; each tracks its own membership.

## 8. Areas & templates

Area actions attach a **drag-to-place handle** to their chat card. Drop it on the scene to enter an interactive preview: the shape follows your cursor, **mouse wheel rotates** it, cones can alternate facing with a keybinding, and it **snaps to grid corners**. Click to commit — the area is placed as a Foundry **Region**.

**Lines** follow the SRD chaining rule: each line is a separate **5'×10'×10'** segment (two squares). Dropping a multi-line attack places them **one at a time** — move the ghost, **wheel to rotate in 45° steps** (vertical → `\` diagonal → horizontal → `/` diagonal; a diagonal covers two squares meeting corner-to-corner), click to commit, then chain the next segment from the placed ones. Every additional line must **touch a corner** of an already-placed line (diagonal corner-to-corner counts) and may not overlap one; the ghost turns **red** on an illegal spot and an illegal click is rejected. Cancelling mid-chain (Esc / right-click) keeps the lines already placed. All segments commit as a single Region.

With **Auto-Target Area** enabled (Settings), committing a template prompts *Friends / Foes / All* and targets the covered tokens for you — ready for the action roll.

### Hidden effects

An effect's sheet (Details tab) has a **Hidden** tick box, for the GM. A hidden effect still applies, but only the GM sees it: its icon on the token and in the Effects Panel, and its row on the sheet's Effects tab, are not there for the players. Ticking it opens a **Shown To** row with a tick box per player: the ticked players see the effect as well. The GM's own view marks a hidden effect with a *Hidden* tag (sheet) and a crossed-eye badge (Effects Panel).

Set it on the effect of a bane, a boon or an Effect item and it comes along every time that is applied.

## 9. The Effects Panel

A floating column of icons in the top-right of the canvas shows every active condition/effect on your selected token (or assigned character): hover for a description card and its mechanical changes, click to step a stacking condition's level, right-click to remove. Toggle it per-user in Settings ("Show Effects Panel").

![Effects Panel hover card](docs/images/effects-panel.png)
*Hovering an icon shows the effect's power level, active mechanical changes, description, and quick controls (step level, pause, edit, remove).*

## 10. Combat

- **Initiative** is 1d20 (Agility-based advantage per your build; roll from the sheet or tracker).
- **Turn start:** with *Auto-Roll Turn Effects* on, the combatant's Regeneration healing and Persistent Damage rolls post automatically with apply buttons.
- **Defending:** any attack card's **Interrupt?** lets a defender roll defense as an interrupt.
- **Lethal damage** reduces **max HP** and can only be healed by resting (or Extraordinary Healing). At lethal ≥ max HP you fall unconscious. Attacks made with **Lethal Strike** deal part of their damage as lethal.

  ![Heal Lethal dialog and a stacked Fatigued condition](docs/images/heal-lethal-rest.png)
  *The Rest dialog computes the healing from Fortitude, rest days, and an attendant's score — and shows the Fatigued level it will relieve. Behind it, the Effects Panel card for a level-2 Fatigued stack.*
- **Death's door:** with **Deathless Trance**, damage can push HP negative during a Battle Trance instead of stopping at 0 — with a collapse warning when the trance ends.

### Taking an attack from the sheet

*For tables that use Foundry mostly to show the map* — the GM rolls attacks at the table or in another tool, and nobody targets tokens or uses the attack chat cards. You can still keep everyone's HP right without doing the maths by hand.

1. When an attack comes in, click the **number** of the defense it targets (Guard, Toughness or Resolve) on your sheet. On NPC, boss and mount sheets, where the number is a box you can type in, click the **crosshairs** beside it instead.
2. Type the attack roll's **total**. Pick a **damage type** if the attack has one, so your resistances count (optional).
3. The dialog shows the result as you type:
   - **Miss** if the roll is lower than your defense.
   - **Hit** if it meets or beats it: the damage is the roll minus your defense, and a hit **always deals at least 3 damage**, even on an exact tie. Example: Guard 15, attack 22 → 7 damage; attack 16 → 3 damage (the minimum); attack 14 → miss.
   - Your HP before and after.
4. Click **Apply Damage**. Your HP goes down and a chat message says how much, with an **Undo** button in case of a mistake.

The dialog counts the same things an attack card does: effects that change the defense only against some damage types, Energy / Damage Resistance and the Resistance boon, and a vehicle's Immune defenses. Banes and Lethal Strike are not handled here: apply banes from the Token HUD, and lethal damage with the − / + next to HP.

## 11. GM tools & settings

**Settings** are under the gear icon → **Configure Settings** → **Tomucato's Open Legend RPG System**. *Per user* settings are each player's own choice; *world* settings are set by the GM for the whole table.

**Your own display (per user)**

| Setting | Default | What it does |
|---|---|---|
| Show Effects Panel | On | Shows the column of active bane, boon and effect icons at the top right of the canvas, for the selected token (or your assigned character). Turn it off to hide the panel. |
| Dark Theme | Off | Gives the system's sheets, dialogs and chat cards a dark color scheme. It looks best with Foundry's own dark interface theme. |
| Sheet Actions | Floating button | Where a sheet shows its quick actions (Transform, Resist, Rest, Hospitaler, Battle Trance, Reckless Attack, Companion). **Floating button**: a round button in the sheet's bottom-right corner that fans them out as icons when clicked. **Actions section**: a collapsible panel of labelled tiles under Defenses. Open sheets switch at once. |

**Rules automation (world, GM only)**

| Setting | Default | What it does |
|---|---|---|
| Auto-Target Area | On (off in worlds made before it became the default) | When you place an area template, asks whether to target the tokens it covers: **Friends**, **Foes** or **All**. Only the player who placed it is asked. |
| Adjust Targeting in the Roll Dialog | On | The roll dialog lets you change the targeting (single, multiple or area, and how many), and the multi-target disadvantage is worked out again as you change it, after the Multi-Target Specialist reductions. Off: the dialog shows the action's own targeting as a fixed row. |
| Auto-Roll Turn Effects | On | At the start of a combatant's turn, rolls its Regeneration healing and Persistent Damage dice automatically, with the usual apply buttons. Off: use the manual roll buttons on the conditions. |
| Persistent Item Boon Automation | On | At the start of a wielder's turn, grants the boon chosen on an equipped item's **Persistent** property, at the item's power level (a stronger copy of the same boon is not replaced). Each item also has its own on/off toggle. |
| Provoked Bane Automation | On | Applying Provoked asks who provoked the target. The target's attacks that don't include that creature as a target get the bane's disadvantage (power level − 3). Off: Provoked is only a descriptive condition. |
| Miss Options in Combat | On | When a player's attack misses, the chat card offers the GM and the player one choice each: deal 3 damage, inflict a bane of power level 3 or less, or move 10' without provoking. Off: a miss is just a miss. Each actor can override this under **Configure OPL** in its sheet header's menu; NPCs and bosses are off unless set to On. |

**Items and data (world, GM only)**

| Setting | Default | What it does |
|---|---|---|
| Show All Damage Types | Off | A damaging action's Damage Type picker offers every damage type, not only the ones grouped under the action's attribute. |
| Delete Consumed Items | On | Using a Consumable item (its **Consume** button) deletes it afterwards. Off: the item is kept. |
| Expend Used Expendable Items | On | Using an Expendable item from the inventory lowers its quantity by one, and the last one is deleted. Off: the item is kept. |
| Create New Items as Private | Off | New world items (feats, banes, boons, perks, flaws, weapons, armor, gear) start with **Private** ticked, which hides them from the system's pickers. Each item's Private box can still be changed on its sheet. |
| Keep System Macros Up To Date | On | When the world loads, macros imported from the system's Macros compendium (in the Macro directory or on a hotbar) are updated to the current version. Turn it off if you edit those macros yourself, because an edited copy is overwritten. |

**Setting menus (buttons in the same list)**

| Menu | Who | What it does |
|---|---|---|
| Damage Types → *Configure Damage Types* | GM | Lists the built-in damage types for each attribute and lets you add your own. Custom types appear everywhere damage types are picked. |
| Feat Prerequisites → *Review Feat Prerequisites* | GM | Lists the world's feats whose prerequisites were saved before and/or grouping existed and now read differently, so you can check and edit them. It also opens once by itself after the update if any exist. |
| Summoned Monsters Folder → *Change Folder* | Everyone | Picks the Actors folder holding the minions you can assign to a Summon Creature action. Each user has their own; a GM can set it for each user. |
| Shapeshift & Polymorph Forms Folder → *Choose Forms Folder* | Everyone | Picks the Actors folder holding the NPC and character sheets you can turn into with Shapeshift, or turn a target into with Polymorph. Each user has their own; a GM can set it for each user. |

**Key binding:** *Flip Cone Side* (default **F**, change it under **Configure Controls**). While placing a frontal cone, it flips which side the widening squares are added to first.

**The Effects compendium** (GM utility effects — drop on tokens):

- **Detection Aura (Holy/Unholy/Life/Death/Magic)** — invisible-to-players markers that make a token radiate a phenomenon. The GM sees a colored glow; players see it only while bearing a matching Detection boon. The marker is a [hidden effect](#hidden-effects): its icon shows to the GM only.
- **Nullify Boon Cancelation** — applied automatically by Nullify; blocks re-granting the canceled boon for 1 minute.
- **Restoration Fatigue Immunity** — applied automatically when Restoration reduces Fatigued; blocks further Restoration-vs-Fatigued until you remove it (24h in-world).

| | |
|---|---|
| ![The Effects compendium](docs/images/effects-compendium.png) | ![Detection Aura glow on a token](docs/images/detection-aura-glow.png) |
| *The Effects compendium — drag a marker onto a token.* | *The glow a Detection Aura adds — visible to the GM and to players bearing a matching Detection boon.* |

**Compendiums** also include: Banes, Boons, Feats, GM Feats (GM only — see section 13), Perks, Flaws, Weapons, Armor, Extraordinary Items, and Macros (below).

### The Macros compendium

Ready-made tools — open the **Macros** compendium and run them directly, or drag them to the hotbar:

- **Asset Browser** — a six-tab browser (Banes, Boons, Feats, Perks, Flaws, Items) over the system compendiums, with per-tab filters. Click a row to open its sheet; drag it onto an actor sheet or the canvas.
- **Apply Bane / Boon** — pick any bane or boon from one grouped list, choose its power level (the options adapt to the picked entry) and Potent for banes, then apply it to **all targeted or all selected tokens** in one go. Runs the full automation pipeline — special boons still ask their questions (Detection's phenomenon, Invisible's viewer list…), instantaneous ones resolve immediately.
- **Resist All (Group)** — every chosen token rolls to shake off **every bane on it**, unprompted: 1d20 per bane, 10+ removes it, with Resilient advantage and Potent disadvantage applied per creature (Fatigued excluded, as always). One combined chat summary shows all the rolls.
- **Rest All (Group)** — rest the whole party at once: one prompt for days of rest + an optional attendant score, then each creature heals lethal damage at its own Fortitude rate and recovers one Fatigued level per day rested. One combined summary.
- **Deal Damage (Regular + Lethal)** — prompt for regular and/or lethal damage (and a type) and apply both to every targeted token.

Both group macros open with an **"Apply to: targeted / selected"** choice showing live token counts — so you can sweep a whole battlefield selection or just your target reticles.

## 12. Companions, minions, and alternate forms

- **Companion feat** → a **Companion** button (paw icon) appears in the action menu; it creates and links a separate Companion actor with tier-derived attribute/feat budgets shown on its sheet, and opens that sheet right away.
- **Dropping a companion on a sheet** does the same the other way round: drag a Companion actor from the Actors sidebar (or a compendium) onto a **character, NPC, boss or mount** sheet and that actor gains a Companion feat for it, at the companion's own tier. The feat's row names the companion and shows any feat points granted to it (Tier 3) after its cost; those come out of a character's feat budget. A companion that is already someone else's is moved after a confirmation. On a mount, drop it anywhere but a pilot seat.
- **Removing a Companion feat** asks whether to **also delete the companion**. Keep it and it stays in the Actors sidebar exactly as it is, unlinked, ready to be dropped on a sheet again. (Only a GM can delete an actor, so players see the delete option greyed out.)
- **Minions** are quick-build foes: set Power Level, get fixed HP/defenses.
- **Alternate Form feat** (e.g. werewolf): the sheet grows a **form tab bar** (on **characters and NPCs**). Each form is its own linked actor; switching **transforms the token in place** and carries current damage over. Clicking a form's tab only shows that form so you can build it; the **Transform** button is what changes form, and it gives the token the form's token image and name (the token gets its own name back on the Main form). While an alternate form is shown, the sheet's **Name** box is that form's own name, and Level, Wealth Level, XP and Legend Points are left out (those are the character's, set on the Main form). The form's **Form Tier** picker and its token image, with **Apply to token**, share the bar under the form tabs. The **gear** at the end of that bar sets the form's own token size, image fit mode, anchor, scale, mirroring and opacity, which the token takes along with the image and name. The **arrow** at the end of the form tabs hides that bar and shows it again (your own choice, remembered for every sheet). Each form has its own attributes, feats, actions, perks and flaws; inventory is shared. An NPC's max HP and defenses are typed in, so each of its forms has its own: the fields set them for the form shown. Budget advisories are derived from your tier.

## 13. Automated feats reference

These feats work on their own once on your sheet — no manual bookkeeping:

| Feat | Automation |
|---|---|
| Alternate Form | Form tabs on the sheet; **Transform** swaps attributes, feats, actions, perks, flaws and the token — see [Alternate forms](#12-companions-minions-and-alternate-forms). |
| Armor Mastery | +tier Guard in armor; Tier 2: −5' armor-penalty relief, Fortitude prereq −tier. |
| Attack Specialization | Advantage = tier on matching damaging attacks (weapon type or damage type). |
| Attribute Substitution | Dependent attribute reads as the primary for stats (and rolls at Tier 2). **Multi-take:** link several attribute pairs (one feat each) — the same primary may feed more than one dependent. |
| Bane Focus | Advantage 2 on attacks inflicting the focused bane; margin-rider threshold 10 → 5 for it. |
| Battle Trance | Toggle: advantage 1 on attacks, Toughness/Resolve +3, Guard armor floor 3. |
| Battlefield Punisher | A ≥10 retribution offers a "Punish" button afflicting your chosen bane. |
| Battlefield Retribution | A winning Defend interrupt deals the roll difference back to the attacker. |
| Boon Access | Invoke the chosen boon at its bought level via an item-style invocation. |
| Boon Focus | Single-target auto-success; multi-target advantage 2/3/4+ by tier. |
| Climbing | Derived climb speed shown on the sheet. |
| Companion | Creates and links a Companion actor with tier-based budgets — see [Companions](#12-companions-minions-and-alternate-forms). |
| Craft Mundane Item / Knowledge | Pick a craft or a sphere of knowledge from suggestions (or type your own); each copy is listed by its pick. |
| Defensive Mastery / Reflexes | Better Defensive-weapon values / advantage per tier on defend rolls. |
| Destructive / Deathless Trance | While in trance: dice explode a step earlier / HP can go negative. |
| Energy Resistance | Matching energy attacks resolve vs. +3/6/9 defense (tier 4: immune). |
| Extraordinary Defense | +1 to all three defenses per tier. |
| Extraordinary Focus | The chosen extraordinary attribute counts one higher for action-roll dice. |
| Extraordinary Healing | Unlocks the *Extraordinary Healing* option on the Heal boon. |
| Fleet of Foot | +5' Speed per tier. |
| Flying / Swimming | Derived fly / swim speed equal to your Speed, shown on the sheet. |
| Hospitaler | Sheet action: grant allies an immediate advantage-1 resist roll. |
| Indomitable Resolve | +1 Resolve per tier. |
| Inspiring Champion | Margin-10 hits surface an ally-healing roll (dice by tier). |
| Lethal Strike / Death Blow | Damage splits into lethal; Death Blow riders offered on the card. |
| Lightning Reflexes | Advantage = tier on initiative rolls. |
| Longshot | Doubles the range of attacks with the chosen weapon or attack type. |
| Martial Focus | Attribute counts one higher for attack dice with the chosen weapon and attribute; every other attack suffers disadvantage 1. |
| Multi-Bane Specialist | One attack applies your chosen bane pair (each resisted separately). |
| Multi-Target Attack/Boon Specialist | Reduces multi-target (and Summon) disadvantage by tier. |
| Multi-Target Boon Expert | Fully-offset multi-boon invocations with Boon Focus auto-succeed. |
| Natural Defense | +tier Guard and Toughness while not wearing armor. |
| Overpowering Strike / Crushing Blow | Forceful-weapon hits offer 5' push (and Knockdown) buttons. |
| Potent Bane | The chosen bane is always invoked as Potent (resisted at disadvantage 1). |
| Reckless Attack | Sheet action: advantage now, vulnerable until next turn (self-card). |
| Resilient | Advantage 1 on all resist rolls (offsets Potent). |
| Skill Specialization | Advantage = tier on plain rolls with the chosen attribute (not attacks, invocations, initiative or defend). |
| Superior Concentration | Sustain one extra boon per tier with a single Sustain action. |
| Sworn Enemy | Roll-dialog toggle: advantage = tier on mental rolls about the named group. |
| Tough as Nails | +5 max HP per tier. |
| Two Weapon Brute | Dual-wield grip bonuses on the roll dialog. |
| Two Weapon Defense | +1 Guard while wielding a specialized weapon in each hand. |
| Vicious Strike | Natural 20 → explosion re-rolls made with advantage. |
| Well-Rounded | Advantage 1 on out-of-combat rolls with an attribute of 2 or less (not invocations). |

**GM feats.** The **GM Feats** compendium holds feats available only to GMs. Players do not see it; a GM also finds its feats at the end of a sheet's **+ Add a feat…** list, under a *GM Feats* heading. They cost no feat points, and each can be taken again for another bane or damage type.

| GM feat | Automation |
|---|---|
| Superior Bane Focus | Advantage 3 on attacks inflicting the chosen bane; a damaging attack that deals any damage shows a button named after the bane (e.g. **Blinded (PL 5)**) on each damaged target's row of the attack card — click it to inflict the bane, whatever the margin and without a roll against the bane's defense. The bane is also first, and preselected, in the **+ Bane** picker. The attribute used for the attack does not limit it: the bane is applied at the highest power level the creature's best invoking attribute reaches. |
| Bane Resistance | Tier 1: attacks inflicting the chosen bane resolve vs. +5 defense. Tier 2: immune — the bane cannot be applied by any means. |
| Damage Resistance | Choose Precise or Forceful: matching (Precision / Force) attacks resolve vs. +3/6/9 defense (tier 4: immune). |

## 14. Parties and encounters

Two actor types group other actors instead of being a creature themselves. Create them like any actor: **Actors sidebar → Create Actor → Party** or **Encounter**. Both show the actors as they are right now, so there is nothing to keep in sync, and removing someone from one never deletes the actor.

### The Party sheet

Every player can open a new party's sheet; the GM fills it.

**Setting it up (GM)**

1. Create a **Party** actor and open it.
2. On the **Overview** tab, drop characters, NPCs, bosses, companions or minions into the slots. To reorder them, drag a member and drop it on another's slot.
3. On the **Hangar / Stable** tab, drop the party's mounts and vehicles.
4. Open the **⋮** menu of the sheet's header → **Configure OPL** to decide what players see and who may use the stash (below).

**The tabs**

| Tab | What it shows |
|---|---|
| **Overview** | Each member's HP and lethal damage, defenses, attributes above 0, and active banes and boons with their level. |
| **Stash** | Left: what each member carries against their limits (click a card to list the items), their wealth level, and the group's **average wealth level**. Right: the shared items, with a search box. |
| **Hangar / Stable** | Each mount's or vehicle's HP, damage level and threshold, defenses, speed, wealth level, attributes, banes and boons, and pilots. |

**Sharing items**

- **Take** moves a stash item to your own character; **Give** moves it to any party member. A stack asks how many.
- **Drag and drop** does the same: drop a character's item on the stash to share it, or a stash item on a member's card or on a character's sheet to hand it over.
- The GM can also drop items from the Items directory or a compendium on the stash; those are copied in.

**Tokens**

- **One member:** drag their image from the sheet onto the map. Players can do this for the characters they own, even without Foundry's permission to create tokens.
- **The whole group:** drag the party itself from the Actors sidebar onto the map and travel with that single token. When a fight starts, right-click it and click **Unload** (the group of people icon): the members appear around it, in the nearest free spaces on the same side of the walls. Anyone who already has a token on the scene stays where they are.
- Tokens placed this way are linked to their actor, so the sheet shows the damage they take.
- Banes, boons and effects go on the members, not on the party's token.

**Configure OPL (GM)**

- **What players see of the others:** name and image, hit points, defenses, attributes, banes and boons, carried items and wealth level, mounts and vehicles. You always see everything, and players always see their own characters in full.
- **Shared stash:** for each player, whether they may **Take**, **Give** and **Put in**. Until you change it, a player who owns a member may do all three.

> A GM has to be logged in for players to move stash items or place tokens: the GM's Foundry does it for them.

### Planning an Encounter

Only the GM sees a new encounter.

1. Create an **Encounter** actor and open it.
2. Under **Compared with**, drop your **party** on the sheet: its members' levels are added up, and follow them as they level up. No party actor? Switch to **Fixed level** and type the heroes' levels added up (20 for four heroes of level 5).
3. Under **Enemies**, drop NPCs, bosses, characters or companions. Set how many there are with **− / +**, or drop the same NPC again.
4. Read the **Difficulty**. The encounter is named after the budget its total is nearest to, and each budget shows how many levels are left or over:

| Budget | Enemies' total level |
|---|---|
| **Easy** | Half the party's total level |
| **Moderate** | Equal to the party's total level |
| **Hard** | Twice the party's total level |

**What each enemy is worth**

| Enemy | Worth | Example at level 6 |
|---|---|---|
| NPC, character or companion | Its level | 6 |
| Boss | 4 × its level | 24 |
| Minion | A third of its level | 2 (three minions for one NPC) |

*Example: four heroes of level 5 have a total level of 20. Two level 6 NPCs (12) and three level 6 minions (6) make 18: a Moderate fight, with 2 levels left.*

**Minions:** tick **Minion** on a row instead of dropping a Minion actor, which has a power level and no level. Their current HP drops to a quarter, rounded up (an NPC with 22 HP gives minions with 6). This changes only the tokens, never the NPC in the sidebar, so the same NPC can be a minion in one row and a full enemy in another. Tokens already on the map change too.

**Onto the map**

- **One at a time:** drag an enemy's image from the sheet onto the map, up to the row's number.
- **All at once:** drag the **encounter itself** from the Actors sidebar onto the map. It places every enemy that is not there yet, in the nearest free spaces on the same side of the walls.
- Hold **Alt** while dropping to place them hidden, ready for an ambush.
- Each row then lists the HP of its tokens on the scene, so you can follow the fight from the sheet.

## 15. Handy habits

- **Drag to hotbar:** attribute rolls, actions, Resist, Hospitaler, Battle Trance, and bane/boon chips all become macros.
- **Target first:** select your targets *before* rolling (or fix it after with **Change targets**).
- **Hover the ⓘ:** every derived stat explains itself.
- **Let the card drive:** after a roll, everything applicable — damage, banes, boons, defends, miss options, riders — is a button on the chat card. If you're clicking through sheets mid-combat, there's probably a button you missed.
