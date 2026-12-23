(function () {
  "use strict";

  var PRODUCTS = ["Grok Build", "Grok Bot", "Grok"];
  var IST = "Asia/Kolkata";
  var STORAGE_PREFIX = "grok-changelog-watch";

  var timelineEl = document.getElementById("timeline");
  var searchEl = document.getElementById("search");
  var chips = Array.prototype.slice.call(document.querySelectorAll(".chip"));
  var lastCheckedEl = document.getElementById("last-checked");
  var demoBannerEl = document.getElementById("demo-banner");
  var visitBannerEl = document.getElementById("visit-banner");
  var resultCountEl = document.getElementById("result-count");
  var filtersForm = document.getElementById("filters");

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

  function setLastChecked(status) {
    if (!status || !status.last_checked) {
      lastCheckedEl.removeAttribute("datetime");
      lastCheckedEl.textContent = "Not checked yet";
      return;
    }

    var parsed = parseIstTimestamp(status.last_checked);
    if (!parsed) {
      lastCheckedEl.removeAttribute("datetime");
      lastCheckedEl.textContent = String(status.last_checked);
      return;
    }

    lastCheckedEl.dateTime = parsed.toISOString();
    var label = formatIst(parsed);
    if (typeof status.items_added === "number") {
      label +=
        " · " +
        status.items_added +
        (status.items_added === 1 ? " update added" : " updates added");
    }
    lastCheckedEl.textContent = label;
  }

  function renderEmpty(title, body) {
    timelineEl.innerHTML = "";
    var section = document.createElement("section");
    section.className = "empty-state";
    var heading = document.createElement("h2");
    heading.textContent = title;
    var paragraph = document.createElement("p");
    paragraph.textContent = body;
    section.appendChild(heading);
    section.appendChild(paragraph);
    timelineEl.appendChild(section);
  }

  function renderError(message) {
    timelineEl.innerHTML = "";
    var section = document.createElement("section");
    section.className = "error-state";
    var heading = document.createElement("h2");
    heading.textContent = "Updates could not be loaded";
    var paragraph = document.createElement("p");
    paragraph.textContent = message;
    section.appendChild(heading);
    section.appendChild(paragraph);
    timelineEl.appendChild(section);
  }

  function renderItem(item) {
    var li = document.createElement("li");
    var article = document.createElement("article");
    article.className = "item";

    var meta = document.createElement("div");
    meta.className = "item-meta";

    var product = document.createElement("span");
    product.className = "product";
    product.dataset.product = item.product;
    product.textContent = item.product;
    meta.appendChild(product);

    if (state.newKeys[itemKey(item)]) {
      var badge = document.createElement("span");
      badge.className = "new-badge";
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
    link.textContent = "View source";
    link.setAttribute("aria-label", "View source for " + heading.textContent + " (opens in a new tab)");
    article.appendChild(link);

    li.appendChild(article);
    return li;
  }

  function render() {
    timelineEl.setAttribute("aria-busy", state.loaded ? "false" : "true");

    if (!state.loaded) {
      resultCountEl.textContent = "";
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
      renderEmpty(
        "First updates arrive soon",
        "A Grok Bot routine checks public Grok sources each day. When the first real updates are collected, they will appear on this timeline."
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
      renderEmpty("No matching updates", body);
      return;
    }

    resultCountEl.textContent =
      visible.length === 1 ? "1 update" : visible.length + " updates";

    var groups = groupByDay(visible);
    timelineEl.innerHTML = "";

    groups.forEach(function (group) {
      var section = document.createElement("section");
      section.className = "day-group";

      var heading = document.createElement("h2");
      heading.className = "day-heading";
      heading.id = "day-" + group.date;
      heading.textContent = formatDay(group.date);
      section.appendChild(heading);

      var list = document.createElement("ol");
      list.className = "day-list";
      list.setAttribute("aria-labelledby", heading.id);

      group.items.forEach(function (item) {
        list.appendChild(renderItem(item));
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

  function load() {
    state.demo = isDemoMode();
    demoBannerEl.hidden = !state.demo;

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

  filtersForm.addEventListener("submit", function (event) {
    event.preventDefault();
  });

  load();
})();
