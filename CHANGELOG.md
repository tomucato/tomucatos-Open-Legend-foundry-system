# Changelog

All notable changes to this system are documented in this file.

## [1.3.0] - 2026-12-16

### Added
- Active Effects can ask the user what they affect. On an effect's Changes tab, a row's Subject can be set to "Ask the user…", with the set to choose from listed under the row: whole groups (Any Attribute, Physical / Mental / Social / Extraordinary Attributes, Any Defense, Hit Points or Speed, Any Roll Scope) and / or single subjects such as Guard or Speed.
  - Putting the effect on a character (dropping a bane, boon or Effect item on a token or sheet, granting it from a chat card, or gaining an item whose effect transfers to its owner) opens a dialog to pick the subject. Cancelling applies nothing.
  - Rows that offer the same choice share one answer at every power level, so raising the level applies the higher rows to what was picked. A row that offers a different choice asks again when the effect reaches its Level: a "Fortify" starting at PL 2 with a PL 2 row offering Any Defense and a PL 4 row offering Any Attribute asks for a defense when applied and for an attribute when raised to PL 4.
  - A new hand icon on the effect (the sheet's Effects tab and the Effects Panel card) asks again, to change a pick. A row whose choice is still open is listed as "Choice of …" and does nothing until it is answered.
  - Works for banes as well as boons, for stacking conditions, and for effects on an Effect item.

- Polymorph bane: the target is now really turned into another creature until the bane ends, the way Shapeshift does it for a boon.
  - Applying Polymorph (a chat card's Apply button, a drop on a token or sheet, the "Apply Bane / Boon" macro) opens the same dialog as Shapeshift: the new form is picked from the Shapeshift forms folder on the "Form selection" tab, or typed in on the "Quick form" tab. From a chat card the power level is the one the roll reached; otherwise the dialog asks for it (5, 6, 8 or 9). When a GM applies it from a player's chat card, that player's forms are offered too. Cancelling applies nothing.
  - The target uses the new form's Agility, Fortitude, Might and Perception, but the form can lower each of the target's own scores only so far: by 2 at power level 5, 3 at 6, 5 at 8 and 7 at 9. A sniper with Agility 5 turned into an ogre with Agility 0 at power level 5 has Agility 3. A score the form has higher is the form's. Extraordinary attributes are left as they are, and there is no Alteration score to enter.
  - No climb, fly or swim speed of the new form is gained, at any power level; the dialog says so when the form has one. The target moves at the new form's speed and keeps the movement modes it has of its own. A quick form leaves the speed alone.
  - Max HP follows the new Fortitude and is never the new form's own: worked out as usual on a character sheet, and moved by 2 per point of Fortitude gained or lost on a sheet whose max HP is typed in (NPC, boss, mount, minion). Damage taken carries over both ways, and a change that would leave less than 1 HP leaves 1.
  - The token takes the new form's image and settings, and "Also take the new form's actions" works as it does for Shapeshift.
  - When the bane ends (a successful resist, the Undo on its chat card, removing the effect) everything goes back to normal. A polymorphed sheet shows a "Polymorphed into …" bar; its End button is the GM's only, since the afflicted creature has to resist.
  - A creature that is both polymorphed and shapeshifted wears the Polymorph; the Shapeshift shows again when the bane ends.

- NPC and boss sheets: climb, fly and swim speeds can be set by hand, without the Climbing, Flying or Swimming feat. The Speed tile's gear now has a "Movement mode overrides" block with a box for each of the three, under the base speed.
  - A number typed in a box is the creature's speed in that mode, in feet, as typed (a dragon can walk 30' and fly 60'). It shows under the Speed tile like a feat's does, with a tooltip saying it was set by hand. An empty box leaves the mode to its feat, if the creature has it.
  - Each alternate form keeps its own: a new form starts with none.
  - Shapeshift follows them: a form's hand-set speeds are gained at the power levels the boon gives movement modes, and a target that has one of its own keeps that mode while shapeshifted.

- Shapeshift boon: the target now really takes the shape of another creature until the boon is removed.
  - Each user gets a shapeshift forms folder in the Actors sidebar ("Shapeshift Forms", with one sub-folder per user). It is created once; a folder you delete or replace is not created again. The NPC and character sheets filed in it (other kinds of actor are ignored) are the forms that user can turn a target into.
  - New "Shapeshift Forms Folder" menu in the system settings: every user picks their own folder (a GM can set it for each user).
  - Granting Shapeshift opens a dialog to pick the new form from the folder. Dropping the boon on a token or sheet, or applying it with the "Apply Bane / Boon" macro, also asks for the power level and the invoker's Alteration score. Granting it from an action's chat card (the Grant button or the dragged chip) takes the power level the roll reached and the Alteration score of the character who invoked it.
  - While shapeshifted the target uses the new form's Agility, Fortitude, Might and Perception. Its extraordinary attributes drop to 0, except Alteration, which stays its own. From power level 7 it gains the new form's extraordinary attributes instead, and when both forms have an Alteration score the dialog asks which of the two applies.
  - The target moves at the new form's speed. A climb or swim speed of the new form is gained from power level 3 and a fly speed from power level 5; below power level 5 a movement mode that is new to the target is used at half speed.
  - Max HP is the new form's own when it is an NPC sheet, and is worked out from the attributes as usual when it is a character sheet. Damage taken carries over in both directions: a character at 7 / 20 who becomes a 40 HP wolf is at 27 / 40, and comes back at 2 / 20 after taking 5 more damage. A change that would leave less than 1 HP leaves 1 instead, and the damage hidden that way is not healed by changing back.
  - The target's token takes the new form's token image and settings (size, image fit, anchor, scale, mirroring, opacity), on every scene.
  - Nothing is refused, but the dialog, the effect's notes and the chat card warn when the new form's highest attribute is above the Alteration score, when a movement mode is not gained at that power level, and when one is gained at half speed. Size is left to the GM.
  - Removing the boon, by any means (the "End" button on the bar a shapeshifted sheet shows, the Effects tab, the Effects Panel), puts everything back to normal: attributes, speeds, max HP and the token. Suspending the effect does the same until it is resumed. Borrowed attribute scores are shown locked on the sheet and are never saved as the character's own.
  - The dialog has an "Also take the new form's actions" tick box. Ticked, the new form's actions are added to the target's Actions tab for as long as it is shapeshifted, together with the weapons those actions are linked to (an action reads its weapon's grip and properties when it is rolled). Each borrowed action and weapon carries a "Shapeshift" mark on the sheet, and they are all removed when the boon is. They roll with the scores the target has while shapeshifted, and they stay when a character changes alternate form.
  - Quick form: the dialog's "New Form" row has two tabs, "Form selection" (a sheet from the folder) and "Quick form" (a shape that has no sheet). The tab shown when the dialog is confirmed is the form taken. On the Quick form tab, give the shape a name and type in its Agility, Fortitude, Might and Perception (from power level 7 its extraordinary attributes too); the boxes start at 0. When the folder holds no form the dialog no longer refuses to open: it opens on the Quick form tab.
    - A quick form can have a token look of its own. Its "Token" row has the token image (click it to choose one) and a "Token settings" button that opens the same settings the alternate forms have (size, image fit mode, anchor, scale, mirror image, opacity). The token takes what was chosen for as long as the form lasts and gets its own look back afterwards; an arrow beside the button goes back to the target's own token. With neither chosen, the token is left as it is.
    - What each row of the dialog is for (Power Level, Alteration Score, New Form, Actions) is now the tooltip of an info icon beside its label, instead of a line of text under the row.
    - A score typed in above the Alteration score is marked on its box and listed with the dialog's warnings, in the effect's notes and on the chat card. Nothing is refused.
    - A quick form gives attributes only: the target keeps its own speed, movement modes and token, and has no actions to borrow. Max HP and defenses follow the new scores as they do for any other form.
  - A Shapeshift action can be assigned a form on its sheet ("Shapeshift Form"); it is then the one offered first when the boon is granted from that action. Granting Shapeshift to a creature that is already shapeshifted changes its shape instead of being refused.
  - A character with alternate forms can still transform while shapeshifted. The Shapeshift stays on, with its attributes, speeds and max HP, and the token keeps the look of the shapeshift form; only its name follows the alternate form. When both the new alternate form and the shapeshift form have an Alteration score (power level 7 and up), the dialog asks again which of the two applies. When the Shapeshift ends, the token takes the look of the alternate form the character is in by then.

- Alternate Form: every form can have its own token settings. A gear icon beside "Apply to token" opens a dialog for the form shown, with the Size (X, Y and Z), Image Fit Mode, Anchor, Scale, Mirror Image and Token Opacity found on Foundry's own token configuration.
  - The token takes a form's settings when the character transforms into it, together with the form's token image and name, and from "Apply to token". Saving the settings of the form the character is in changes the token at once.
  - Until settings are saved for a form, all of a character's forms keep the look its token has now; the first save gives each form that look as its own, so transforming back restores it.

- Alternate Form: the bar under the form tabs (Form Tier, token image, "Apply to token" and the token settings gear) can be hidden. An arrow at the end of the tab row folds the bar away and brings it back.
  - The choice is each user's own, is remembered between sessions, and applies to every sheet with form tabs. The bar is shown until it is hidden.

- Companions can be dragged onto a sheet. Dropping a Companion actor on a character, NPC, boss or mount sheet makes it that actor's companion: the actor gains a Companion feat named after it, at the companion's own tier, linked to it just like a companion the feat creates.
  - The two tiers stay in step afterwards, whether the feat is raised or lowered or the tier is changed on the companion's sheet.
  - Feat points granted to a Tier 3 companion are taken into account: they come out of a character's feat budget straight away, and the Companion feat's row shows them after its cost ("6 +2") and names the companion, its tier and the points granted.
  - NPCs, bosses and mounts get the Companion button (paw icon) for their companions too. On a mount, a companion dropped on a pilot seat is still seated as a pilot.
  - A companion that is already another actor's is moved after a confirmation: that actor loses its Companion feat, the companion itself is kept as it is. A companion dragged from a compendium is imported into the world first. A Companion feat already on the sheet under the companion's name but linked to no companion is linked instead of adding a second one.
  - A parent's open sheet now follows its companion: renaming it, changing its tier or its granted feat points updates the parent's sheet at once.

- Active Effects can be hidden from the players. The effect's Details tab has a new "Hidden" tick box, in place of Foundry's "Show Icon?" dropdown.
  - A hidden effect shows to the GM only: its icon on the token, its icon in the Effects Panel and its row on the sheet's Effects tab (and on an item's effects list) are not there for the players. It still applies in full.
  - Ticking Hidden offers a "Shown To" row with a tick box for every player in the world. The ticked players see the hidden effect like the GM does; everybody else does not.
  - Only the GM is offered the two fields, and for the GM a hidden effect is marked: a "Hidden" tag on its row and a crossed-eye badge on its Effects Panel icon and card.
  - Hidden set on the effect of a bane, a boon or an Effect item comes along when it is applied to a character. A player is not offered a hidden bane in the Resist Banes dialog.
  - Effects saved with "Show Icon?" set to Never become hidden effects: the GM now sees their icon, the players still do not. Unticking Hidden on one shows it to everyone. A world updated from an earlier version is migrated once, on the GM's first login, and the GM is told how many effects were changed: the effects of sidebar items, of actors and their items (stored alternate forms included), of unlinked tokens, and of the world's own unlocked compendiums. Effects set to "If Temporary" or "Always" are left as they are.
  - The Detection Aura markers of the Effects compendium are hidden effects now. An effect the migration cannot reach (a locked or a module's compendium) is still read as hidden, and is stored as hidden when it is applied to a character.

- New "GM Feats" compendium, with three feats available only to GMs: Superior Bane Focus, Bane Resistance (I - II) and Damage Resistance (I - IV).
  - The compendium is hidden from the players. On a sheet's Feats tab, a GM finds its feats at the end of the "+ Add a feat…" list, under a "GM Feats" heading; players are not offered them. Each feat asks for its bane or damage type when it is taken, can be taken again for another bane or damage type, and costs no feat points.
  - Superior Bane Focus: advantage 3 on a bane attack to inflict the chosen bane. A damaging attack that deals any damage shows a button named after the chosen bane (e.g. "Blinded (PL 5)") on each damaged target's row of the attack card, which inflicts the bane straight away; the same button appears on the Defend card when the attack still deals damage. No margin of 10 is needed and the roll does not have to meet the bane's own defense. The "+ Bane" button also shows whatever the margin, and its picker now lists the banes that can be picked first, with the ★Superior bane on top and preselected, instead of leaving it below the greyed-out ones. The chosen bane is also not limited by the score of the attribute used for the attack: it is always offered, at the highest power level the creature can reach with its best attribute that can invoke the bane (or the bane's lowest power level, if that is higher).
  - Bane Resistance: at Tier 1, an attack to inflict the chosen bane is rolled against the defense + 5 — a bane attack, the bane added to a damaging attack, or one radiated by an aura. At Tier 2 the character is immune: the attack reads "Immune", the bane cannot be picked for a damaging attack, and applying it by any other means (a chat card, a drop on the token or sheet, a macro) does nothing but say so in chat.
  - Damage Resistance: choose Precise or Forceful. Attacks dealing Precision damage (Precise) or Force damage (Forceful) are rolled against the defense + 3, + 6 or + 9 at Tiers 1 to 3, and do nothing at Tier 4. It is the counterpart of Energy Resistance, which cannot be taken for these two damage types; like it, it does not add to a Resistance boon (the better of the two applies).
  - Against a two-bane attack (Multi-Bane Specialist), Bane Resistance is checked for each bane: one can land while the other is kept out.

### Changed
- Installing and updating: the system is now downloaded as a package attached to each GitHub release, instead of the repository's source archive. The download is much smaller (under 1 MB) and no longer contains development files (pack sources, build scripts, README screenshots).
  - The manifest URL to paste into Foundry is now `https://github.com/tomucato/tomucatos-Open-Legend-foundry-system/releases/latest/download/system.json`. Existing installs need no action: they move to the new address with their next update.
- Companion feat: removing the feat no longer always deletes the companion. A dialog now asks whether to also delete the companion (its sheet, attributes, feats and token) or to keep it.
  - A kept companion stays in the Actors sidebar exactly as it is, is no longer linked to the character, and can be dropped on a sheet to be a companion again.
  - Players cannot delete actors in Foundry, so for them "Delete Companion" is greyed out with the reason shown; they can keep the companion or cancel. A GM or assistant can delete it.
  - A Companion feat that is linked to no companion is removed without a question.
- Bolster now uses the new "Ask the user…" rows for its attribute instead of its own mechanism. It plays the same (pick an attribute when it is granted; the advantage follows the power level), and its effect can now be edited like any other, for example to offer fewer attributes.
  - Copies of Bolster already in a world (boon items, and Bolster effects on characters, which keep their attribute) are converted the first time a GM logs in, including those in the world's own unlocked compendiums. Copies in a locked or module compendium keep working unconverted.
- Effect editor: the Subject, Action and Modifier dropdowns are now searchable boxes.
- Dialogs: every dialog of the system now shares one look, the one first drawn for the Shapeshift dialog: a purple title bar, a parchment body (dark with the Dark Theme setting), a bold label on the left of each row, gold-bordered boxes and purple-and-gold buttons.
  - This covers the prompts shown when a bane or boon is applied (power level, Bolster's attribute, Detection, Invisible, Resistance, Barrier, Provoked, Nullify, Restoration), the bane pickers on a hit or a miss, Resist, Rest, Defend, the roll dialog, the feat choices, using an expendable item, generating an action, equipping a versatile weapon, the form and companion confirmations, the NPC generator, and the settings windows (Damage Types, Review Feat Prerequisites, Summoned Monsters Folder, Shapeshift Forms Folder).
  - The dialogs of the compendium macros (Apply Bane / Boon, Deal Damage, Resist All, Rest All) get the same look, including copies of those macros already in a world.
  - Every dropdown in these dialogs is now a searchable box. An option that cannot be chosen is still listed, greyed out, and "none" can be picked again to take a choice back.
  - The Active Effect sheet (the editor of an effect's details, duration and changes) has the same look on all three tabs, with its dropdowns searchable on every tab. It is a little wider, so "Adv/Dis modifier" fits in its box, and the Starting Power Level is a small box at the end of its row.
  - On the sheet's Changes tab, the explanations of Stacking condition, Starting Power Level (Stack Level on a stacking condition) and the "Ask the user…" Subject are now tooltips: hover the info icon beside each label. They were paragraphs under the fields, which pushed the rows of changes down.
  - The picture and name at the top of the sheet no longer touch the tabs under them.
  - Dialogs have a set width and their text wraps, instead of each being as wide as its longest sentence. Tick boxes and radio buttons are drawn in gold so they stay visible in the dark theme.
- Searchable select boxes (the ones you type in to filter the options) now show a chevron at their right end, so they read as select boxes rather than plain text fields. It turns over while the list is open. This applies everywhere they are used: the Shapeshift dialog, the effect editor, the NPC generator, the Form Tier box and the settings dialogs.
- Alternate Form: perks and flaws now belong to each form, as the feat describes (each form is "a completely different character ... possessing different attributes, feats, perks, flaws"). On characters and NPCs alike they are swapped when the character transforms, the same way feats and actions are, and adding, editing or removing one while a form's tab is shown changes that form only. A new form starts with none.
  - Characters and NPCs that already have alternate forms are updated the first time a GM logs in: every form gets its own copy of the perks and flaws the character has now, so none are lost. This includes unlinked tokens (also one that had transformed on the scene and is in another form than its actor) and the world's own unlocked compendiums.
- Alternate Form: an alternate form now has a name of its own. While one is shown, the sheet's Name box holds the form's name instead of the character's and changes only that form (it is the same name as on the form's tab). The character's own name is set on the Main form.
  - Transforming now renames the token as well as changing its image: the token takes the form's name, and gets the name it had before back when the character returns to the Main form. This happens on every change of form, including when the active form is deleted. Renaming the form the character is in renames its token too.
  - "Apply to token" applies the form's name, and its token settings, together with its token image.
- Alternate Form: on an alternate form the sheet's header no longer shows Level, nor a character's Wealth Level, XP and Legend Points (they are the character's, set on the Main form). The Form Tier picker now shares one bar under the form tabs with the token image and "Apply to token" (they were two bars), and is a searchable box listing just "Tier 1" and "Tier 2"; what each tier grants is in its tooltip. The Main form is unchanged.
- Alternate Form: the note that appeared under the form tabs while looking at a form other than the active one is removed. Its "Transform into …" button now sits at the end of the tab row.
- Sheets (character, NPC, boss, minion, mount): the quick actions (Transform, Resist, Rest, Hospitaler, Battle Trance, Reckless Attack and one per companion, whichever the character has) now sit in a floating action menu instead of the Actions section under Defenses. A round button stays in the bottom-right corner of the sheet while it scrolls; clicking it fans the actions out above it as round icon buttons, and clicking it again or anywhere else on the sheet folds them away.
  - Hovering a button shows a tooltip naming the action and explaining what it does, with its current state where it has one (the active form, whether the Battle Trance is on, whether Reckless Attack is ready).
  - The buttons that could be dragged to the hotbar for a macro (Resist, Hospitaler, Battle Trance, Reckless Attack) still can.
  - A new per-user system setting, "Sheet Actions", chooses between the floating button (the default) and the Actions section under Defenses. Open sheets switch as soon as it is changed. The section's tiles now show the same tooltips, and wrap onto a second row instead of running out of the sheet when there are many.
- Sheets: a new "Configure OPL" entry in the menu of the sheet's header (the three dots, next to "Configure Sheet") opens a dialog with the Open Legend settings of that one character. It is the place for per-character settings that are changed too rarely to sit on the sheet.
  - Miss Options moved there from the sheet's header (character, NPC, boss, minion). It works as before: Default follows the world setting "Miss Options in Combat" (Off for NPCs and bosses), and On / Off override it for that character. Existing choices are kept.
- Sheets (character, NPC, boss, minion, mount): the Speed tile now shows one number, the speed the character actually has, instead of an input for the base speed followed by an arrow and the result. A gear icon on the tile replaces the info icon: it opens the breakdown of how the speed is worked out together with a "Base speed override" field, which is where the base speed is now changed (emptying it returns to the standard 30').
- Dialogs and the Active Effect sheet now have the same background as the sheets in the light theme. They were a flat, brighter parchment; they are now painted the way a sheet's body is (`rgba(246, 243, 236, 0.92)` over Foundry's own window background), so a dialog is the shade of the sheet it was opened from, under Foundry's dark and light interface themes alike. The Dark Theme setting looks as it did.

### Fixed
- Active Effect sheet: scrolling the Changes tab sideways in a window narrower than its columns no longer breaks it. The column headings and the rows now scroll together as one box, with one scrollbar each way, while the Stacking condition and Power Level fields stay in place; scrolling down a long list keeps the headings on top. The headings also line up with their columns again when the list has a scrollbar.
- Alternate Form on NPCs: every form now has its own max HP and its own Guard, Toughness and Resolve. An NPC's max HP and defenses are typed in rather than worked out from its attributes, so all of its forms shared one set, and changing them while looking at another form changed the form the NPC was actually in.
  - The max HP and defense fields set the values of the form shown: the active form, or the form whose tab you are viewing. A new form starts with the values the NPC has at that moment.
  - Transforming switches to the new form's max HP and defenses and carries the damage taken over, as it already does for characters: a form with 30 max HP that has taken 10 damage becomes 5 / 15 in a form with 15 max HP, and 20 / 30 again when it changes back.
  - NPCs that already have alternate forms are updated the first time a GM logs in: each form keeps the max HP and defenses the NPC has now, including on unlinked tokens and in the world's own unlocked compendiums.
- Alternate Form: changing the tier of a form you are viewing but have not transformed into is now saved. The sheet's own save, triggered by the same change, wrote the old tier back.
- Alternate Form: changes made in the item sheet of a feat, action, perk or flaw that belongs to a form you are viewing but have not transformed into are now saved. On Foundry v14 they were dropped without a message.
- Companion feat: feat points granted to a companion no longer keep counting against the character once the companion drops below Tier 3, where it cannot use them. They count again if it returns to Tier 3.
- Alternate Form: changing form, or editing another form, while an Active Effect was raising or lowering an attribute no longer saves the modified score into the form as if it had been entered on the sheet.
- Links to banes, boons, feats, weapons and armor that stopped working are repaired. On 17 June 2026 the compendiums were rebuilt with new ids, so anything made before that pointed at entries that no longer existed: the book icon on the Actions tab could not open the bane or boon, and a roll lost what depends on it (a Heal action had no healing button).
  - The system now knows every id an entry ever had. The first time a GM logs in, the links stored on items, actors, alternate forms, unlinked tokens and in the world's own unlocked compendiums are rewritten to the present ids. Links elsewhere (journals, locked compendiums, actors imported later, worlds brought over from Open Legend Unofficial) are redirected when they are used.
  - It goes by id, not by name, so renaming a bane, boon or action does not break or change a link.
  - The banes listed on the weapons of the Weapons compendium never opened, because their links were built with ids the banes do not have. They do now, on weapons already in a world too.
  - A compendium entry keeps its id when its compendium is rebuilt. An id that is replaced anyway is recorded, and every world is relinked at the next GM login. `game.openlegend.relinkWorld()` runs it by hand.
- Cancelling Bolster's attribute dialog no longer grants a Bolster that affects nothing. A Bolster left on a character that way is repaired by the update: it waits for an attribute, picked with the hand icon on the effect.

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
