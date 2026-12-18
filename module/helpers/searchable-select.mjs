/**
 * Turn a <select> into a searchable picker: a text box showing the selected
 * option which, when typed in, lists the options whose label contains the text
 * (those starting with it first). The <select> stays in the DOM, hidden, as the
 * source of truth — its value is set and a "change" event dispatched on a pick, so
 * code reading or listening to the select is unaffected. <optgroup> labels are
 * kept as headings in the list.
 *
 * The box carries a chevron at its right end (drawn in CSS on its wrapper), so it
 * reads as a select box rather than a plain text field; the wrapper has the class
 * `is-open` while the list is shown.
 *
 * The list is attached to <body> and positioned over the page beneath the box
 * (above it when there is no room below), so it neither pushes the surrounding
 * layout nor gets clipped by a window's scrolling content.
 *
 * Keys: ↑/↓ move the highlight, Enter or Tab picks it, Escape closes the list
 * and restores the current selection.
 *
 * The box follows the select from then on: it is disabled while the select is,
 * and shows a value set on the select from code once a "change" event is
 * dispatched on it.
 *
 * An <option> carrying `data-img` is listed with that picture before its label
 * (a bane's or a boon's icon).
 * @param {HTMLSelectElement} select
 * @param {object} [options]
 * @param {string} [options.placeholder]     Placeholder of the search box.
 * @param {boolean} [options.commitExact]    Select an option as soon as the typed
 *                                           text equals its label (e.g. a number).
 * @param {boolean} [options.allowEmpty]     List the option without a value too
 *                                           ("— None —"), so it can be picked
 *                                           again. Left out by default: there it
 *                                           is a prompt, not a choice.
 * @returns {HTMLInputElement|null}  The search box, or null if already enhanced.
 */
export function searchableSelect(select, { placeholder = "Type to search…", commitExact = false, allowEmpty = false } = {}) {
  if ( !select || select.dataset.olSearchable ) return null;
  select.dataset.olSearchable = "1";
  // Hidden by a class, not by `hidden`: code that shows or hides the select
  // itself still can, and the box follows it (see followShown below).
  select.classList.add("ol-search-select-source");

  const wrap = document.createElement("div");
  wrap.className = "ol-search-select";
  const input = document.createElement("input");
  input.type = "text";
  input.autocomplete = "off";
  input.spellcheck = false;
  input.placeholder = placeholder;
  const list = document.createElement("ul");
  list.className = "ol-search-select-list";
  wrap.append(input);
  select.after(wrap);
  const isOpen = () => list.isConnected;

  // An option's label. With `allowEmpty`, the option that has neither a value nor a
  // label (Foundry's blank "none" choice) reads as a dash, so it can be seen and picked.
  const labelOf = option => {
    const text = option?.textContent.trim() ?? "";
    return (allowEmpty && option && !option.value && (text === "")) ? "—" : text;
  };
  // The options that can be listed: those with a value, and with `allowEmpty` the
  // one without.
  const listed = option => !!option && !option.hidden && (allowEmpty || !!option.value);
  const showSelected = () => {
    const option = select.selectedOptions[0];
    input.value = listed(option) ? labelOf(option) : "";
  };
  let matches = [];     // the options listed, in order
  let active = -1;      // index of the highlighted one
  let typing = false;   // true while committing an exact match of the typed text

  const highlight = index => {
    active = matches.length ? Math.max(0, Math.min(matches.length - 1, index)) : -1;
    list.querySelectorAll("li[data-index]").forEach(li => li.classList.toggle("active", Number(li.dataset.index) === active));
  };
  const scrollToActive = () => list.querySelector("li.active")?.scrollIntoView({ block: "nearest" });

  /** Place the list under the box, or above it when there is more room there. */
  const place = () => {
    const rect = input.getBoundingClientRect();
    const below = window.innerHeight - rect.bottom - 8;
    const above = rect.top - 8;
    const up = (below < 160) && (above > below);
    Object.assign(list.style, {
      left: `${rect.left}px`,
      width: `${rect.width}px`,
      top: up ? "auto" : `${rect.bottom + 2}px`,
      bottom: up ? `${window.innerHeight - rect.top + 2}px` : "auto",
      maxHeight: `${Math.max(80, Math.min(240, up ? above : below))}px`
    });
  };

  // While open: a press outside, a resize, or scrolling anything but the list closes it.
  const onOutside = event => {
    if ( (event.type === "scroll") ? (event.target === list) : (wrap.contains(event.target) || list.contains(event.target)) ) return;
    close();
    showSelected();
  };

  /** List the options matching `query` (all of them when it is empty). */
  const open = (query = "") => {
    const q = query.trim().toLowerCase();
    const found = [...select.options].filter(o => listed(o) && labelOf(o).toLowerCase().includes(q));
    // Labels starting with the text come before those merely containing it. Options
    // stay under their <optgroup> heading, so two groups offering the same label
    // (a fantasy and a modern "Sniper") can be told apart while searching.
    const starts = o => (labelOf(o).toLowerCase().startsWith(q) ? 0 : 1);
    const groups = [...select.querySelectorAll("optgroup")];
    const groupOf = o => groups.indexOf(o.parentElement);
    const shown = q ? found.sort((a, b) => (groupOf(a) - groupOf(b)) || (starts(a) - starts(b))) : found;
    // A disabled option stays in the list, greyed out, and cannot be picked.
    matches = shown.filter(o => !o.disabled);
    list.replaceChildren();
    let group = null;
    shown.forEach(option => {
      const parent = option.parentElement;
      const heading = (parent?.tagName === "OPTGROUP") ? parent.label : null;
      if ( heading && (heading !== group) ) {
        const head = document.createElement("li");
        head.className = "ol-search-select-group";
        head.textContent = heading;
        list.append(head);
      }
      group = heading;
      const li = document.createElement("li");
      if ( option.disabled ) li.className = "ol-search-select-disabled";
      else li.dataset.index = matches.indexOf(option);
      li.textContent = labelOf(option);
      if ( option.dataset.img ) {
        const img = document.createElement("img");
        img.src = option.dataset.img;
        img.alt = "";
        li.prepend(img);
        li.classList.add("ol-search-select-pictured");
      }
      list.append(li);
    });
    if ( !shown.length ) {
      const none = document.createElement("li");
      none.className = "ol-search-select-none";
      none.textContent = "No match";
      list.append(none);
    }
    if ( !isOpen() ) {
      wrap.classList.add("is-open");          // turns the chevron over
      document.body.append(list);
      document.addEventListener("pointerdown", onOutside, true);
      document.addEventListener("scroll", onOutside, true);
      window.addEventListener("resize", onOutside);
    }
    place();
    // Typing highlights the best match; just opening highlights the selection.
    // Typed text prefers a label starting with it, in whichever group that is.
    const best = matches.findIndex(o => labelOf(o).toLowerCase().startsWith(q));
    highlight(q ? Math.max(0, best) : Math.max(0, matches.findIndex(o => o.value === select.value)));
    scrollToActive();
  };

  const close = () => {
    wrap.classList.remove("is-open");
    list.remove();
    document.removeEventListener("pointerdown", onOutside, true);
    document.removeEventListener("scroll", onOutside, true);
    window.removeEventListener("resize", onOutside);
    matches = [];
    active = -1;
  };

  const setValue = option => {
    if ( !option || (select.value === option.value) ) return;
    select.value = option.value;
    select.dispatchEvent(new Event("change", { bubbles: true }));
  };

  const pick = option => {
    close();
    setValue(option);
    showSelected();
  };

  input.addEventListener("focus", () => { input.select(); open(); });
  input.addEventListener("click", () => { if ( !isOpen() ) open(); });
  input.addEventListener("input", () => {
    open(input.value);
    if ( !commitExact ) return;
    const typed = input.value.trim().toLowerCase();
    const exact = matches.find(o => labelOf(o).toLowerCase() === typed);
    if ( exact ) { typing = true; setValue(exact); typing = false; }
  });
  input.addEventListener("keydown", event => {
    if ( event.key === "ArrowDown" || event.key === "ArrowUp" ) {
      event.preventDefault();
      if ( !isOpen() ) open();
      else { highlight(active + (event.key === "ArrowDown" ? 1 : -1)); scrollToActive(); }
    }
    else if ( event.key === "Enter" ) {
      if ( !isOpen() ) return;
      // Pick the highlighted option instead of submitting the form.
      event.preventDefault();
      event.stopPropagation();
      pick(matches[active]);
    }
    else if ( event.key === "Escape" ) {
      if ( !isOpen() ) return;
      event.preventDefault();
      event.stopPropagation();
      close();
      showSelected();
    }
  });
  // Leaving the box picks the highlighted match of what was typed, else restores.
  input.addEventListener("blur", () => {
    const typed = input.value.trim() && (input.value.trim() !== labelOf(select.selectedOptions[0]));
    pick(typed ? matches[active] : null);
  });
  // mousedown, not click: it fires before the input's blur closes the list.
  list.addEventListener("mousedown", event => {
    event.preventDefault();
    const li = event.target.closest("li[data-index]");
    if ( li ) pick(matches[Number(li.dataset.index)]);
  });
  // The pointer moves the one highlight, rather than adding a second (hover) one.
  list.addEventListener("mousemove", event => {
    const li = event.target.closest("li[data-index]");
    if ( li && (Number(li.dataset.index) !== active) ) highlight(Number(li.dataset.index));
  });
  // Reflect a value set from outside — but not our own while the user is typing.
  select.addEventListener("change", () => { if ( !typing ) showSelected(); });
  // Code that fills the select in later, or sets its value without a "change"
  // event, is followed too: the box must never show an option that is not the
  // selected one.
  const follow = () => { if ( !typing && (document.activeElement !== input) ) showSelected(); };
  new MutationObserver(follow).observe(select, { childList: true, subtree: true, characterData: true });
  for ( const property of ["value", "selectedIndex"] ) {
    const native = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, property);
    if ( !native?.set ) continue;
    Object.defineProperty(select, property, {
      configurable: true,
      get() { return native.get.call(this); },
      set(value) { native.set.call(this, value); follow(); }
    });
  }
  // Follow the select being disabled or enabled from outside.
  const followDisabled = () => {
    input.disabled = select.disabled;
    if ( select.disabled && isOpen() ) close();
  };
  // And being hidden or shown: by its `hidden` attribute or its inline `display`.
  const followShown = () => {
    wrap.hidden = select.hidden;
    wrap.style.display = select.style.display;
    if ( (select.hidden || (select.style.display === "none")) && isOpen() ) close();
  };
  new MutationObserver(() => { followDisabled(); followShown(); })
    .observe(select, { attributes: true, attributeFilter: ["disabled", "hidden", "style"] });
  followDisabled();
  followShown();

  showSelected();
  return input;
}
