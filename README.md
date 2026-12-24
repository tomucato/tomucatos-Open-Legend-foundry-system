# Open Legend Unofficial — Foundry VTT System

<p align="center">
  <a href="https://foundryvtt.com/"><img src="https://img.shields.io/badge/Foundry%20VTT-v11%20–%20v14-ee9b3a?style=for-the-badge&logo=foundryvirtualtabletop&logoColor=white" alt="Foundry VTT v11–v14"></a>
  <a href="https://github.com/tomucato/tomucatos-Open-Legend-foundry-system/releases"><img src="https://img.shields.io/github/v/release/tomucato/tomucatos-Open-Legend-foundry-system?style=for-the-badge&label=Latest%20Release&color=blue" alt="Latest release"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-MIT-green?style=for-the-badge" alt="MIT license"></a>
</p>

<p align="center">
  <a href="https://github.com/tomucato/tomucatos-Open-Legend-foundry-system/stargazers"><img src="https://img.shields.io/github/stars/tomucato/tomucatos-Open-Legend-foundry-system?style=flat-square&logo=github" alt="GitHub stars"></a>
  <a href="https://github.com/tomucato/tomucatos-Open-Legend-foundry-system/issues"><img src="https://img.shields.io/github/issues/tomucato/tomucatos-Open-Legend-foundry-system?style=flat-square&logo=github" alt="Open issues"></a>
  <a href="https://github.com/tomucato/tomucatos-Open-Legend-foundry-system/releases"><img src="https://img.shields.io/github/downloads/tomucato/tomucatos-Open-Legend-foundry-system/system.zip?displayAssetName=false&style=flat-square&label=downloads" alt="Installs and updates (system.zip downloads)"></a>
  <a href="https://github.com/tomucato/tomucatos-Open-Legend-foundry-system/commits/main"><img src="https://img.shields.io/github/last-commit/tomucato/tomucatos-Open-Legend-foundry-system?style=flat-square" alt="Last commit"></a>
  <a href="https://openlegendrpg.com/"><img src="https://img.shields.io/badge/Open%20Legend-RPG-8b0000?style=flat-square" alt="Open Legend RPG"></a>
</p>

<p align="center">
  <a href="https://openlegendrpg.com/community-license"><img src="docs/images/open_legend_licensed_logo_gold.png" alt="Open Legend Licensed Product" width="45%"></a>
</p>

An **unofficial, automation-heavy implementation of the [Open Legend RPG](https://openlegendrpg.com/)** for [Foundry Virtual Tabletop](https://foundryvtt.com/). Build an action once, roll it forever: exploding dice, per-target chat cards with one-click apply buttons, leveled bane/boon effects, live auras, template previews, and a long list of fully automated feats.

![Character sheet](docs/images/character-sheet.png)

---

## Features

### 🎲 Open Legend dice engine

Attribute dice with advantage/disadvantage, exploding dice, and post-roll patches for feats like Vicious Strike and legendary Unfailing items.

### ⚔️ Actions, built once

Damaging, bane, boon, and utility actions with attribute, range, area, and damage type baked in. Generate one straight from a weapon.

### 💬 Smart chat cards

Per-target success/failure, apply damage/bane/boon buttons, and a *Change targets* button that re-resolves the same roll against a new selection.

### ✨ Banes & boons as real effects

Leveled Active Effects with automatic mechanics, a PF2e-style Effects Panel on the canvas, resist rolls, and sustain/duration handling.

### 🧩 Effects on every item type

Banes, boons, feats, perks, flaws, extraordinary items, or plain Effect items carry Active Effects that change many parts of the sheet: attributes, defenses, HP, speed, rolls and more.

- *Ask the user…* lets whoever applies the effect pick the attribute or defense it affects.
- *Only while* conditions make a row apply only in certain situations, such as below half HP, while wielding a weapon, while a given bane is on the token, or against a given damage type.
- *Chosen when applied* leaves a value open until the effect is applied.

### 📜 Macros

- Attach your own macro to any action (drag it onto the action sheet). It runs automatically each time the action is rolled, and gets the roll's data and the rolling character's token.
- Drag attribute rolls, actions, Resist, feat toggles and bane/boon chips to the hotbar.
- The Macros compendium ships ready-made tools (Apply Bane / Boon, Deal Damage, Resist All, Rest All) that stay up to date with the system.

### 🔆 Live auras

Boon auras draw a ring on the canvas and automatically grant boons to allies (or bane-attack enemies) that enter.

### 🎯 Areas & templates

Interactive ghost-template previews with corner snapping, chained line placement, and optional auto-targeting (friends / foes / all).

### 🤖 Automated feats

Battle Trance, Boon Focus, Attack Specialization, Bane Focus, Battlefield Retribution, Energy Resistance, and many more work without manual bookkeeping. See the [feats reference](TUTORIAL.md#13-automated-feats-reference).

### 💎 Extraordinary & legendary items

Items that grant attributes, boons, banes, and properties while equipped, plus legendary properties like Intelligent, Unfailing, and Slaying.

### 👥 Every actor you need

Characters, NPCs, bosses, companions, minions (with the Power Level stat table), mounts/vehicles with damage thresholds, and in-place alternate forms. Parties and encounters group them.

### 🏕️ Party sheet

A *Party* actor puts the whole group on one sheet that players and GM share.

- **Overview:** every member's HP, defenses, attributes, banes and boons, always up to date.
- **Shared stash:** take, give or drag items between the stash and the characters, next to what each member carries and the group's average wealth level.
- **Hangar / Stable:** the party's mounts and vehicles with their stats and pilots.
- **One token for the group:** travel with the party's token, then *Unload* it to put every member on the map around it.
- The GM decides what players see of each other's characters, and who may use the stash.

### 🐉 Encounter planner

An *Encounter* actor tells the GM how hard a fight will be before it starts.

- **Difficulty:** adds up the enemies' levels, compares them with a party actor or a fixed level, and shows whether the fight is Easy, Moderate or Hard, and how many levels are left for each.
- **Bosses and minions** are counted by the rules. Tick *Minion* on any NPC to turn it into minions, which arrive with a quarter of their HP.
- **Onto the map:** drag one enemy at a time, or the whole encounter from the sidebar, and follow the HP of each token on the sheet.

### 🛠️ Generate NPCs

A *Generate NPC* button in the Actors sidebar builds an NPC or Boss from a level and a type, with stats from the build tables and optional prefilled weapons, armor, feats and actions.

### 👁️ Visibility controls

- Invisible and Concealment let you choose which players still see the token, and you can change it later from the Effects Panel.
- Detection Auras (Holy, Unholy, Life, Death, Magic) put a glow on tokens that only the GM and players with a matching Detection boon can see.

### 🎭 Automatic token changes

Alternate forms, Shapeshift and Polymorph swap the token's image and settings (size, scale, anchor, mirroring, opacity) on every scene, and put the original back when the form or effect ends.

### 📚 Full compendiums

Banes, boons, feats, perks, flaws, weapons, armor, extraordinary items, effects, and utility macros.

<p align="center">
  <img src="docs/images/effects-panel.png" alt="Effects panel" width="45%">
  <img src="docs/images/boon-effect-levels.png" alt="Boon effect levels" width="45%">
</p>

## Installation

1. In Foundry VTT, go to **Game Systems → Install System**.
2. Paste this manifest URL into the **Manifest URL** field:

   ```
   https://github.com/tomucato/tomucatos-Open-Legend-foundry-system/releases/latest/download/system.json
   ```

3. Click **Install**, then create a world using the **Tomucato's Open Legend RPG** system.

**Compatibility:** Foundry VTT v11 – v14 (verified on v14).

## Getting started

New to the system? Read the **[User Tutorial](TUTORIAL.md)** — it walks through actors, the sheet, building actions, banes & boons, areas, combat, GM tools, parties, and encounters, with screenshots.

## Contributing

Issues and pull requests are welcome! If you hit a bug or want a rule automated, [open an issue](https://github.com/tomucato/tomucatos-Open-Legend-foundry-system/issues).

## License

The code in this repository is released under the [MIT License](LICENSE).

**Open Legend content:** the rules text and names/descriptions of banes, boons, feats, perks, and flaws in the compendiums belong to the creators of Open Legend and are provided under the [Open Legend Community License](https://openlegendrpg.com/community-license), not MIT. This project is unofficial and is not affiliated with or endorsed by Seventh Sphere Entertainment.

### License Notice

> "This product was created under the Open Legend Community License and contains material that is copyright to Seventh Sphere Entertainment. Such use of Seventh Sphere Entertainment materials in this product is in accordance with the Open Legend Community License and shall not be construed as a challenge to the intellectual property rights reserved by Seventh Sphere Entertainment. Seventh Sphere Entertainment and Open Legend RPG and their respective logos are trademarks of Seventh Sphere Entertainment in the U.S.A. and other countries.
>
> The full-text Open Legend Community License can be found at http://www.openlegendrpg.com/community-license."
