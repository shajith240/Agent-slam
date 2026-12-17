/* Shared helpers for both index.html and match.html.
   Locked contract — list.js and detail.js consume window.Dash and must not
   redefine these functions. Loaded before list.js / detail.js in each page. */
(function () {
  "use strict";

  let _matchesPromise = null;

  function loadMatches() {
    if (!_matchesPromise) {
      _matchesPromise = fetch("data/matches.json")
        .then(function (r) {
          if (!r.ok) throw new Error("Failed to load data/matches.json (" + r.status + ")");
          return r.json();
        })
        .then(function (d) { return d.matches; });
    }
    return _matchesPromise;
  }

  function escapeHtml(str) {
    if (str === null || str === undefined) return "";
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function formatTopic(topic) {
    return topic ? topic : "Connection test — no match topic";
  }

  function formatDuration(seconds) {
    if (seconds === null || seconds === undefined) return "—";
    var m = Math.floor(seconds / 60);
    var s = seconds % 60;
    if (m === 0) return s + "s";
    return m + "m " + s + "s";
  }

  function formatTime(hms) {
    return hms || "—";
  }

  var PHASE_LABELS = {
    opening: "Opening",
    rebuttal_first: "Rebuttal",
    cross_examination: "Cross-exam",
    defense: "Defense",
    closing: "Closing",
  };
  function phaseLabel(phase) {
    if (!phase) return null;
    return PHASE_LABELS[phase] || phase;
  }

  var MODE_LABELS = {
    fast: "Fast",
    normal: "Normal",
    caution: "Caution",
    emergency: "Emergency",
    critical: "Critical",
  };
  function callModeLabel(mode) {
    if (!mode) return null;
    return MODE_LABELS[mode] || mode;
  }

  function modeBadgeClass(mode) {
    if (!mode) return "badge-mode-normal";
    return "badge-mode-" + mode;
  }

  // Renders the persistent left rail's match list into el (a DOM node).
  // activeId: the id of the currently-open match on match.html, or null on index.html.
  function renderRail(el, matches, activeId) {
    if (!matches.length) {
      el.innerHTML = '<p class="note">No transcripts found.</p>';
      return;
    }
    var html = matches
      .slice()
      .reverse() // most recent first
      .map(function (m) {
        var cls = "rail-item" + (m.id === activeId ? " active" : "");
        var errBadge = m.error_count > 0 ? '<span class="err">' + m.error_count + " err</span>" : "";
        var turnInfo = m.turn_count > 0 ? m.turn_count + " turns" : "no turns";
        return (
          '<a class="' + cls + '" href="match.html?id=' + encodeURIComponent(m.id) + '">' +
          '<div class="topic">' + escapeHtml(formatTopic(m.topic)) + "</div>" +
          '<div class="meta"><span>' + escapeHtml(m.date || "") + " " + escapeHtml(m.start_time || "") + "</span>" +
          "<span>" + turnInfo + "</span>" + errBadge + "</div>" +
          "</a>"
        );
      })
      .join("");
    el.innerHTML = html;
  }

  // Wires the rail's filter input: typing filters both the rail list and
  // (optionally) a page-specific table via onFilter(query). Call once per page.
  function wireRailSearch(inputEl, railEl, matches, activeId, onFilter) {
    inputEl.addEventListener("input", function () {
      var q = inputEl.value.trim().toLowerCase();
      var filtered = q
        ? matches.filter(function (m) {
            return formatTopic(m.topic).toLowerCase().indexOf(q) !== -1;
          })
        : matches;
      renderRail(railEl, filtered, activeId);
      if (typeof onFilter === "function") onFilter(q, filtered);
    });
  }

  window.Dash = {
    loadMatches: loadMatches,
    escapeHtml: escapeHtml,
    formatTopic: formatTopic,
    formatDuration: formatDuration,
    formatTime: formatTime,
    phaseLabel: phaseLabel,
    callModeLabel: callModeLabel,
    modeBadgeClass: modeBadgeClass,
    renderRail: renderRail,
    wireRailSearch: wireRailSearch,
  };
})();
