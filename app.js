(function () {
  "use strict";

  var PRODUCTS = ["Grok Build", "Grok Bot", "Grok"];
  var IST = "Asia/Kolkata";
  var STORAGE_PREFIX = "grok-changelog-watch";
  var OTHER_PROJECTS = [
    { name: "Grok Polyglot Notes", href: "https://lim792.github.io/grok-polyglot-notes/" },
    { name: "Grok Fact Check Desk", href: "https://lim792.github.io/grok-fact-check-desk/" },
    { name: "AI Model Tracker", href: "https://lim792.github.io/ai-model-tracker/" },
    { name: "AI Price Finder", href: "https://lim792.github.io/ai-price-finder/" },
  ];

  var timelineEl = document.getElementById("timeline");
  var searchEl = document.getElementById("search");
  var searchClearEl = document.getElementById("search-clear");
  var chips = Array.prototype.slice.call(document.querySelectorAll(".chip"));
  var lastCheckedEl = document.getElementById("last-checked");
  var footerLastCheckedEl = document.getElementById("footer-last-checked");
  var demoBannerEl = document.getElementById("demo-banner");
  var visitBannerEl = document.getElementById("visit-banner");
  var resultCountEl = document.getElementById("result-count");
  var resetFiltersEl = document.getElementById("reset-filters");
  var filtersForm = document.getElementById("filters");
  var statUpdatesEl = document.getElementById("stat-updates");
  var statCheckedEl = document.getElementById("stat-checked");
  var statProductsEl = document.getElementById("stat-products");
  var statusDotEl = document.getElementById("status-dot");
  var headerEl = document.getElementById("site-header");
  var projectsToggleEl = document.getElementById("projects-toggle");
  var projectsMenuEl = document.getElementById("projects-menu");

  var state = {
    demo: false,
    items: [],
    status: null,
    product: "all",
    query: "",
    newKeys: {},
    loaded: false,
    error: null,
  };

  function isDemoMode() {
    return new URLSearchParams(window.location.search).get("demo") === "1";
  }

  function storageKey(name) {
    return STORAGE_PREFIX + ":" + (state.demo ? "demo:" : "") + name;
  }

  function itemKey(item) {
    return [item.date, item.product, item.source_url, item.title || "", item.summary].join("\u0001");
  }

  function isValidItem(item) {
    return (
      item &&
      typeof item.date === "string" &&
      /^\d{4}-\d{2}-\d{2}$/.test(item.date) &&
      PRODUCTS.indexOf(item.product) !== -1 &&
      typeof item.summary === "string" &&
      item.summary.trim() !== "" &&
      typeof item.source_url === "string" &&
      item.source_url.trim() !== ""
    );
  }

  function parseJsonResponse(response) {
    if (!response.ok) {
      var error = new Error("Request failed");
      error.status = response.status;
      throw error;
    }
    return response.json();
  }

  function fetchJson(path) {
    return fetch(path, { cache: "no-store" }).then(parseJsonResponse);
  }

  function fetchStatus(path) {
    return fetch(path, { cache: "no-store" }).then(function (response) {
      if (response.status === 404) {
        return null;
      }
      return parseJsonResponse(response);
    });
  }

  function formatDay(isoDate) {
    var parts = isoDate.split("-");
    var date = new Date(Date.UTC(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2])));
    return new Intl.DateTimeFormat("en-GB", {
      weekday: "long",
      day: "numeric",
      month: "long",
      year: "numeric",
      timeZone: "UTC",
    }).format(date);
  }

  function formatRailDate(isoDate) {
    var parts = isoDate.split("-");
    var date = new Date(Date.UTC(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2])));
    return new Intl.DateTimeFormat("en-GB", {
      day: "numeric",
      month: "long",
      timeZone: "UTC",
    }).format(date);
  }

  function parseIstTimestamp(value) {
    if (typeof value !== "string" || !value.trim()) {
      return null;
    }
    var trimmed = value.trim();
    var parsed = new Date(trimmed);
    if (!isNaN(parsed.getTime())) {
      return parsed;
    }
    var match = trimmed.match(
      /^(\d{4}-\d{2}-\d{2})[ T](\d{2}:\d{2}(?::\d{2})?)(?:\s*IST)?$/i
    );
    if (!match) {
      return null;
    }
    var fallback = new Date(match[1] + "T" + match[2] + "+05:30");
    return isNaN(fallback.getTime()) ? null : fallback;
  }

  function formatIst(date) {
    return (
      new Intl.DateTimeFormat("en-GB", {
        timeZone: IST,
        day: "numeric",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        hour12: false,
      }).format(date) + " IST"
    );
  }

  function formatIstShort(date) {
    return new Intl.DateTimeFormat("en-GB", {
      timeZone: IST,
      day: "numeric",
      month: "short",
    }).format(date);
  }

  function readSeenKeys() {
    try {
      var raw = window.localStorage.getItem(storageKey("seen"));
      if (!raw) {
        return null;
      }
      var parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : null;
    } catch (error) {
      return null;
    }
  }

  function writeSeenKeys(keys) {
    try {
      window.localStorage.setItem(storageKey("seen"), JSON.stringify(keys));
      window.localStorage.setItem(storageKey("lastVisit"), new Date().toISOString());
    } catch (error) {
      // Private browsing can block storage; the timeline still works.
    }
  }

  function markNewItems(items) {
    var seen = readSeenKeys();
    var currentKeys = items.map(itemKey);
    state.newKeys = {};

    if (seen) {
      var seenSet = {};
      seen.forEach(function (key) {
        seenSet[key] = true;
      });
      currentKeys.forEach(function (key) {
        if (!seenSet[key]) {
          state.newKeys[key] = true;
        }
      });
    }

    writeSeenKeys(currentKeys);
  }

  function matchesQuery(item, query) {
    if (!query) {
      return true;
    }
    var haystack = ((item.title || "") + " " + item.summary).toLowerCase();
    return haystack.indexOf(query) !== -1;
  }

  function filteredItems() {
    var query = state.query.trim().toLowerCase();
    return state.items.filter(function (item) {
      var productOk = state.product === "all" || item.product === state.product;
      return productOk && matchesQuery(item, query);
    });
  }

  function groupByDay(items) {
    var groups = [];
    var indexByDate = {};

    items.forEach(function (item) {
      if (!indexByDate[item.date] && indexByDate[item.date] !== 0) {
        indexByDate[item.date] = groups.length;
        groups.push({ date: item.date, items: [] });
      }
      groups[indexByDate[item.date]].items.push(item);
    });

    groups.sort(function (a, b) {
      return a.date < b.date ? 1 : a.date > b.date ? -1 : 0;
    });

    groups.forEach(function (group) {
      group.items.reverse();
    });

    return groups;
  }

  function filtersActive() {
    return state.product !== "all" || state.query.trim() !== "";
  }

  function setTimeEl(el, status) {
    if (!el) {
      return { label: "Not checked yet", parsed: null };
    }

    if (!status || !status.last_checked) {
      el.removeAttribute("datetime");
      el.textContent = "Not checked yet";
      return { label: "Not checked yet", parsed: null };
    }

    var parsed = parseIstTimestamp(status.last_checked);
    if (!parsed) {
      el.removeAttribute("datetime");
      el.textContent = String(status.last_checked);
      return { label: String(status.last_checked), parsed: null };
    }

    el.dateTime = parsed.toISOString();
    var label = formatIst(parsed);
    el.textContent = label;
    return { label: label, parsed: parsed };
  }

  function setLastChecked(status) {
    var result = setTimeEl(lastCheckedEl, status);
    var footerResult = setTimeEl(footerLastCheckedEl, status);

    if (result.parsed && typeof status.items_added === "number") {
      lastCheckedEl.textContent =
        result.label +
        " · " +
        status.items_added +
        (status.items_added === 1 ? " update added" : " updates added");
    }

    if (statCheckedEl) {
      statCheckedEl.textContent = result.parsed ? formatIstShort(result.parsed) : footerResult.label;
    }

    if (statusDotEl) {
      statusDotEl.classList.toggle("is-idle", !result.parsed);
    }
  }

  function updateStats() {
    if (!state.loaded || state.error) {
      if (statUpdatesEl) statUpdatesEl.textContent = "—";
      return;
    }

    var count = state.items.length;
    if (statUpdatesEl) {
      statUpdatesEl.textContent = String(count);
    }
    if (statProductsEl) {
      statProductsEl.textContent = String(PRODUCTS.length);
    }
  }

  function updateFilterChrome() {
    var active = filtersActive();
    if (resetFiltersEl) {
      resetFiltersEl.hidden = !active;
    }
    if (searchClearEl) {
      searchClearEl.hidden = searchEl.value === "";
    }
  }

  function projectLinks() {
    var list = document.createElement("ul");
    list.className = "empty-links";
    OTHER_PROJECTS.forEach(function (project) {
      var li = document.createElement("li");
      var link = document.createElement("a");
      link.href = project.href;
      link.textContent = project.name;
      li.appendChild(link);
      list.appendChild(li);
    });
    return list;
  }

  function iconCircle(kind) {
    var wrap = document.createElement("div");
    wrap.className = kind === "error" ? "error-icon" : "empty-icon";
    wrap.setAttribute("aria-hidden", "true");
    wrap.innerHTML =
      kind === "error"
        ? '<svg width="20" height="20" viewBox="0 0 20 20" fill="none"><circle cx="10" cy="10" r="7.25" stroke="currentColor" stroke-width="1.5"/><path d="M10 6.5v4.2M10 13.4h.01" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>'
        : '<svg width="20" height="20" viewBox="0 0 20 20" fill="none"><rect x="3.5" y="4.5" width="13" height="12" rx="2" stroke="currentColor" stroke-width="1.5"/><path d="M3.5 8h13M7 3.5v2.5M13 3.5v2.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>';
    return wrap;
  }

  function renderEmpty(title, body, options) {
    options = options || {};
    timelineEl.innerHTML = "";
    var section = document.createElement("section");
    section.className = "empty-state";
    section.appendChild(iconCircle("empty"));
    var heading = document.createElement("h2");
    heading.textContent = title;
    var paragraph = document.createElement("p");
    paragraph.textContent = body;
    section.appendChild(heading);
    section.appendChild(paragraph);
    if (options.links) {
      section.appendChild(projectLinks());
    }
    if (options.reset) {
      var button = document.createElement("button");
      button.type = "button";
      button.className = "secondary-btn";
      button.textContent = "Reset filters";
      button.addEventListener("click", resetFilters);
      section.appendChild(button);
    }
    timelineEl.appendChild(section);
  }

  function renderError(message) {
    timelineEl.innerHTML = "";
    var section = document.createElement("section");
    section.className = "error-state";
    section.appendChild(iconCircle("error"));
    var heading = document.createElement("h2");
    heading.textContent = "Updates could not be loaded";
    var paragraph = document.createElement("p");
    paragraph.textContent = message;
    var button = document.createElement("button");
    button.type = "button";
    button.className = "secondary-btn";
    button.textContent = "Try again";
    button.addEventListener("click", load);
    section.appendChild(heading);
    section.appendChild(paragraph);
    section.appendChild(button);
    timelineEl.appendChild(section);
  }

  function renderLoading() {
    timelineEl.innerHTML =
      '<div class="skeleton-list" aria-hidden="true"><div class="skeleton-row"></div><div class="skeleton-row"></div><div class="skeleton-row"></div></div>';
  }

  function renderItem(item, index) {
    var li = document.createElement("li");
    var article = document.createElement("article");
    var isNew = Boolean(state.newKeys[itemKey(item)]);
    article.className = isNew ? "item is-new" : "item";
    article.style.setProperty("--stagger", String(index));

    var dot = document.createElement("span");
    dot.className = "item-dot";
    dot.setAttribute("aria-hidden", "true");
    article.appendChild(dot);

    var meta = document.createElement("div");
    meta.className = "item-meta";

    var product = document.createElement("span");
    product.className = "badge product";
    product.dataset.product = item.product;
    product.textContent = item.product;
    meta.appendChild(product);

    if (isNew) {
      var badge = document.createElement("span");
      badge.className = "badge new-badge";
      badge.textContent = "New since your last visit";
      meta.appendChild(badge);
    }

    article.appendChild(meta);

    var heading = document.createElement("h3");
    heading.textContent = item.title && item.title.trim() ? item.title : item.summary;
    article.appendChild(heading);

    if (item.title && item.title.trim()) {
      var summary = document.createElement("p");
      summary.textContent = item.summary;
      article.appendChild(summary);
    }

    var link = document.createElement("a");
    link.className = "source-link";
    link.href = item.source_url;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.textContent = "Source ↗";
    link.setAttribute("aria-label", "View source for " + heading.textContent + " (opens in a new tab)");
    article.appendChild(link);

    li.appendChild(article);
    return li;
  }

  function render() {
    timelineEl.setAttribute("aria-busy", state.loaded ? "false" : "true");
    updateFilterChrome();
    updateStats();

    if (!state.loaded) {
      resultCountEl.textContent = "";
      renderLoading();
      return;
    }

    if (state.error) {
      resultCountEl.textContent = "";
      visitBannerEl.hidden = true;
      renderError(state.error);
      return;
    }

    var newCount = Object.keys(state.newKeys).length;
    if (newCount > 0) {
      visitBannerEl.hidden = false;
      visitBannerEl.textContent =
        newCount === 1
          ? "1 update is new since your last visit."
          : newCount + " updates are new since your last visit.";
    } else {
      visitBannerEl.hidden = true;
      visitBannerEl.textContent = "";
    }

    if (state.items.length === 0) {
      resultCountEl.textContent = "";
      var checked = state.status && state.status.last_checked;
      renderEmpty(
        checked ? "No updates collected yet" : "First updates arrive soon",
        checked
          ? "A Grok Bot routine checks public Grok sources each morning. When a real product change is found, it will appear on this timeline with a link to the source."
          : "The first daily check has not run yet. When real updates are collected, they will appear on this timeline.",
        { links: true }
      );
      return;
    }

    var visible = filteredItems();
    if (visible.length === 0) {
      resultCountEl.textContent = "No matching updates";
      var hasQuery = state.query.trim() !== "";
      var hasFilter = state.product !== "all";
      var body = "Try another product filter or a shorter search.";
      if (hasFilter && !hasQuery) {
        body = "No updates for " + state.product + " match the current view.";
      } else if (hasQuery && !hasFilter) {
        body = "No titles or summaries match “" + state.query.trim() + "”.";
      }
      renderEmpty("No matching updates", body, { reset: true });
      return;
    }

    resultCountEl.textContent =
      visible.length === state.items.length
        ? visible.length === 1
          ? "1 update shown"
          : visible.length + " updates shown"
        : visible.length + " of " + state.items.length + " updates shown";

    var groups = groupByDay(visible);
    timelineEl.innerHTML = "";
    var itemIndex = 0;

    groups.forEach(function (group) {
      var section = document.createElement("section");
      section.className = "day-group";

      var heading = document.createElement("h2");
      heading.className = "day-heading";
      heading.id = "day-" + group.date;
      var time = document.createElement("time");
      time.dateTime = group.date;
      time.textContent = formatRailDate(group.date);
      time.title = formatDay(group.date);
      heading.appendChild(time);
      section.appendChild(heading);

      var list = document.createElement("ol");
      list.className = "day-list";
      list.setAttribute("aria-labelledby", heading.id);

      group.items.forEach(function (item) {
        list.appendChild(renderItem(item, itemIndex));
        itemIndex += 1;
      });

      section.appendChild(list);
      timelineEl.appendChild(section);
    });
  }

  function setProduct(product) {
    state.product = product;
    chips.forEach(function (chip) {
      chip.setAttribute("aria-pressed", chip.dataset.product === product ? "true" : "false");
    });
    render();
  }

  function resetFilters() {
    state.query = "";
    searchEl.value = "";
    setProduct("all");
    searchEl.focus();
  }

  function setProjectsOpen(open) {
    if (!projectsToggleEl || !projectsMenuEl) {
      return;
    }
    projectsToggleEl.setAttribute("aria-expanded", open ? "true" : "false");
    projectsMenuEl.hidden = !open;
  }

  function load() {
    state.demo = isDemoMode();
    state.loaded = false;
    state.error = null;
    demoBannerEl.hidden = !state.demo;
    render();

    var changesPath = state.demo ? "data/demo-changes.json" : "data/changes.json";
    var statusPath = state.demo ? "data/demo-status.json" : "data/status.json";

    Promise.all([fetchJson(changesPath), fetchStatus(statusPath)])
      .then(function (results) {
        var changes = results[0];
        var status = results[1];

        if (!Array.isArray(changes)) {
          throw new Error("The updates file is not a list.");
        }

        state.items = changes.filter(isValidItem);
        state.status = status;
        state.loaded = true;
        state.error = null;
        setLastChecked(status);
        markNewItems(state.items);
        render();
      })
      .catch(function () {
        state.loaded = true;
        state.error = state.demo
          ? "The demo sample files could not be read. Check that data/demo-changes.json is present."
          : "The updates file could not be read. Check that data/changes.json is present.";
        setLastChecked(null);
        render();
      });
  }

  chips.forEach(function (chip) {
    chip.addEventListener("click", function () {
      setProduct(chip.dataset.product);
    });
  });

  searchEl.addEventListener("input", function () {
    state.query = searchEl.value;
    render();
  });

  if (searchClearEl) {
    searchClearEl.addEventListener("click", function () {
      state.query = "";
      searchEl.value = "";
      render();
      searchEl.focus();
    });
  }

  if (resetFiltersEl) {
    resetFiltersEl.addEventListener("click", resetFilters);
  }

  filtersForm.addEventListener("submit", function (event) {
    event.preventDefault();
  });

  if (projectsToggleEl) {
    projectsToggleEl.addEventListener("click", function () {
      var open = projectsToggleEl.getAttribute("aria-expanded") !== "true";
      setProjectsOpen(open);
    });
  }

  document.addEventListener("keydown", function (event) {
    if (event.key === "Escape") {
      setProjectsOpen(false);
    }
  });

  document.addEventListener("click", function (event) {
    if (!projectsMenuEl || projectsMenuEl.hidden) {
      return;
    }
    if (projectsMenuEl.contains(event.target) || projectsToggleEl.contains(event.target)) {
      return;
    }
    setProjectsOpen(false);
  });

  window.addEventListener(
    "scroll",
    function () {
      if (headerEl) {
        headerEl.classList.toggle("is-scrolled", window.scrollY > 4);
      }
    },
    { passive: true }
  );

  load();
})();
