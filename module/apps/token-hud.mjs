/**
 * The Token HUD of the system: Foundry's own, whose "Assign Status Effects"
 * button offers the banes and boons of Open Legend instead of Foundry's status
 * conditions (Dead, Asleep, Prone…), which this system does not use.
 *
 * The button opens a panel listing every bane, then every boon, each with its
 * icon and name: the system compendiums' and the world's own that are not
 * Private. A box above the list narrows it down as you type, and "Clear all"
 * takes every bane and boon off the token.
 *
 * Clicking one opens the dialog that asks for its power level and whatever else
 * it needs, and puts it on the token's actor (module/dialogs/apply-invocation.mjs).
 * One the token carries is lit, with the level it is at. Clicking it takes it off
 * again, as in Foundry's own palette, unless applying it again does something: a
 * stacking bane goes up a level, Invisible and Concealment change who sees,
 * Shapeshift changes shape. A right-click takes any of them off.
 *
 * The token of a party has a button in its place, which puts the tokens of the
 * party's members on the map around it (module/party.mjs, unloadParty).
 */
import { PARTY_TYPE, unloadParty } from "../party.mjs";
import { invocationChoices, applyInvocation, removeInvocation, clearInvocations } from "../dialogs/apply-invocation.mjs";

/** The palette core names "effects": the one behind the Assign Status Effects button. */
const PALETTE = "effects";

const escape = text => foundry.utils.escapeHTML?.(String(text ?? "")) ?? String(text ?? "");

/**
 * Build the Token HUD class on top of the one in use (core's). Called during
 * init, once the core class exists.
 * @returns {typeof foundry.applications.hud.TokenHUD}
 */
export function defineOpenLegendTokenHUD() {
  const Base = CONFIG.Token.hudClass ?? foundry.applications.hud.TokenHUD;

  return class OpenLegendTokenHUD extends Base {

    /** What is typed in the panel's box: kept while the HUD stays on its token. */
    #filter = "";

    /** Foundry's status conditions are not offered: the palette lists banes and boons. @override */
    _getStatusEffectChoices() {
      return {};
    }

    /** @override */
    _configureRenderOptions(options) {
      super._configureRenderOptions(options);
      if ( options.object ) this.#filter = "";      // bound to another token
    }

    /** @override */
    async _onRender(context, options) {
      await super._onRender(context, options);
      if ( this.actor?.type === PARTY_TYPE ) this.#drawUnload();
      else this.#drawInvocations();
    }

    /** On a party's token, the button that unloads its members takes the place of the banes and boons. */
    #drawUnload() {
      this.element.querySelector(`.palette[data-palette="${PALETTE}"]`)?.remove();
      const replaced = this.element.querySelector(`.control-icon[data-palette="${PALETTE}"]`);
      const button = document.createElement("button");
      button.type = "button";
      button.className = "control-icon ol-hud-unload";
      button.dataset.tooltip = "";
      button.setAttribute("aria-label", "Unload the party: place its members on the map");
      button.innerHTML = '<i class="fa-solid fa-people-group" inert></i>';
      button.addEventListener("click", event => {
        event.preventDefault();
        const token = this.object;
        button.disabled = true;      // one unload at a time
        unloadParty(token)
          .catch(err => console.error("OpenLegend | Could not unload the party:", err))
          .finally(() => { button.disabled = false; });
      });
      if ( replaced ) replaced.replaceWith(button);
      else this.element.querySelector(".col.right")?.append(button);
    }

    /**
     * A render puts an open palette back as it was (in core's _postRender): the
     * box in it, drawn anew, gets its cursor back.
     * @override
     */
    async _postRender(context, options) {
      await super._postRender(context, options);
      if ( this.activePalette === PALETTE ) this.#focusFilter();
    }

    /**
     * Opening the palette puts the cursor in its box, so that typing narrows the
     * list at once; core hands the focus back to the canvas at the end of this.
     * @override
     */
    togglePalette(palette, active) {
      super.togglePalette(palette, active);
      if ( this.activePalette === PALETTE ) this.#focusFilter();
    }

    #focusFilter() {
      this.element?.querySelector(".ol-hud-invocations-filter")?.focus({ preventScroll: true });
    }

    /** Fill the palette with the banes and boons. */
    #drawInvocations() {
      const palette = this.element?.querySelector(`.palette[data-palette="${PALETTE}"]`);
      if ( !palette ) return;
      const button = this.element.querySelector(`.control-icon[data-palette="${PALETTE}"]`);
      button?.setAttribute("aria-label", "Assign Banes & Boons");

      const actor = this.actor;
      const { banes, boons } = invocationChoices(actor);
      const entry = e => {
        // What a click does is said by the tooltip, under the name.
        const level = e.level ? ` (level ${e.level})` : "";
        const state = !e.carried ? `Click to ${e.kind === "bane" ? "apply" : "grant"}`
          : e.again ? `On the token${level}. Click to ${e.again}, right-click to remove`
          : `On the token${level}. Click to remove`;
        const tooltip = `<strong>${escape(e.name)}</strong><br>${escape(state)}`;
        return `
          <a class="ol-hud-invocation${e.carried ? " active" : ""}" role="button" data-uuid="${escape(e.uuid)}" data-kind="${e.kind}"
             data-name="${escape(e.name)}"${e.carried ? " data-carried" : ""}${e.again ? " data-again" : ""}
             data-tooltip-html="${escape(tooltip)}" data-tooltip-direction="UP">
            <img src="${escape(e.img || "icons/svg/aura.svg")}" alt=""/>
            <span class="ol-hud-invocation-name">${escape(e.name)}</span>
            ${(e.carried && e.level) ? `<span class="ol-hud-invocation-level">${e.level}</span>` : ""}
          </a>`;
      };
      const section = (label, icon, entries) => entries.length ? `
        <section class="ol-hud-invocations-group">
          <h4><i class="fas ${icon}" inert></i> ${label}</h4>
          <div class="ol-hud-invocations-grid">${entries.map(entry).join("")}</div>
        </section>` : "";

      palette.classList.remove("status-effects");
      palette.classList.add("ol-hud-invocations");
      palette.innerHTML = !actor ? `<p class="ol-hud-invocations-empty">This token has no actor to put a bane or boon on.</p>` : `
        <header class="ol-hud-invocations-bar">
          <input type="text" class="ol-hud-invocations-filter" placeholder="Search banes and boons…" autocomplete="off"
                 spellcheck="false" aria-label="Search banes and boons" value="${escape(this.#filter)}"/>
          <button type="button" class="ol-hud-invocations-clear" data-tooltip="Remove every bane and boon from this token"
                  data-tooltip-direction="UP"><i class="fas fa-circle-xmark" inert></i> Clear all</button>
        </header>
        <div class="ol-hud-invocations-list">
          ${section("Banes", "fa-skull", banes)}${section("Boons", "fa-hand-sparkles", boons)}
          <p class="ol-hud-invocations-empty" hidden>No bane or boon matches.</p>
        </div>`;
      if ( !actor ) return;

      const filter = palette.querySelector(".ol-hud-invocations-filter");
      const entries = [...palette.querySelectorAll(".ol-hud-invocation")];
      const narrow = () => {
        const text = filter.value.trim().toLowerCase();
        this.#filter = filter.value;
        for ( const element of entries ) element.hidden = !!text && !element.dataset.name.toLowerCase().includes(text);
        for ( const group of palette.querySelectorAll(".ol-hud-invocations-group") ) {
          group.hidden = !group.querySelector(".ol-hud-invocation:not([hidden])");
        }
        palette.querySelector(".ol-hud-invocations-list > .ol-hud-invocations-empty").hidden = entries.some(e => !e.hidden);
      };
      // A click applies; on one the token carries it removes, unless applying it
      // again does something. `remove` (a right-click) only ever removes.
      const act = (element, remove = false) => {
        const { uuid, kind, name } = element.dataset;
        const carried = "carried" in element.dataset;
        const again = "again" in element.dataset;
        let work = null;
        if ( carried && (remove || !again) ) work = removeInvocation(this.actor, kind, name);
        else if ( !remove ) {
          this.togglePalette(PALETTE, false);
          work = applyInvocation(this.actor, uuid);
        }
        work?.catch(err => console.error("OpenLegend | Could not change the token's banes and boons:", err));
      };

      // The HUD is a form that saves its fields to the token as they change: the
      // box is not one of them.
      palette.addEventListener("change", event => event.stopPropagation());
      filter.addEventListener("input", narrow);
      filter.addEventListener("keydown", event => {
        // Enter takes the first one listed; it never submits the HUD. Escape empties the box.
        if ( event.key === "Enter" ) {
          event.preventDefault();
          const first = entries.find(element => !element.hidden);
          if ( first && filter.value.trim() ) act(first);
        }
        else if ( (event.key === "Escape") && filter.value ) {
          event.preventDefault();
          event.stopPropagation();
          filter.value = "";
          narrow();
        }
      });
      for ( const element of entries ) {
        element.addEventListener("click", event => { event.preventDefault(); act(element); });
        element.addEventListener("contextmenu", event => { event.preventDefault(); event.stopPropagation(); act(element, true); });
      }
      palette.querySelector(".ol-hud-invocations-clear").addEventListener("click", event => {
        event.preventDefault();
        clearInvocations(this.actor)
          .catch(err => console.error("OpenLegend | Could not clear the token's banes and boons:", err));
      });
      narrow();
    }
  };
}
