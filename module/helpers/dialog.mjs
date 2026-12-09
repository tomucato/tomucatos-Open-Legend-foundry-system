/**
 * The dialog every Open Legend prompt is built with: Foundry's DialogV2, in the
 * system's one dialog style (the purple title bar, parchment or dark body, gold
 * borders and labelled rows first drawn for the Shapeshift dialog — the
 * `.ol-dialog` rules in css/openlegend.css), and with every <select> of its
 * content turned into a searchable box (helpers/searchable-select.mjs).
 *
 * Used exactly like DialogV2 — `OpenLegendDialog.wait({...})`, `.confirm`,
 * `.prompt`, `.input` — so a new dialog looks like the others without doing
 * anything for it. A dialog's own classes are added to the shared ones.
 *
 * The selects are enhanced AFTER the dialog's own `render` callback has run, so
 * a dialog that sets up one of its boxes itself (its own placeholder, say) keeps
 * what it chose. A select marked `data-native` is left as it is.
 */
import { searchableSelect } from "./searchable-select.mjs";

const { DialogV2 } = foundry.applications.api;

export class OpenLegendDialog extends DialogV2 {

  /**
   * The shared classes, and a set width: without one a dialog is as wide as its
   * longest sentence, so each came out a different size. Text wraps instead; a
   * dialog that needs more room gives its own `position.width`.
   * @override
   */
  static DEFAULT_OPTIONS = {
    classes: ["openlegend", "ol-defense-report", "ol-dialog"],
    position: { width: 440 }
  };

  /** @override */
  static async wait({ render, ...config } = {}) {
    return super.wait({
      ...config,
      render: (event, dialog) => {
        if ( render instanceof Function ) render(event, dialog);
        OpenLegendDialog.enhance(dialog.element);
      }
    });
  }

  /**
   * Turn the selects under an element into searchable boxes, now and whenever
   * the dialog adds one later (a row per summoned creature, say). The option
   * without a value ("— None —") stays pickable, so a choice can be taken back.
   * @param {HTMLElement} root
   */
  static enhance(root) {
    if ( !root ) return;
    const run = () => {
      for ( const select of root.querySelectorAll("select:not([multiple]):not([data-native])") ) {
        searchableSelect(select, { allowEmpty: true });
      }
    };
    run();
    if ( root.dataset.olEnhanced ) return;
    root.dataset.olEnhanced = "1";
    // Runs after the code that added the select, which may set its box up itself.
    new MutationObserver(run).observe(root, { childList: true, subtree: true });
  }

  /**
   * Dress a dialog that was NOT opened through this class but is the system's
   * all the same: a plain DialogV2 carrying the `openlegend` class, which is how
   * the macros of the system's compendium (and the copies of them in a world)
   * open theirs. Bound to the renderDialogV2 hook, which runs after the dialog's
   * own render callback.
   * @param {DialogV2} app
   * @param {HTMLElement} [element]
   */
  static adopt(app, element = app?.element) {
    if ( (app instanceof OpenLegendDialog) || !element?.classList?.contains("openlegend") ) return;
    element.classList.add("ol-defense-report", "ol-dialog");
    OpenLegendDialog.enhance(element);
  }
}
