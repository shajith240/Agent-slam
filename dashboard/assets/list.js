/* List view for match overview dashboard.
   Populates rail, stat tiles, and match table from dashboard/data/matches.json
   Wires search filtering across both rail and table.
   No dependencies beyond shared.js (window.Dash). */

(function () {
  "use strict";

  var railEl = document.getElementById("rail-list");
  var statStripEl = document.getElementById("stat-strip");
  var tableBodyEl = document.getElementById("matches-tbody");
  var searchInputEl = document.getElementById("rail-search");

  // Load matches and initialize page
  Dash.loadMatches()
    .then(function (matches) {
      // Render the left rail with all matches
      Dash.renderRail(railEl, matches, null);

      // Build and render aggregate stat tiles
      renderStatTiles(statStripEl, matches);

      // Render initial match table
      renderMatchTable(tableBodyEl, matches);

      // Wire up search filtering
      // onFilter callback re-renders table when rail search changes
      Dash.wireRailSearch(
        searchInputEl,
        railEl,
        matches,
        null,
        function (query, filteredMatches) {
          renderMatchTable(tableBodyEl, filteredMatches);
        }
      );
    })
    .catch(function (err) {
      // Handle loading error explicitly
      railEl.innerHTML =
        '<div class="error-line">Failed to load matches.json</div>' +
        '<p class="note">' +
        Dash.escapeHtml(err.message || "Unknown error") +
        "</p>";

      statStripEl.innerHTML =
        '<div class="error-line">Unable to compute stats — data unavailable.</div>';
      tableBodyEl.innerHTML =
        '<tr><td colspan="7" class="error-line">Unable to load match data.</td></tr>';
    });

  /* renderStatTiles: compute real aggregate statistics from the Match array
     and render stat tiles into the stat-strip container. */
  function renderStatTiles(container, matches) {
    var stats = computeAggregateStats(matches);

    var html = [
      renderStatTile(stats.totalMatches + "", "All matches"),
      renderStatTile(stats.realTurns + "", "Total turns"),
      renderStatTile("$" + stats.totalCost.toFixed(2), "Est. API cost"),
      renderStatTile(stats.totalErrors + "", "Server errors"),
      renderStatTile(stats.avgResponseTime, "Avg response time"),
      renderStatTile(stats.matchesWithUsage + "", "Matches w/ usage data"),
    ].join("");

    container.innerHTML = html;
  }

  /* computeAggregateStats: derive real stats from the Match array.
     Returns object with:
     - totalMatches: count of all matches
     - realTurns: sum of turn_count (actual debate activity, not connection tests)
     - totalCost: sum of usage.est_cost_usd (sum of null-safe values)
     - totalErrors: sum of error_count
     - avgResponseTime: formatted average of avg_response_time_s (non-null values)
     - matchesWithUsage: count of matches where usage is not null */
  function computeAggregateStats(matches) {
    var totalMatches = matches.length;
    var realTurns = 0;
    var totalCost = 0;
    var totalErrors = 0;
    var responseTimes = [];
    var matchesWithUsage = 0;

    for (var i = 0; i < matches.length; i++) {
      var m = matches[i];

      // Sum real turns (debate activity)
      if (m.turn_count != null) {
        realTurns += m.turn_count;
      }

      // Sum errors
      if (m.error_count != null) {
        totalErrors += m.error_count;
      }

      // Sum API cost (where recorded)
      if (m.usage && m.usage.est_cost_usd != null) {
        totalCost += m.usage.est_cost_usd;
        matchesWithUsage++;
      }

      // Collect response times (non-null values only)
      if (m.avg_response_time_s != null) {
        responseTimes.push(m.avg_response_time_s);
      }
    }

    // Compute average response time
    var avgResponseTime = "—";
    if (responseTimes.length > 0) {
      var sum = responseTimes.reduce(function (a, b) {
        return a + b;
      }, 0);
      var avg = sum / responseTimes.length;
      avgResponseTime = Dash.formatDuration(Math.round(avg));
    }

    return {
      totalMatches: totalMatches,
      realTurns: realTurns,
      totalCost: totalCost,
      totalErrors: totalErrors,
      avgResponseTime: avgResponseTime,
      matchesWithUsage: matchesWithUsage,
    };
  }

  /* renderStatTile: create a single stat tile (value + label) */
  function renderStatTile(value, label) {
    return (
      '<div class="stat">' +
      '<div class="stat-value">' +
      Dash.escapeHtml(value) +
      "</div>" +
      '<div class="stat-label">' +
      Dash.escapeHtml(label) +
      "</div>" +
      "</div>"
    );
  }

  /* renderMatchTable: render all matches (or filtered subset) into the tbody */
  function renderMatchTable(container, matches) {
    if (!matches || matches.length === 0) {
      container.innerHTML =
        '<tr><td colspan="7" class="note">No matches found.</td></tr>';
      return;
    }

    // Sort by date descending (most recent first)
    var sorted = matches.slice().sort(function (a, b) {
      var aDate = a.date || "";
      var aTime = a.start_time || "";
      var bDate = b.date || "";
      var bTime = b.start_time || "";
      var aStr = aDate + aTime;
      var bStr = bDate + bTime;
      return bStr.localeCompare(aStr);
    });

    var rows = sorted
      .map(function (m) {
        return renderMatchRow(m);
      })
      .join("");

    container.innerHTML = rows;
  }

  /* renderMatchRow: create one <tr> for a match with all cells */
  function renderMatchRow(match) {
    var topic = Dash.formatTopic(match.topic);
    var topicLink = createTopicLink(match.id, topic);
    var date = Dash.escapeHtml(match.date || "—");
    var turns = match.turn_count != null ? match.turn_count : "—";
    var avgResponse = match.avg_response_time_s
      ? Dash.formatDuration(Math.round(match.avg_response_time_s))
      : "—";
    var duration = Dash.formatDuration(match.elapsed_s);
    var cost = createCostCell(match.usage);
    var status = createStatusCell(match);

    return (
      "<tr>" +
      "<td>" +
      topicLink +
      "</td>" +
      "<td>" +
      date +
      "</td>" +
      "<td class='num'>" +
      turns +
      "</td>" +
      "<td class='num'>" +
      avgResponse +
      "</td>" +
      "<td class='num'>" +
      duration +
      "</td>" +
      "<td class='num'>" +
      cost +
      "</td>" +
      "<td>" +
      status +
      "</td>" +
      "</tr>"
    );
  }

  /* createTopicLink: return <a href="match.html?id=...">topic</a> or plaintext */
  function createTopicLink(id, topic) {
    var escaped = Dash.escapeHtml(topic);
    if (!id) {
      return escaped;
    }
    return (
      '<a href="match.html?id=' +
      encodeURIComponent(id) +
      '">' +
      escaped +
      "</a>"
    );
  }

  /* createCostCell: format usage.est_cost_usd or show "—" if null */
  function createCostCell(usage) {
    if (!usage || usage.est_cost_usd == null) {
      return "—";
    }
    return "$" + usage.est_cost_usd.toFixed(4);
  }

  /* createStatusCell: return status badge or plaintext based on turn/error count */
  function createStatusCell(match) {
    if (match.error_count > 0) {
      return (
        '<span class="badge badge-error">' +
        match.error_count +
        " err</span>"
      );
    }
    if (match.turn_count === 0) {
      return '<span class="note">no turns</span>';
    }
    return "OK";
  }
})();
