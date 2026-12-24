# Changelog

All notable changes to this system are documented in this file.

## [1.5.0] - 2026-12-24

### Overview

- **Party sheet**: a new actor type that shows the whole group at a glance, holds a shared stash, and keeps the party's mounts and vehicles.
- **Encounter sheet**: a new actor type for the GM that weighs a list of enemies against the party and shows whether the fight is easy, moderate or hard.
- **Companions**: adding the Companion feat opens the new companion's sheet.

---

### Added

#### Party

A new actor type, **Party** (Create Actor → Party). Every player can open a new party's sheet; the GM fills it. It has three tabs.
- **Overview**: drop characters, NPCs, bosses, companions or minions into the slots. Each one shows its token image, name, HP (and lethal damage), defenses, the attributes above 0, and its ongoing banes and boons with their level. The sheet follows the actors as they change. Drop a member on another's slot to reorder them.
  - A member's owner **drags the image onto the map** to place the token, even without Foundry's permission to create tokens (a GM must be logged in then).
- **Stash**: on the left, what each member carries (items, heavy, bulky against their limits; click a card to list the items), their wealth level, and the group's **average wealth level**. On the right, the shared items, with a search box.
  - **Take** moves an item to your own character; **Give** moves it to any party member. A stack asks how many.
  - **Drag and drop** works too: a character's item dropped on the stash is moved into it, a stash item dropped on a member's card or on a character's sheet is moved there. Items from the Items directory or a compendium are copied in by the party's owner.
- **Hangar / Stable**: the party's mounts and vehicles, with HP, damage level and threshold, defenses, speed, wealth level, attributes, banes and boons, and pilots. A mount dropped from a compendium is imported into the world.
- **Configure OPL** (the ⋮ menu of the party's sheet, GM only) decides:
  - what players see of the members that are not theirs: name and image, hit points, defenses, attributes, banes and boons, carried items and wealth level, mounts and vehicles. The GM sees everything, and players always see their own characters in full.
  - which players may take items from the stash, give them, and put them in. Until changed, that is every player who owns a member.
- **Default image**: a new party and its token start with their own icon, a medallion with a wizard, a knight and a soldier with a rifle.
- **Token**: the party has a token of its own. Its HUD has an **Unload** button (in place of the banes and boons, which a party cannot have) that puts the members' tokens on the map around it, in the nearest free spaces on the same side of the walls. Members who already have a token on the scene are left where they are.
- Tokens placed from a party are **linked** to their actor, NPCs included, so that the sheet shows the damage they take.
- Players move items and place tokens through the GM's client, so a GM has to be logged in for that.
- A party's token stands for its members and is no creature of its own: auras, area targeting and the list of defenders skip it, and banes, boons and effects go on the members.

#### Encounter

A new actor type, **Encounter** (Create Actor → Encounter), plans a combat by the Encounter Difficulty table of the rules. Only the GM sees a new one.
- **Compared with**: drop a **party** on the sheet to use the sum of its members' levels, which follows them as they level up, or switch to **Fixed level** and type a total. Minions in the party have no level and do not count.
- **Difficulty**: the enemies' total level against the **Easy** (× 0.5), **Moderate** (× 1) and **Hard** (× 2) budgets, with how many levels are left or over for each. The encounter is named after the budget it is nearest to; beyond Hard, the sheet says by how much.
- **Enemies**: drop NPCs, bosses, characters or companions. Each row shows the same stats as the party sheet (token image, HP, defenses, attributes above 0, banes and boons), how many there are, and what they are worth in levels. A **boss** counts for 4 times its level. Drop a row on another one to reorder them.
- **Minions**: tick **Minion** on a row and each of its creatures counts for a third of its level (three minions for one NPC), and its current HP drops to a quarter, rounded up. This is done on the tokens, not on the actor in the sidebar, so the same NPC can be a minion in one row and a full enemy in another. Tokens already on a map change too, and get their full HP back when you untick the box, unless they were wounded below it.
- **Tokens**: **drag the image onto the map** to place one token at a time, up to the row's number. Drag the **encounter itself** from the Actors sidebar onto the map to place all that are missing, in the nearest free spaces on the same side of the walls. Hold Alt to place them hidden. The row then lists the HP of each token on the scene.

#### Companions

- Adding the **Companion** feat to a character **opens the new companion's sheet** right away, ready to be filled in.

## [1.4.0] - 2026-12-24

### Overview

- **Take an attack from the sheet**: click a defense, enter the attack roll, and apply the damage without the attack card.
- **Extraordinary items on actions**: the Weapon box is now Item, and an action can roll an item's attribute, bane or boon. You decide between the item's score and your own.
- **Weapon choices** of feats list the weapons of the Items directory too.
- **On Roll macros** can run only on success, and receive the targets that were hit.
- **Auto-Target Area** is on by default in new worlds.
- **Powerful** applies by itself, without a box to pick the item in.
- **Martial Focus**: every attack made without the focus suffers its disadvantage, an item's bane included.
- **Description boxes** have a border and grow to fit their text.

---

### Added

#### Take an attack from the sheet

For tables that use Foundry mostly to show the map, a defense on any sheet can take an attack without the attack card.
- **Where**: click the number of Guard, Toughness or Resolve on a character or minion sheet. On NPC, boss and mount sheets, where the number is an editable box, click the crosshairs beside it.
- **The dialog** asks for the attack roll's total and, optionally, its damage type, and shows hit or miss as you type. A hit deals the roll minus the defense, **at least 3 damage**. It also shows the HP before and after.
- **What it counts**: the defense the sheet shows (an NPC's or boss's armor and feat bonuses included), effects that change a defense only against some damage types, Energy / Damage Resistance and the Resistance boon (a defense bonus or immunity), and a vehicle's Immune defenses.
- **Apply Damage** lowers HP the same way the attack card's Apply button does: a chat message with an Undo button, and a mount takes damage levels.

#### Extraordinary items on actions

An action's **Weapon** box is now **Item**: besides weapons, it lists the character's extraordinary items, so an action can be rolled with what an item grants. It is a searchable box, with weapons and extraordinary items under their own headings, each item showing what it grants ("Staff of Fire — Energy 5").
- **What each action lists**:
  - **Damaging**: weapons, and items that grant an attribute.
  - **Bane**: those, and items that grant a bane.
  - **Boon**: items that grant an attribute or a boon. Plain weapons are left out, they change nothing on a boon.
  - **Interrupt**: Defensive weapons (Defend only), and items that grant an attribute.
- **An item's attribute**: picking an item that grants an attribute lets the action roll **the item's score** instead of the character's own (Staff of Fire, Energy 5: 1d20 + 2d6, whatever your Energy). The Attribute box then offers only what the item grants; a weapon keeps the whole list, with the granted attribute marked, so it can still be swung with Might or Agility. The score rolled also decides which banes and boons the action can invoke, and its non-physical range.
- **Roll with: you decide which score**: under the Item box, a searchable **Roll with** box offers the item's score and your own, whatever the difference between them. Until you decide, it is the higher of the two. Your own score gains **advantage 1** when it is one or two above the item's, and the box says so. Picking another item clears the decision.
- **Extraordinary Focus and Martial Focus** raise your own attribute, so neither adds to a roll made at the item's score. Martial Focus's disadvantage 1 still applies to every attack made without the focus, whatever item it is made with.
- **Unfailing**: rolling an attribute at the score of an Unfailing item counts as using that item, so its Unfailing applies to the roll.
- **An item's bane or boon**: picking an item that grants a bane (on a bane action) or a boon (on a boon action) lists what it grants, and choosing one rolls **its listed level as the attribute dice**: Blinded 5 rolls 1d20 + 2d6, Blinded 6 rolls 1d20 + 2d8. An item that grants nothing else has its first bane or boon chosen for you. The attribute plays no part in such a roll, so the sheet stops naming it: the picker's heading reads "Boon (New Weapon, level 3) — Bolster: max PL 3", the hint gives the dice the level rolls, and the non-physical range follows the level too ("25 ft (New Weapon, level 3)").
- **Where it shows**: the roll dialog and the chat card name the item and the score ("Energy 5 (Staff of Fire)"), as do the character sheet's action list and the Interrupt dialog on an attack card.
- A weapon or armor grants only **while equipped**; the sheet says so when the picked one is not.
- Actions made before this change keep working: one that invokes an item's bane or boon shows that item as picked.

#### Your own weapons in weapon choices

The weapon choice of **Attack Specialization**, **Longshot** and **Martial Focus** (and the focus suggestions of **Extraordinary Focus**) listed only the system's Weapons compendium. They now also list the weapons of the **Items directory**, as the bane and boon pickers do: yours, and those the GM shares with you.
- Weapons are offered **one per Base Type**. A world weapon whose base type is new ("Chakram") is a new choice; one whose base type matches a system weapon ("Elven Blade", base type Longsword) is not listed again, it already counts as Longsword.
- A weapon marked **Private** is left out, as private banes and boons are.

#### On Roll Macro: run only on success

- The On Roll Macro section of a damaging, bane or boon action has a new **"Run only on success"** checkbox, off by default.
  - **Damaging and bane attacks:** the macro runs only if the attack hits at least one target. Without a target there is no hit, so it does not run.
  - **Boons:** the macro runs only if the roll reaches the Challenge Rating of at least one of the boon's power levels, with or without a target. A boon that succeeds without a roll (Boon Focus, Reliable) counts as a success.

#### On Roll Macro: the targets that were hit

- An On Roll macro now receives **`hitTargets`**: only the tokens the roll succeeded on, so the macro does not have to filter `results` itself. For an attack these are the targets it hit; for a successful boon, every target. It is empty when nothing was hit or nothing was targeted.

### Changed

#### Auto-Target Area on by default

- The **"Auto-Target Area"** setting is now on in new worlds. Existing worlds keep what they had: a world where it was never changed stays off, and the GM can turn it on in the system settings.

#### Description boxes

- Rich-text fields (Description, Notes and the like) now have a **border in the light and dark themes**, with room on the right so the text never runs under the edit button.
- The **edit button** is purple with a gold edge, like the sheet header, instead of black.
- The box grows to fit its text instead of cutting off the last lines.

#### Banes and boons from items

- **Powerful** is applied by itself: the **Powerful Item** box ("Invoke with item") is gone from bane and boon actions. The advantage is added whenever the action invokes with a Powerful item, that is when it invokes a bane or boon the item grants, or rolls an attribute the item grants. The Item box shows "(Powerful 1)" beside such an item, and the sheet says when the advantage applies. A choice stored by the old box is no longer read: an action that named a Powerful item it does not otherwise use loses that advantage until the item is picked in the Item box.
- With an item picked on a bane or boon action, the bane / boon list shows only **that item's** grants beside the attribute's own, instead of every item's. With no item picked every item's are still listed, and choosing one picks its item.
- Changing the item clears a bane or boon that came from the previous one.

### Fixed

- **Action attribute lost after picking an item's bane or boon**: editing anything on an action while it invoked an item's bane or boon (or a Boon Access boon) saved the item's name into the action's attribute. Going back to an attribute bane or boon then showed "New Weapon,agility 0" and listed nothing. The attribute is kept as it was, and actions already saved this way are read correctly and repaired on their next change.
- **Martial Focus**: an attack that inflicted a bane an item grants escaped the feat's disadvantage 1. Every attack (damaging or bane) made without the chosen weapon and attribute now suffers it. A bane the chosen weapon itself grants uses no attribute, so it counts as made with the focus. Boons, interrupts and regular rolls never suffer it.
- **Item banes and boons**: when an item supplies the dice (its bane's or boon's level, or its attribute score), the roll no longer gains advantage 1 from a *different* item. That advantage is only for rolling your own score. Example: a ring of Energy 5 gives advantage 1 when you roll your own Energy 6, but not when you use a staff's Blinded 5.
- **Dark theme**: description text pasted from elsewhere often carried its own black colour and could not be read on the dark background. Editor text now always follows the theme's text colour.
- **Extraordinary Attributes** (the section under a sheet's attributes that lists what active extraordinary items grant): the row was cut off after the attribute's name ("Agility ..."), hiding the **Item N** score and the **Adv 1** tag. Both show again.
- **Powerful's description** on the item sheet said it adds to damage. It now says what the property does: advantage equal to its rank on a roll to invoke a bane or boon with the item.


---

## [1.3.1] - 2026-12-18

### Overview

- **Token HUD** applies banes and boons: a searchable icon grid replaces Foundry's status conditions, and one dialog asks for everything a bane or boon needs.
- **Polymorph actions** can assign the form to offer first, like Shapeshift actions.
- **Shapeshift & Polymorph Forms Folder**: the settings menu is renamed, since both take their forms from it.
- **On Roll macros** receive the rolling character's token.
- **Active Effects** gain the All Defenses subject and "Only while" conditions on every row.
- **Conditions chosen when applied**: a condition can leave what it names to whoever puts the effect on a character.
- **Feats** say Tier for their effects' levels, and can be marked as taken more than once.
- **Roll dialog** names the effect each advantage / disadvantage comes from.
- **Speed** rounds down to the nearest 5'.

---

### Added

#### Token HUD: Banes and Boons

The "Assign Status Effects" button of the Token HUD (right-click a token) now offers the banes and boons of Open Legend instead of Foundry's own status conditions (Dead, Asleep, Prone…), which this system does not use. The button is now called "Assign Banes & Boons".

**The panel**
- **What it lists**: it lists every bane, then every boon, each with its icon and name, four to a row: those of the system compendiums and the world's own that are not marked Private (a world item replaces the compendium entry of the same name).
- **Search**: a search box above the list narrows it down as you type; Enter takes the first one left, Escape empties the box. The cursor is in the box as soon as the panel opens.
- **Carried ones lit**: a bane or boon the token carries is lit and shows the level it is at (its power level, or its stack level for Fatigued).
- **Clicking** one the token does not carry opens its dialog (below). Clicking one it carries takes it off again, as in Foundry's own palette, unless applying it again does something: Fatigued goes up a level, Invisible and Concealment change who sees the token, Shapeshift changes shape. A **right-click** takes any of them off.
- **"Clear all"** removes every bane and boon from the token, after a confirmation.
- **Who can use it**: a player can use it on a token they own; a GM on any token.

**The dialog**
- **One dialog**: one dialog asks for everything the bane or boon needs before it is applied, and nothing is asked again afterwards. Cancelling applies nothing.
- **Power Level:** the levels at which the bane or boon changes. One with a single level states it.
- **Potent** (banes): a tick box; the target then resists at disadvantage 1.
- **What each one asks about itself**, in the same dialog:
  - **Provoked**: who provokes.
  - **Bolster, and any bane, boon or world item whose effect has "Ask the user…" rows**: the attribute or other subject, for the rows the chosen power level unlocks (the row follows the level picked).
  - **Detection**: the phenomenon sensed.
  - **Invisible and Concealment**: the players who still see the token.
  - **Resistance**: the damage type.
  - **Aura**: the bane or boon it radiates (half the aura's power level at most), that invocation's power level, and the damage type when it radiates Resistance.
  - **Barrier**: its properties (as many as its power level gives), the bane and bane level of a Baneful one, and its area, which is posted to chat as a template to drag onto the scene.
  - **Summon Creature**: how many creatures, and a minion from the summoned monsters folder for each, posted to chat as chips to drag onto the scene.
  - **Fatigued**: no power level; the dialog says which level it starts at or goes up to.
- **Shapeshift and Polymorph** open their own dialog straight away, which asks for the power level as well; Polymorph's now has a Potent tick box there.
- **Nullify, Restoration and Heal** are instantaneous: the dialog says so, and they then cancel a boon, cure banes or roll the healing as they do from a chat card.

#### Polymorph Form on Actions

- **Polymorph Form section**: a Polymorph action (a bane action whose bane is Polymorph, alone or as one of a Multi-Bane Specialist pair) now has a **"Polymorph Form"** section on its sheet, with the same searchable **"New Form"** box a Shapeshift action has. It lists the NPC and character sheets of the Shapeshift forms folder; "Ask when the bane is applied" leaves it open.
- **Offered first**: the form chosen is the one offered first in the Polymorph dialog when the bane is applied from that action's chat card: its Apply button, or its chip dragged onto a token. Another form, or a quick form, can still be picked there.
- **Forms that left the folder**: a form that has since left the folder stays listed on the action and offered in the dialog.

#### Active Effects: All Defenses Subject

- **All Defenses effect subject**: an Active Effect change can now target Guard, Toughness and Resolve at once ("All Defenses", in the Defenses group of the Subject list). It takes every action (bonus, penalty, override, half, double) and power-level rows like a single defense; adv/dis does nothing on it, as on any defense.

#### Active Effects: "Only While" Conditions

- **"Only while" conditions on effect changes**: every row of an Active Effect can carry conditions, and applies only while all of them hold — and stops by itself when one no longer does. Add them under the row with **+ Add condition**: pick the condition, how it compares (≥, ≤, >, <, =, ≠ / is, is not / has, does not have / yes, no), and its number or what it names, all in searchable boxes. The conditions:
  - *Incoming attack*: the attack's damage type (one type, any physical type, any energy type), the defense it targets. A row with one of these does nothing on the sheet; it is applied to the defense an attack against the bearer targets when the attack is resolved, and the chat card names it ("−3 Guard (Fire Vulnerability)").
  - *Hit points*: Hit Points, Hit Points as % of the maximum, Lethal Damage.
  - *Defenses*: Guard, Toughness, Resolve.
  - *Attributes*: every attribute, by category.
  - *Banes and boons*: a bane (or any bane) on the token, a boon (or any boon) on the token — the system's banes and boons and the world's own that are not Private, with their icons.
  - *Feats, perks and flaws*: has a feat (GM feats included), a perk, a flaw.
  - *Equipment*: wearing armor, wielding a weapon, wielding two weapons, wielding a weapon with a property.
  - *Character*: Speed, Level, Wealth Level, Legend Points, shapeshifted or polymorphed.
  
  Rows with conditions are read with the conditions they carry: a "+3 Guard while below half HP" row no longer pushes out an unconditional Guard row of a lower level. The sheet's Effects tab and the Effects Panel show a row as in force only while its conditions hold, and its description says when it applies ("Penalty 3 · only while the attack's damage type is Fire").

#### Active Effects: Conditions Chosen When Applied

- **"Chosen when applied"**: any condition that names something (a damage type, a defense, a bane, a boon, a feat, a perk, a flaw, a weapon property) can be set to **Chosen when applied** instead of a fixed value, each condition separately. Whoever puts the effect on a character picks it — a feat added to the sheet, a bane or boon applied, an Effect item applied — in the same dialog that asks the "Ask the user…" subjects, with the options searchable and the rows it limits listed under it. Rows with the same condition share one pick; a row above the effect's level asks once its level is reached.
- **Until picked**, the condition does not hold and its rows do nothing. The pick can be changed later from the effect's choose button on the sheet's Effects tab or in the Effects Panel.
- **A feat takes the pick in its name** ("Vulnerability — Fire") when it has no choice of its own, so copies taken for different picks read apart.
- *Example*: a vulnerability feat with an All Defenses Penalty 3 row *only while the attack's damage type is Chosen when applied*: a player taking it picks the damage type, and only attacks of that type are affected.

#### Feats

- **May be taken more than once**: a tick box on a feat sheet's Details tab (edit mode). A feat whose effect has conditions *Chosen when applied* can then be taken again for another pick, e.g. a vulnerability once for Fire and once for Cold.
- **Feat effects use Tier wording**: for clarity, an effect on a feat now says Tier instead of Power Level / Level: the field reads **Starting Tier** and the rows' column **Tier**, since a feat's effect rows apply by the feat's tier.

#### Effects Panel: Who Sees an Invisible Token

- **Still seen by**: the hover card of an Invisible or Concealment icon on the Effects Panel lists who still sees the token ("GM, Alice, Bob").
- **Change it there**: an eye button in the card opens the same player list as when the boon was applied, ticked as it stands now; the token shows or hides for each player as soon as it is saved. The GM, and the players who own the token, can change it.

### Changed

#### Shapeshift & Polymorph Forms Folder

- **Renamed menu**: the "Shapeshift Forms Folder" menu of the system settings is now called **"Shapeshift & Polymorph Forms Folder"**, and its description and window say that the Polymorph bane takes its forms from the same folder as the Shapeshift boon. The folder itself and what is filed in it are unchanged.

#### On Roll Macro

- **Token passed to the macro**: an action's On Roll macro now receives the rolling character's token as `token` (and its document as `tokenDocument`), so the macro acts on the token that rolled. For an unlinked token that is its own token; otherwise the token of that character you had selected when you started the roll, or else its first token on the scene. Selecting another token while the roll dialog is open does not change it. Both are `null` when the character has no token on the scene. The macro's `speaker` now names that token too.

### Fixed

#### Roll Dialog

- **Roll dialog names where advantage / disadvantage comes from**: an effect's adv/dis is listed under Modifiers with the effect's name (and the bane, boon or feat that carries it, if that has another name), e.g. "Fatigued (non-attack)", instead of a bare "Active effects (non-attack)". Each source is shown as plain "1 Dis" / "1 Adv", without the − / + signs that read as negative disadvantage.

#### Speed

- **Speed rounds down to the nearest 5'**: a Speed changed by an effect (Fatigued's half speed, a penalty) or by heavy encumbrance is rounded down to a 5' increment — 25' halved is 10', not 12.5' (encumbrance used to round up). The Speed breakdown shows the effect's change and a "Rounded down to 5'" row, and a climb / fly / swim speed that a feat makes equal to Speed follows the rounded value.

#### Active Effects

- **Effect change Value no longer flips Bonus / Penalty**: the Value box of an Active Effect change now takes a positive amount only (a typed "-3" becomes "3"), and the **Action** alone decides the sign. Before, typing a negative number turned the row into a Penalty on save, and picking Penalty then typing 3 turned it back into a Bonus. Penalties are still stored as a negative value behind the scenes, so existing effects need no migration and read back unchanged.

---

## [1.3.0] - 2026-12-16

### Overview

- **Shapeshift and Polymorph** now really transform the target into another creature.
- **Active Effects** can ask the user what they affect, and can be hidden from players.
- **Alternate Forms** get their own token settings, names, perks and flaws, and per-form NPC stats.
- **Companions** can be dragged onto a sheet, and removing the feat no longer always deletes them.
- **GM Feats** compendium with Superior Bane Focus, Bane Resistance and Damage Resistance.
- **Dialogs and sheets** share one look, with searchable dropdowns and a floating action menu.
- **Installation** now uses a small release package with a new manifest URL.
- **Broken links** to banes, boons, feats, weapons and armor are repaired.

---

### Added

#### Shapeshift Boon

The target now really takes the shape of another creature until the boon is removed.

**Forms folder and settings**
- **Forms folder**: each user gets a shapeshift forms folder in the Actors sidebar ("Shapeshift Forms", with one sub-folder per user). It is created once; a folder you delete or replace is not created again. The NPC and character sheets filed in it (other kinds of actor are ignored) are the forms that user can turn a target into.
- **"Shapeshift Forms Folder" setting**: new **"Shapeshift Forms Folder"** menu in the system settings: every user picks their own folder (a GM can set it for each user).

**Granting the boon**
- **Form dialog**: granting Shapeshift opens a dialog to pick the new form from the folder.
- **Dropping** the boon on a token or sheet, or applying it with the "Apply Bane / Boon" macro, also asks for the power level and the invoker's Alteration score.
- **From a chat card** (the Grant button or the dragged chip) it takes the power level the roll reached and the Alteration score of the character who invoked it.
- **Form on the action**: a Shapeshift action can be assigned a form on its sheet (**"Shapeshift Form"**); it is then the one offered first when the boon is granted from that action.
- **Changing shape**: granting Shapeshift to a creature that is already shapeshifted changes its shape instead of being refused.

**What changes while shapeshifted**
- **Attributes:** the target uses the new form's Agility, Fortitude, Might and Perception. Its extraordinary attributes drop to 0, except Alteration, which stays its own. From power level 7 it gains the new form's extraordinary attributes instead, and when both forms have an Alteration score the dialog asks which of the two applies.
- **Speed:** the target moves at the new form's speed. A climb or swim speed of the new form is gained from power level 3 and a fly speed from power level 5; below power level 5 a movement mode that is new to the target is used at half speed.
- **Hit Points:** max HP is the new form's own when it is an NPC sheet, and is worked out from the attributes as usual when it is a character sheet. Damage taken carries over in both directions: a character at 7 / 20 who becomes a 40 HP wolf is at 27 / 40, and comes back at 2 / 20 after taking 5 more damage. A change that would leave less than 1 HP leaves 1 instead, and the damage hidden that way is not healed by changing back.
- **Token:** takes the new form's token image and settings (size, image fit, anchor, scale, mirroring, opacity), on every scene.
- **Warnings:** nothing is refused, but the dialog, the effect's notes and the chat card warn when the new form's highest attribute is above the Alteration score, when a movement mode is not gained at that power level, and when one is gained at half speed. Size is left to the GM.

**Borrowing the form's actions**
- **Borrowed actions**: the dialog has an **"Also take the new form's actions"** tick box. Ticked, the new form's actions are added to the target's Actions tab for as long as it is shapeshifted, together with the weapons those actions are linked to (an action reads its weapon's grip and properties when it is rolled).
- **"Shapeshift" mark**: each borrowed action and weapon carries a "Shapeshift" mark on the sheet, and they are all removed when the boon is. They roll with the scores the target has while shapeshifted, and they stay when a character changes alternate form.

**Quick form**
- **Two tabs**: the dialog's "New Form" row has two tabs: **"Form selection"** (a sheet from the folder) and **"Quick form"** (a shape that has no sheet). The tab shown when the dialog is confirmed is the form taken.
- **Scores**: on the Quick form tab, give the shape a name and type in its Agility, Fortitude, Might and Perception (from power level 7 its extraordinary attributes too); the boxes start at 0. When the folder holds no form the dialog opens on the Quick form tab instead of refusing to open.
- **Token look**: a quick form can have a **token look** of its own. Its "Token" row has the token image (click it to choose one) and a "Token settings" button that opens the same settings the alternate forms have. The token takes what was chosen for as long as the form lasts and gets its own look back afterwards; an arrow beside the button goes back to the target's own token. With neither chosen, the token is left as it is.
- **Scores above Alteration**: a score typed in above the Alteration score is marked on its box and listed with the dialog's warnings, in the effect's notes and on the chat card. Nothing is refused.
- **Attributes only**: a quick form gives attributes only: the target keeps its own speed, movement modes and token, and has no actions to borrow. Max HP and defenses follow the new scores as they do for any other form.
- **Info icons**: what each row of the dialog is for (Power Level, Alteration Score, New Form, Actions) is now the tooltip of an info icon beside its label.

**Ending the boon**
- **Removing the boon**: removing the boon by any means (the **"End"** button on the bar a shapeshifted sheet shows, the Effects tab, the Effects Panel) puts everything back to normal: attributes, speeds, max HP and the token.
- **Suspending the effect**: suspending the effect does the same until it is resumed. Borrowed attribute scores are shown locked on the sheet and are never saved as the character's own.

**With Alternate Forms**
- **Transforming while shapeshifted**: a character with alternate forms can still transform while shapeshifted. The Shapeshift stays on, with its attributes, speeds and max HP, and the token keeps the look of the shapeshift form; only its name follows the alternate form.
- **Two Alteration scores**: when both the new alternate form and the shapeshift form have an Alteration score (power level 7 and up), the dialog asks again which of the two applies. When the Shapeshift ends, the token takes the look of the alternate form the character is in by then.

#### Polymorph Bane

The target is now really turned into another creature until the bane ends, the way Shapeshift does it for a boon.

- **Applying:** a chat card's Apply button, a drop on a token or sheet, or the "Apply Bane / Boon" macro opens the same dialog as Shapeshift. The new form is picked from the Shapeshift forms folder on the "Form selection" tab, or typed in on the "Quick form" tab. From a chat card the power level is the one the roll reached; otherwise the dialog asks for it (5, 6, 8 or 9). When a GM applies it from a player's chat card, that player's forms are offered too. Cancelling applies nothing.
- **Attributes:** the target uses the new form's Agility, Fortitude, Might and Perception, but the form can lower each of the target's own scores only so far: by 2 at power level 5, 3 at 6, 5 at 8 and 7 at 9. A sniper with Agility 5 turned into an ogre with Agility 0 at power level 5 has Agility 3. A score the form has higher is the form's. Extraordinary attributes are left as they are, and there is no Alteration score to enter.
- **Speed:** no climb, fly or swim speed of the new form is gained, at any power level; the dialog says so when the form has one. The target moves at the new form's speed and keeps the movement modes it has of its own. A quick form leaves the speed alone.
- **Hit Points:** max HP follows the new Fortitude and is never the new form's own: worked out as usual on a character sheet, and moved by 2 per point of Fortitude gained or lost on a sheet whose max HP is typed in (NPC, boss, mount, minion). Damage taken carries over both ways, and a change that would leave less than 1 HP leaves 1.
- **Token and actions:** the token takes the new form's image and settings, and "Also take the new form's actions" works as it does for Shapeshift.
- **Ending:** when the bane ends (a successful resist, the Undo on its chat card, removing the effect) everything goes back to normal. A polymorphed sheet shows a "Polymorphed into …" bar; its End button is the GM's only, since the afflicted creature has to resist.
- **With Shapeshift:** a creature that is both polymorphed and shapeshifted wears the Polymorph; the Shapeshift shows again when the bane ends.

#### Active Effects

**"Ask the user…" subjects**
- **"Ask the user…" Subject**: on an effect's Changes tab, a row's Subject can be set to **"Ask the user…"**, with the set to choose from listed under the row: whole groups (Any Attribute, Physical / Mental / Social / Extraordinary Attributes, Any Defense, Hit Points or Speed, Any Roll Scope) and / or single subjects such as Guard or Speed.
- **Applying:** putting the effect on a character (dropping a bane, boon or Effect item on a token or sheet, granting it from a chat card, or gaining an item whose effect transfers to its owner) opens a dialog to pick the subject. Cancelling applies nothing.
- **Power levels:** rows that offer the same choice share one answer at every power level, so raising the level applies the higher rows to what was picked. A row that offers a different choice asks again when the effect reaches its level. Example: a "Fortify" starting at PL 2 with a PL 2 row offering Any Defense and a PL 4 row offering Any Attribute asks for a defense when applied and for an attribute when raised to PL 4.
- **Changing a pick:** a new hand icon on the effect (the sheet's Effects tab and the Effects Panel card) asks again. A row whose choice is still open is listed as "Choice of …" and does nothing until it is answered.
- **Where it works**: works for banes as well as boons, for stacking conditions, and for effects on an Effect item.

**Hidden effects**
- **"Hidden" tick box**: the effect's Details tab has a new **"Hidden"** tick box, in place of Foundry's "Show Icon?" dropdown.
- **Visibility:** a hidden effect shows to the GM only. Its icon on the token, its icon in the Effects Panel and its row on the sheet's Effects tab (and on an item's effects list) are not there for the players. It still applies in full.
- **Shown To:** ticking Hidden offers a "Shown To" row with a tick box for every player in the world. The ticked players see the hidden effect like the GM does; everybody else does not.
- **GM view:** only the GM is offered the two fields, and for the GM a hidden effect is marked with a "Hidden" tag on its row and a crossed-eye badge on its Effects Panel icon and card.
- **Banes and boons:** Hidden set on the effect of a bane, a boon or an Effect item comes along when it is applied to a character. A player is not offered a hidden bane in the Resist Banes dialog.
- **Migration:** effects saved with "Show Icon?" set to Never become hidden effects: the GM now sees their icon, the players still do not. Unticking Hidden on one shows it to everyone. A world updated from an earlier version is migrated once, on the GM's first login, and the GM is told how many effects were changed: the effects of sidebar items, of actors and their items (stored alternate forms included), of unlinked tokens, and of the world's own unlocked compendiums. Effects set to "If Temporary" or "Always" are left as they are.
- **Detection Aura markers**: the Detection Aura markers of the Effects compendium are hidden effects now. An effect the migration cannot reach (a locked or a module's compendium) is still read as hidden, and is stored as hidden when it is applied to a character.

#### Alternate Forms

**Token settings per form**
- **Token settings dialog**: a gear icon beside "Apply to token" opens a dialog for the form shown, with the Size (X, Y and Z), Image Fit Mode, Anchor, Scale, Mirror Image and Token Opacity found on Foundry's own token configuration.
- **When they apply**: the token takes a form's settings when the character transforms into it, together with the form's token image and name, and from "Apply to token". Saving the settings of the form the character is in changes the token at once.
- **Before the first save**: until settings are saved for a form, all of a character's forms keep the look its token has now; the first save gives each form that look as its own, so transforming back restores it.

**Collapsible form bar**
- **Hide the bar**: the bar under the form tabs (Form Tier, token image, "Apply to token" and the token settings gear) can be hidden. An arrow at the end of the tab row folds the bar away and brings it back.
- **Per user**: the choice is each user's own, is remembered between sessions, and applies to every sheet with form tabs. The bar is shown until it is hidden.

#### Companions

- **Drag and drop:** dropping a Companion actor on a character, NPC, boss or mount sheet makes it that actor's companion. The actor gains a Companion feat named after it, at the companion's own tier, linked to it just like a companion the feat creates.
- **Tier sync:** the two tiers stay in step afterwards, whether the feat is raised or lowered or the tier is changed on the companion's sheet.
- **Granted feat points:** feat points granted to a Tier 3 companion are taken into account. They come out of a character's feat budget straight away, and the Companion feat's row shows them after its cost ("6 +2") and names the companion, its tier and the points granted.
- **NPCs, bosses and mounts** get the Companion button (paw icon) for their companions too. On a mount, a companion dropped on a pilot seat is still seated as a pilot.
- **Moving a companion:** a companion that is already another actor's is moved after a confirmation; that actor loses its Companion feat, the companion itself is kept as it is. A companion dragged from a compendium is imported into the world first. A Companion feat already on the sheet under the companion's name but linked to no companion is linked instead of adding a second one.
- **Live updates:** a parent's open sheet now follows its companion. Renaming it, changing its tier or its granted feat points updates the parent's sheet at once.

#### NPC and Boss Sheets

**Movement mode overrides**
- **Set by hand**: climb, fly and swim speeds can be set by hand, without the Climbing, Flying or Swimming feat. The Speed tile's gear now has a "Movement mode overrides" block with a box for each of the three, under the base speed.
- **Speed as typed**: a number typed in a box is the creature's speed in that mode, in feet, as typed (a dragon can walk 30' and fly 60'). It shows under the Speed tile like a feat's does, with a tooltip saying it was set by hand. An empty box leaves the mode to its feat, if the creature has it.
- **Per form**: each alternate form keeps its own; a new form starts with none.
- **With Shapeshift**: Shapeshift follows them — a form's hand-set speeds are gained at the power levels the boon gives movement modes, and a target that has one of its own keeps that mode while shapeshifted.

#### GM Feats Compendium

A new compendium with three feats available only to GMs. It is hidden from the players. On a sheet's Feats tab, a GM finds its feats at the end of the "+ Add a feat…" list, under a "GM Feats" heading; players are not offered them. Each feat asks for its bane or damage type when it is taken, can be taken again for another bane or damage type, and costs no feat points.

- **Superior Bane Focus:** advantage 3 on a bane attack to inflict the chosen bane.
  - **Bane button on damaging attacks**: a damaging attack that deals any damage shows a button named after the chosen bane (e.g. "Blinded (PL 5)") on each damaged target's row of the attack card, which inflicts the bane straight away; the same button appears on the Defend card when the attack still deals damage. No margin of 10 is needed and the roll does not have to meet the bane's own defense.
  - **"+ Bane" button**: the "+ Bane" button also shows whatever the margin, and its picker now lists the banes that can be picked first, with the ★Superior bane on top and preselected.
  - **Not limited by the attack's attribute**: the chosen bane is not limited by the score of the attribute used for the attack: it is always offered, at the highest power level the creature can reach with its best attribute that can invoke the bane (or the bane's lowest power level, if that is higher).
- **Bane Resistance (I - II):**
  - **Tier 1**: an attack to inflict the chosen bane is rolled against the defense + 5 (a bane attack, the bane added to a damaging attack, or one radiated by an aura).
  - **Tier 2**: the character is immune. The attack reads "Immune", the bane cannot be picked for a damaging attack, and applying it by any other means (a chat card, a drop on the token or sheet, a macro) does nothing but say so in chat.
  - **Multi-Bane Specialist**: against a two-bane attack (Multi-Bane Specialist), Bane Resistance is checked for each bane: one can land while the other is kept out.
- **Damage Resistance (I - IV):** choose Precise or Forceful. Attacks dealing Precision damage (Precise) or Force damage (Forceful) are rolled against the defense + 3, + 6 or + 9 at Tiers 1 to 3, and do nothing at Tier 4. It is the counterpart of Energy Resistance, which cannot be taken for these two damage types; like it, it does not add to a Resistance boon (the better of the two applies).

---

### Changed

#### Installation

- **Release package:** the system is now downloaded as a package attached to each GitHub release, instead of the repository's source archive. The download is much smaller (under 1 MB) and no longer contains development files (pack sources, build scripts, README screenshots).
- **New manifest URL:** `https://github.com/tomucato/tomucatos-Open-Legend-foundry-system/releases/latest/download/system.json`. Existing installs need no action: they move to the new address with their next update.

#### Dialogs and Look

**Shared dialog style**
- **One look**: every dialog of the system now shares one look, the one first drawn for the Shapeshift dialog: a purple title bar, a parchment body (dark with the Dark Theme setting), a bold label on the left of each row, gold-bordered boxes and purple-and-gold buttons.
- **Covered dialogs:** the prompts shown when a bane or boon is applied (power level, Bolster's attribute, Detection, Invisible, Resistance, Barrier, Provoked, Nullify, Restoration), the bane pickers on a hit or a miss, Resist, Rest, Defend, the roll dialog, the feat choices, using an expendable item, generating an action, equipping a versatile weapon, the form and companion confirmations, the NPC generator, and the settings windows (Damage Types, Review Feat Prerequisites, Summoned Monsters Folder, Shapeshift Forms Folder).
- **Compendium macros** (Apply Bane / Boon, Deal Damage, Resist All, Rest All) get the same look, including copies of those macros already in a world.
- **Layout:** dialogs have a set width and their text wraps, instead of each being as wide as its longest sentence. Tick boxes and radio buttons are drawn in gold so they stay visible in the dark theme.
- **Background:** dialogs and the Active Effect sheet now have the same background as the sheets in the light theme. They were a flat, brighter parchment; they are now painted the way a sheet's body is (`rgba(246, 243, 236, 0.92)` over Foundry's own window background), so a dialog is the shade of the sheet it was opened from, under Foundry's dark and light interface themes alike. The Dark Theme setting looks as it did.

**Searchable dropdowns**
- **Searchable boxes**: every dropdown in these dialogs is now a searchable box. An option that cannot be chosen is still listed, greyed out, and "none" can be picked again to take a choice back.
- **Chevron**: searchable select boxes now show a **chevron** at their right end, so they read as select boxes rather than plain text fields. It turns over while the list is open. This applies everywhere they are used: the Shapeshift dialog, the effect editor, the NPC generator, the Form Tier box and the settings dialogs.

**Active Effect sheet**
- **Same look on every tab**: has the same look on all three tabs, with its dropdowns searchable on every tab (Subject, Action and Modifier included). It is a little wider, so "Adv/Dis modifier" fits in its box, and the Starting Power Level is a small box at the end of its row.
- **Tooltips**: on the Changes tab, the explanations of Stacking condition, Starting Power Level (Stack Level on a stacking condition) and the "Ask the user…" Subject are now **tooltips** on an info icon beside each label. They were paragraphs under the fields, which pushed the rows of changes down.
- **Header spacing**: the picture and name at the top of the sheet no longer touch the tabs under them.

#### Sheets

**Floating action menu** (character, NPC, boss, minion, mount)
- **Floating menu**: the quick actions (Transform, Resist, Rest, Hospitaler, Battle Trance, Reckless Attack and one per companion, whichever the character has) now sit in a floating action menu instead of the Actions section under Defenses.
- **Round button**: a round button stays in the bottom-right corner of the sheet while it scrolls; clicking it fans the actions out above it as round icon buttons, and clicking it again or anywhere else on the sheet folds them away.
- **Tooltips**: hovering a button shows a tooltip naming the action and explaining what it does, with its current state where it has one (the active form, whether the Battle Trance is on, whether Reckless Attack is ready).
- **Hotbar macros**: the buttons that could be dragged to the hotbar for a macro (Resist, Hospitaler, Battle Trance, Reckless Attack) still can.
- **"Sheet Actions" setting**: new per-user setting **"Sheet Actions"** chooses between the floating button (the default) and the Actions section under Defenses. Open sheets switch as soon as it is changed. The section's tiles now show the same tooltips, and wrap onto a second row instead of running out of the sheet when there are many.

**Configure OPL**
- **"Configure OPL" entry**: a new **"Configure OPL"** entry in the menu of the sheet's header (the three dots, next to "Configure Sheet") opens a dialog with the Open Legend settings of that one character. It is the place for per-character settings that are changed too rarely to sit on the sheet.
- **Miss Options** moved there from the sheet's header (character, NPC, boss, minion). It works as before: Default follows the world setting "Miss Options in Combat" (Off for NPCs and bosses), and On / Off override it for that character. Existing choices are kept.

**Speed tile** (character, NPC, boss, minion, mount)
- **One number**: the tile now shows one number, the speed the character actually has, instead of an input for the base speed followed by an arrow and the result.
- **Gear icon**: a gear icon on the tile replaces the info icon: it opens the breakdown of how the speed is worked out together with a **"Base speed override"** field, which is where the base speed is now changed (emptying it returns to the standard 30').

#### Alternate Forms

- **Perks and flaws per form:** perks and flaws now belong to each form, as the feat describes (each form is "a completely different character ... possessing different attributes, feats, perks, flaws"). On characters and NPCs alike they are swapped when the character transforms, the same way feats and actions are, and adding, editing or removing one while a form's tab is shown changes that form only. A new form starts with none.
  - **Existing forms updated**: Characters and NPCs that already have alternate forms are updated the first time a GM logs in: every form gets its own copy of the perks and flaws the character has now, so none are lost. This includes unlinked tokens (also one that had transformed on the scene and is in another form than its actor) and the world's own unlocked compendiums.
- **Form names:** an alternate form now has a name of its own. While one is shown, the sheet's Name box holds the form's name instead of the character's and changes only that form (it is the same name as on the form's tab). The character's own name is set on the Main form.
  - **Token name**: transforming now renames the token as well as changing its image: the token takes the form's name, and gets the name it had before back when the character returns to the Main form. This happens on every change of form, including when the active form is deleted. Renaming the form the character is in renames its token too.
  - **"Apply to token"**: "Apply to token" applies the form's name, and its token settings, together with its token image.
- **Header:** on an alternate form the sheet's header no longer shows Level, nor a character's Wealth Level, XP and Legend Points (they are the character's, set on the Main form). The Main form is unchanged.
- **Form bar:** the Form Tier picker now shares one bar under the form tabs with the token image and "Apply to token" (they were two bars), and is a searchable box listing just "Tier 1" and "Tier 2"; what each tier grants is in its tooltip.
- **Transform button:** the note that appeared under the form tabs while looking at a form other than the active one is removed. Its "Transform into …" button now sits at the end of the tab row.

#### Companions

- **Removing the Companion feat** no longer always deletes the companion. A dialog now asks whether to also delete the companion (its sheet, attributes, feats and token) or to keep it.
  - **Kept companion**: a kept companion stays in the Actors sidebar exactly as it is, is no longer linked to the character, and can be dropped on a sheet to be a companion again.
  - **Players**: Players cannot delete actors in Foundry, so for them "Delete Companion" is greyed out with the reason shown; they can keep the companion or cancel. A GM or assistant can delete it.
  - **Unlinked Companion feat**: a Companion feat that is linked to no companion is removed without a question.

#### Bolster

- **"Ask the user…" rows**: Bolster now uses the new **"Ask the user…"** rows for its attribute instead of its own mechanism. It plays the same (pick an attribute when it is granted; the advantage follows the power level), and its effect can now be edited like any other, for example to offer fewer attributes.
- **Existing copies converted**: Copies of Bolster already in a world (boon items, and Bolster effects on characters, which keep their attribute) are converted the first time a GM logs in, including those in the world's own unlocked compendiums. Copies in a locked or module compendium keep working unconverted.

---

### Fixed

#### Alternate Forms

- **NPC max HP and defenses per form:** every form of an NPC now has its own max HP and its own Guard, Toughness and Resolve. An NPC's max HP and defenses are typed in rather than worked out from its attributes, so all of its forms shared one set, and changing them while looking at another form changed the form the NPC was actually in.
  - **Per-form values**: the max HP and defense fields set the values of the form shown: the active form, or the form whose tab you are viewing. A new form starts with the values the NPC has at that moment.
  - **Transforming**: switches to the new form's max HP and defenses and carries the damage taken over, as it already does for characters: a form with 30 max HP that has taken 10 damage becomes 5 / 15 in a form with 15 max HP, and 20 / 30 again when it changes back.
  - **Existing NPCs updated**: NPCs that already have alternate forms are updated the first time a GM logs in: each form keeps the max HP and defenses the NPC has now, including on unlinked tokens and in the world's own unlocked compendiums.
- **Form tier not saved:** changing the tier of a form you are viewing but have not transformed into is now saved. The sheet's own save, triggered by the same change, wrote the old tier back.
- **Item edits dropped:** changes made in the item sheet of a feat, action, perk or flaw that belongs to a form you are viewing but have not transformed into are now saved. On Foundry v14 they were dropped without a message.
- **Modified scores saved into forms:** changing form, or editing another form, while an Active Effect was raising or lowering an attribute no longer saves the modified score into the form as if it had been entered on the sheet.

#### Companions

- **Companion feat points**: feat points granted to a companion no longer keep counting against the character once the companion drops below Tier 3, where it cannot use them. They count again if it returns to Tier 3.

#### Active Effects

- **Changes tab scrolling:** scrolling the Changes tab sideways in a window narrower than its columns no longer breaks it. The column headings and the rows now scroll together as one box, with one scrollbar each way, while the Stacking condition and Power Level fields stay in place; scrolling down a long list keeps the headings on top. The headings also line up with their columns again when the list has a scrollbar.
- **Bolster cancel:** cancelling Bolster's attribute dialog no longer grants a Bolster that affects nothing. A Bolster left on a character that way is repaired by the update: it waits for an attribute, picked with the hand icon on the effect.

#### Broken Compendium Links

Links to banes, boons, feats, weapons and armor that stopped working are repaired. On 17 June 2026 the compendiums were rebuilt with new ids, so anything made before that pointed at entries that no longer existed: the book icon on the Actions tab could not open the bane or boon, and a roll lost what depends on it (a Heal action had no healing button).

- **Automatic relink:** the system now knows every id an entry ever had. The first time a GM logs in, the links stored on items, actors, alternate forms, unlinked tokens and in the world's own unlocked compendiums are rewritten to the present ids. Links elsewhere (journals, locked compendiums, actors imported later, worlds brought over from Open Legend Unofficial) are redirected when they are used.
- **By id, not name:** renaming a bane, boon or action does not break or change a link.
- **Weapon banes:** the banes listed on the weapons of the Weapons compendium never opened, because their links were built with ids the banes do not have. They do now, on weapons already in a world too.
- **Going forward:** a compendium entry keeps its id when its compendium is rebuilt. An id that is replaced anyway is recorded, and every world is relinked at the next GM login. `game.openlegend.relinkWorld()` runs it by hand.

## [1.2.0] - 2026-12-03

### Overview

- **Generate NPC** builds an NPC or Boss from a level and a type.
- **Summoned monsters** for the Summon Creature boon, each user with their own folder.
- **Mounts & Vehicles** compendium, also in the Asset Browser.
- **Apply Bane / Boon macro** handles Aura, Resistance, Barrier and Summon Creature.
- **System macros** you imported keep themselves up to date.

---

### Added

#### Generate NPC

- **"Generate NPC" button** in the Actors sidebar: quickly create an NPC or Boss from a level and a type.
  - **Stats from the build tables**: Hit Points, defenses and attributes come from the NPC Simple Build table (or the Boss Build table, with its Boss Edge) for the chosen level.
  - **Ready-made types**: fantasy (Brute, Tank, Scoundrel, Sniper, Mage Fighter, Blaster Mage, Protection Mage, Crowd Control Mage, Healer, Summoner) and sci-fi / modern (Soldier, Power Soldier, Sniper, Thief, Psychic).
  - **Prefill checkboxes** choose whether weapons and armor, feats and actions are prefilled. Each weapon also gets its Strike and one action per bane it lists; a bane or boon action is left out when the attribute is too low to invoke it.
  - **Blank types** (All stats average / low / max) let you pick any number of Primary and Secondary attributes, with no weapons, feats or actions.
  - **Searchable pickers**: the type, level and attribute pickers are searchable (type "br" for Brute, "ag" for Agility), and number keys pick the level.

#### Summoned Monsters

- **Summoned monsters folder**: each user gets one in the Actors sidebar ("Summoned Monsters", with one sub-folder per user). It is created once; a folder you delete or replace is not created again. A new minion made without a folder is filed in its creator's folder.
- **"Summoned Monsters Folder" setting**: a new menu in the system settings where every user picks their own folder (a GM can set it for each user).
- **Creature slots on Summon Creature actions**: one slot per creature it summons. Each slot is assigned a minion from your folder, limited to the action's power level or lower, with a filter to show a single power level.
- **Creatures on the chat card**: using the action puts each assigned creature on the chat card, to drag onto the scene as a token, whether the invocation succeeds or not. A player who cannot place tokens leaves the drag to the GM.

#### Mounts & Vehicles

- **"Mounts & Vehicles" compendium** with the example mounts and vehicles from the core rules (Horse, Griffin, Galleon, Fighter Ship, Battle Cruiser and more), each with its stats, properties and feat filled in.
- **Asset Browser macro**: a new Mounts tab lists the Mounts & Vehicles compendium, filtered by wealth level and movement (ground, flying, swimming). Drag a mount onto the scene to place it as a token, or into the Actors sidebar.

#### Apply Bane / Boon Macro

- **New fields** for Aura, Resistance, Barrier and Summon Creature.
  - **Barrier**: choose its properties (as many as its power level allows), the Baneful bane and its power level, and the barrier's area (shape and size). Applying posts a chat card with the chosen properties and an area template to drag onto the scene.
  - **Summon Creature**: set how many creatures it summons and fill one slot per creature from the summoned monsters folder, limited to the boon's power level or lower. Applying posts a chat card with each creature, to drag onto the scene as a token.
  - **No target needed**: Barrier and Summon Creature can be applied with no token targeted or selected; the chat card is posted either way.
  - **Aura**: choose the bane or boon it radiates and that invocation's power level, limited to half the aura's power level, the same as on the action sheet.
  - **Resistance**, or an Aura that radiates Resistance: choose the damage type in the dialog instead of being asked once per token.

#### System Macros

- **Imported macros stay up to date**: macros you imported from the system's Macros compendium, or dragged from it onto your hotbar, now update themselves when the system's version changes. The update runs when the world loads (while a GM is logged in) and replaces only the macro's script; its name, image and hotbar slot stay as they are.
  - **"Keep System Macros Up To Date"** system setting (GM only, on by default). Turn it off if you edit those macros yourself, because an edited copy is overwritten.

### Changed

#### Action Sheet

- **Bane and boon pickers list every power level** a bane or boon has, such as "Aura (PL 4/6/8)", instead of only its lowest. Once one is picked, the picker's label shows the highest level it can be invoked at, such as "Boon (Energy 8) — Aura: max PL 8". The Aura "Radiates" and Barrier "Baneful" pickers list all levels the same way.

### Fixed

#### Macros

- **Apply Bane / Boon** in the macros compendium no longer warns "No banes or boons found in the compendiums."

---

## [1.1.6] - 2026-12-01

### Added

#### Combat

- **"Miss Options in Combat" system setting** (GM only, on by default). Turn it off to stop missed attacks from offering the "deal 3 damage / inflict a bane of power level 3 or less / move 10'" choices on the chat card, for groups that prefer faster combat.
- **"Miss Options" selector** on each character, NPC, boss and minion sheet (Default / On / Off) overrides the system setting for that actor's attacks; NPCs and bosses stay off by default, as before, and can now be turned on (#10).

### Fixed

#### Alternate Forms

- **Points follow XP**: a form's maximum attribute points (and, for Alternate Form II, feat points) now follow the character's XP, the same way the Main Character's do, instead of only changing when the character gains a level. A character with 5 XP now gets 55 attribute points and 8 feat points on an Alternate Form II form (previously 49 and 6), and 28 attribute points on an Alternate Form I form (previously 25) (#16).

#### Characters and Minions

- **XP and level in step**: a character or companion created or imported with only an XP value or only a level now starts with the two in step (5 XP is level 2; level 3 is 6 XP), the same way they stay in step when either is edited on the sheet.
- **Minion Hit Points**: changing the Power Level on the sheet now resets current Hit Points to the new level's value. Before, the maximum changed but the current value stayed where it was.

#### Items

- **No console error**: creating an item, or loading one from a compendium, no longer logs a "Failed data preparation" error in the console.

---

## [1.1.5] - 2026-11-27

### Added

#### Feat Prerequisites

- **"And" as well as "or"**: every prerequisite row on the feat sheet (attribute, feat, or custom) has an and/or connector, and the rule is the same for every kind of row: rows are read from top to bottom and a row's connector combines it with everything above it, so "Agility 5, or Might 5, and Battlefield Retribution" reads "(Agility 5 or Might 5) and Battlefield Retribution".
- **Grouped rows**: tick "group with row above" to bracket rows of any kind together. A group is worked out on its own first, then combined with the rest, which makes requirements like "(Agility 5 and Might 5) or (Logic 6 and Lethal Strike II)" possible. Each tier shows a "Reads:" line with the result, and an info icon next to the Prerequisite button explains the rules.
- **Row order kept**: prerequisite rows stay in the order they were added, whatever their type. A custom (free-text) prerequisite cannot be checked automatically, so it is listed for the GM to judge and never changes whether the feat counts as met.
- **"Review Feat Prerequisites"** (system settings, GM only): lists the feats in the world (Items sidebar, characters, alternate forms, unlinked tokens, world compendiums) whose prerequisites were saved before grouping existed and now read differently, showing how each read before and how it reads now. Nothing is converted automatically, since only the feat's author knows what was meant: open each feat to edit it, or keep it as it reads now. The list opens by itself the first time a GM logs in after the update if any such feat exists.
- **Feat picker**: prerequisites of type "Feat" are now picked from a list of the system's feats and the world's non-private feats (plus an optional minimum tier) instead of typed as free text.

### Fixed

#### Feats

- **Mimic and Two Weapon Brute**: Mimic (Alteration 4 and Deception 3) and Two Weapon Brute (Agility 4 and Might 5) now require every listed attribute instead of any one of them. Copies already in a world (on characters, in alternate forms, in the Items sidebar) are corrected automatically the first time a GM logs in, unless their prerequisites were edited (#13).

#### Item Sheets

- **Add [+] buttons**: on the Extraordinary tab (and other row lists) they now add a row instead of doing nothing, and no longer wipe the rows already in that list (#14).

#### Inventory

- **Adventuring Gear counts**: it now counts toward the inventory's item, heavy, and bulky counters, together with weapons and armor (#15).

---

## [1.1.4] - 2026-08-12

### Added

#### Items

- **World items in selection lists**: items created in the world (feats, banes, boons, gear, etc.) are now discoverable by the system's selection lists, with a "Private" checkbox on item sheets to opt out; a world item takes precedence over a same-named compendium entry (#8).
- **"Add" button** on the inventory tab opens a dialog for quickly picking compendium items; the previous add button is now named "Create" (#12).
- **Customizable feats, banes and boons**: tier costs, prerequisites, and effects are all editable on their sheets (#7).

#### Templates

- **Line template help**: placing line templates now shows on-screen instructions and a cursor-following progress HUD explaining the Open Legend placement rules (#11).

### Changed

#### Item Sheets

- **Restyled** for better readability.

---

## [1.1.3] - 2026-07-30

### Added

#### Look

- **Dark mode**: the system now respects Foundry's dark theme (#5).

#### Roll Dialog

- **Single or multiple targets** can now be chosen directly in the roll dialog, with a system setting to toggle the feature on/off (#3).

#### Settings

- **Unlock damage types**: a system setting to lift damage type restrictions on attributes (#9).

#### Publishing

- **Automated releases**: the Foundry VTT package is published when a release tag is pushed.

---

## [1.1.1] - 2026-07-29

### Added

#### Character Sheet

- **Perks and flaws** can now be created and edited directly on the character sheet, and their restrictions have been loosened.
- **Attribute cap warning** when an attribute is raised past its level cap.

#### Banes and Boons

- **Drag onto actions**: banes and boons can be dragged and dropped onto actions.
- **Undo**: banes applied from a chat card can now be undone.

### Changed

#### Banes and Boons

- **No power level up front for boons**: roll for the boon and the power level is derived from the roll, capped at your attribute.

#### Character Sheet

- **Sections swapped**: the mental and social sections changed places.

### Fixed

#### Character Sheet

- **Attribute rows** no longer wrap incorrectly.
- **Minimized sheets** now resize properly (thanks @TrinitysEnd, #6).

---

## [1.0.0]

Initial release.
