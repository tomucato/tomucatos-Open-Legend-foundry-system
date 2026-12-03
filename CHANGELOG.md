# Changelog

All notable changes to this system are documented in this file.

## [1.2.0] - 2026-12-03

### Added
- "Generate NPC" button in the Actors sidebar: quickly create an NPC or Boss from a level and a type.
  - Hit Points, defenses and attributes come from the NPC Simple Build table (or the Boss Build table, with its Boss Edge) for the chosen level.
  - Ready-made fantasy types (Brute, Tank, Scoundrel, Sniper, Mage Fighter, Blaster Mage, Protection Mage, Crowd Control Mage, Healer, Summoner) and sci-fi / modern types (Soldier, Power Soldier, Sniper, Thief, Psychic).
  - Checkboxes choose whether weapons and armor, feats and actions are prefilled. Each weapon also gets its Strike and one action per bane it lists; a bane or boon action is left out when the attribute is too low to invoke it.
  - Blank types (All stats average / low / max) let you pick any number of Primary and Secondary attributes, with no weapons, feats or actions.
  - The type, level and attribute pickers are searchable (type "br" for Brute, "ag" for Agility), and number keys pick the level.
- Summoned monsters for the Summon Creature boon:
  - Each user gets a summoned monsters folder in the Actors sidebar ("Summoned Monsters", with one sub-folder per user). It is created once; a folder you delete or replace is not created again. A new minion made without a folder is filed in its creator's folder.
  - New "Summoned Monsters Folder" menu in the system settings: every user picks their own folder (a GM can set it for each user).
  - A Summon Creature action has one slot per creature it summons. Each slot is assigned a minion from your folder, limited to the action's power level or lower, with a filter to show a single power level.
  - Using the action puts each assigned creature on the chat card, to drag onto the scene as a token, whether the invocation succeeds or not. A player who cannot place tokens leaves the drag to the GM.
- New "Mounts & Vehicles" compendium with the example mounts and vehicles from the core rules (Horse, Griffin, Galleon, Fighter Ship, Battle Cruiser and more), each with its stats, properties and feat filled in.
- "Apply Bane / Boon" macro: new fields for Aura, Resistance, Barrier and Summon Creature.
  - Picking Barrier lets you choose its properties (as many as its power level allows), the Baneful bane and its power level, and the barrier's area (shape and size). Applying posts a chat card with the chosen properties and an area template to drag onto the scene.
  - Picking Summon Creature lets you set how many creatures it summons and fill one slot per creature from the summoned monsters folder, limited to the boon's power level or lower. Applying posts a chat card with each creature, to drag onto the scene as a token.
  - Barrier and Summon Creature can be applied with no token targeted or selected: the chat card is posted either way.
  - Picking Aura lets you choose the bane or boon it radiates and that invocation's power level, limited to half the aura's power level, the same as on the action sheet.
  - Picking Resistance, or an Aura that radiates Resistance, lets you choose the damage type in the dialog instead of being asked once per token.
- "Asset Browser" macro: new Mounts tab listing the Mounts & Vehicles compendium, filtered by wealth level and movement (ground, flying, swimming). Drag a mount onto the scene to place it as a token, or into the Actors sidebar.
- Macros you imported from the system's Macros compendium, or dragged from it onto your hotbar, now update themselves when the system's version changes. The update runs when the world loads (while a GM is logged in) and replaces only the macro's script; its name, image and hotbar slot stay as they are.
  - New "Keep System Macros Up To Date" system setting (GM only, on by default). Turn it off if you edit those macros yourself, because an edited copy is overwritten.

### Changed
- Action sheet: the bane and boon pickers now list every power level a bane or boon has, such as "Aura (PL 4/6/8)", instead of only its lowest. Once one is picked, the picker's label shows the highest level it can be invoked at, such as "Boon (Energy 8) — Aura: max PL 8". The Aura "Radiates" and Barrier "Baneful" pickers list all levels the same way.

### Fixed
- The "Apply Bane / Boon" macro in the macros compendium no longer warns "No banes or boons found in the compendiums."

## [1.1.6] - 2026-12-01

### Added
- New "Miss Options in Combat" system setting (GM only, on by default). Turn it off to stop missed attacks from offering the "deal 3 damage / inflict a bane of power level 3 or less / move 10'" choices on the chat card, for groups that prefer faster combat. Each character, NPC, boss and minion sheet also has a "Miss Options" selector (Default / On / Off) that overrides the system setting for that actor's attacks; NPCs and bosses stay off by default, as before, and can now be turned on (#10).

### Fixed
- Alternate Form: a form's maximum attribute points (and, for Alternate Form II, feat points) now follow the character's XP, the same way the Main Character's do, instead of only changing when the character gains a level. A character with 5 XP now gets 55 attribute points and 8 feat points on an Alternate Form II form (previously 49 and 6), and 28 attribute points on an Alternate Form I form (previously 25) (#16).
- A character or companion created or imported with only an XP value or only a level now starts with the two in step (5 XP is level 2; level 3 is 6 XP), the same way they stay in step when either is edited on the sheet.
- Minions: changing the Power Level on the sheet now resets current Hit Points to the new level's value. Before, the maximum changed but the current value stayed where it was.
- Creating an item, or loading one from a compendium, no longer logs a "Failed data preparation" error in the console.

## [1.1.5] - 2026-11-27

### Added
- Feat prerequisites can now be combined with "and" as well as "or". Every prerequisite row on the feat sheet (attribute, feat, or custom) has an and/or connector, and the rule is the same for every kind of row: rows are read from top to bottom and a row's connector combines it with everything above it, so "Agility 5, or Might 5, and Battlefield Retribution" reads "(Agility 5 or Might 5) and Battlefield Retribution".
- Prerequisite rows can be grouped: tick "group with row above" to bracket rows of any kind together. A group is worked out on its own first, then combined with the rest, which makes requirements like "(Agility 5 and Might 5) or (Logic 6 and Lethal Strike II)" possible. Each tier shows a "Reads:" line with the result, and an info icon next to the Prerequisite button explains the rules.
- Prerequisite rows stay in the order they were added, whatever their type. A custom (free-text) prerequisite cannot be checked automatically, so it is listed for the GM to judge and never changes whether the feat counts as met.
- "Review Feat Prerequisites" (system settings, GM only): lists the feats in the world (Items sidebar, characters, alternate forms, unlinked tokens, world compendiums) whose prerequisites were saved before grouping existed and now read differently, showing how each read before and how it reads now. Nothing is converted automatically, since only the feat's author knows what was meant: open each feat to edit it, or keep it as it reads now. The list opens by itself the first time a GM logs in after the update if any such feat exists.
- Feat prerequisites of type "Feat" are now picked from a list of the system's feats and the world's non-private feats (plus an optional minimum tier) instead of typed as free text.

### Fixed
- Mimic (Alteration 4 and Deception 3) and Two Weapon Brute (Agility 4 and Might 5) now require every listed attribute instead of any one of them. Copies already in a world (on characters, in alternate forms, in the Items sidebar) are corrected automatically the first time a GM logs in, unless their prerequisites were edited (#13).
- Item sheets: the add [+] buttons on the Extraordinary tab (and other row lists) now add a row instead of doing nothing, and no longer wipe the rows already in that list (#14).
- Adventuring Gear now counts toward the inventory's item, heavy, and bulky counters, together with weapons and armor (#15).

## [1.1.4] - 2026-08-12

### Added
- Items created in the world (feats, banes, boons, gear, etc.) are now discoverable by the system's selection lists, with a "Private" checkbox on item sheets to opt out; a world item takes precedence over a same-named compendium entry (#8).
- New "Add" button on the inventory tab opens a dialog for quickly picking compendium items; the previous add button is now named "Create" (#12).
- Feats, banes, and boons can now be fully customized on their sheets — tier costs, prerequisites, and effects are all editable (#7).
- Placing line templates now shows on-screen instructions and a cursor-following progress HUD explaining the Open Legend placement rules (#11).

### Changed
- Item sheets restyled for better readability.

## [1.1.3] - 2026-07-30

### Added
- Dark mode support — the system now respects Foundry's dark theme (#5).
- Single-target or multi-target can now be chosen directly in the roll dialog, with a system setting to toggle the feature on/off (#3).
- System setting to unlock damage type restrictions on attributes (#9).
- Automated Foundry VTT package publishing when a release tag is pushed.

## [1.1.1] - 2026-07-29

### Added
- Perks and flaws can now be created and edited directly on the character sheet, and their restrictions have been loosened.
- Banes and boons can be dragged and dropped onto actions.
- Warning when an attribute is raised past its level cap.
- Banes applied from a chat card can now be undone.

### Changed
- Boons no longer require a power level up front — roll for the boon and the power level is derived from the roll, capped at your attribute.
- Mental and social sections on the character sheet swapped positions.

### Fixed
- Attribute rows no longer wrap incorrectly on the character sheet.
- Minimized sheets now resize properly (thanks @TrinitysEnd, #6).

## [1.0.0]

Initial release.
