/* detail.js — Match detail page logic
   Displays a single match's full transcript and stats.
   Depends on shared.js (Dash.*) being loaded first. */
(function () {
  "use strict";

  // Parse id from URL query string (e.g., ?id=20260329_031549)
  var params = new URLSearchParams(window.location.search);
  var matchId = params.get("id");

  var mainEl = document.getElementById("main-content");
  var railListEl = document.getElementById("rail-list");
  var railSearchEl = document.getElementById("rail-search");

  // Load matches and render the rail + main content
  Dash.loadMatches()
    .then(function (matches) {
      // Render the left rail
      Dash.renderRail(railListEl, matches, matchId);
      Dash.wireRailSearch(railSearchEl, railListEl, matches, matchId);

      // If no id in URL, show empty state
      if (!matchId) {
        mainEl.innerHTML =
          '<div class="empty-state">' +
          "Select a match from the list on the left to view its transcript and details." +
          "</div>";
        return;
      }

      // Find the match with this id
      var match = matches.find(function (m) {
        return m.id === matchId;
      });

      // If id doesn't match any real match, show not-found state
      if (!match) {
        mainEl.innerHTML =
          '<div class="empty-state">' +
          "Match not found. Check the ID and try again, or select one from the list." +
          "</div>";
        return;
      }

      // Render the full match detail
      renderMatchDetail(match);
    })
    .catch(function (err) {
      mainEl.innerHTML =
        '<div class="empty-state">' +
        "Error loading matches: " +
        Dash.escapeHtml(err.message) +
        "</div>";
    });

  // Render a single match's full detail into #main-content
  function renderMatchDetail(match) {
    var html = "";

    // Match header block
    html += '<div class="match-header">';
    html += '<div class="topic">' + Dash.escapeHtml(Dash.formatTopic(match.topic)) + "</div>";

    // Key-value rows
    html += '<div class="kv-row">';
    html += '<div>Stance: <b>' + Dash.escapeHtml(match.stance || "—") + "</b></div>";

    var dateTime =
      (match.date ? Dash.escapeHtml(match.date) : "—") +
      " " +
      (match.start_time ? Dash.escapeHtml(match.start_time) : "—");
    html += '<div>Date & Time: <b>' + dateTime + "</b></div>";

    var durationStr =
      (match.elapsed_s !== null && match.elapsed_s !== undefined
        ? Dash.formatDuration(match.elapsed_s)
        : "—") +
      " / " +
      (match.match_duration_s !== null && match.match_duration_s !== undefined
        ? Dash.formatDuration(match.match_duration_s)
        : "—");
    html += '<div>Elapsed / Total: <b>' + durationStr + "</b></div>";

    html +=
      '<div>Turns (Us / Opponent): <b>' +
      (match.us_turn_count !== null && match.us_turn_count !== undefined
        ? match.us_turn_count
        : "—") +
      " / " +
      (match.opponent_turn_count !== null && match.opponent_turn_count !== undefined
        ? match.opponent_turn_count
        : "—") +
      "</b></div>";

    if (match.avg_response_time_s !== null && match.avg_response_time_s !== undefined) {
      html +=
        '<div>Avg Response Time: <b>' +
        match.avg_response_time_s.toFixed(2) +
        "s</b></div>";
    }

    if (match.usage) {
      html += '<div>API Calls: <b>' + match.usage.api_calls + "</b></div>";
      html += '<div>Input Tokens: <b>' + match.usage.input_tokens + "</b></div>";
      html += '<div>Output Tokens: <b>' + match.usage.output_tokens + "</b></div>";
      html +=
        '<div>Est. Cost: <b>$' +
        match.usage.est_cost_usd.toFixed(4) +
        "</b></div>";
    }

    html += "</div>"; // close kv-row
    html += "</div>"; // close match-header

    // Errors section (if any)
    if (match.errors && match.errors.length > 0) {
      html += "<h2>Errors</h2>";
      match.errors.forEach(function (err) {
        var timestamp = err.timestamp ? Dash.escapeHtml(err.timestamp) : "?";
        var message = err.message ? Dash.escapeHtml(err.message) : "";
        html +=
          '<div class="error-line">' + timestamp + " — " + message + "</div>";
      });
    }

    // Transcript section
    html += "<h2>Transcript</h2>";

    if (!match.turns || match.turns.length === 0) {
      html +=
        '<div class="empty-state">' +
        "No recorded turns in this log. (This may be a connection test or the match was cut off before any arguments were exchanged.)" +
        "</div>";
    } else {
      // Render each turn
      match.turns.forEach(function (turn) {
        var speaker = turn.speaker; // "us" or "opponent"
        var turnClass = "turn " + speaker;

        html += '<div class="' + turnClass + '">';
        html += '<div class="turn-head">';

        // Speaker label
        var speakerLabel = speaker === "us" ? "Us" : "Opponent";
        html += '<span class="who">' + speakerLabel + "</span>";

        // Timestamp
        if (turn.timestamp) {
          html += '<span>' + Dash.escapeHtml(turn.timestamp) + "</span>";
        }

        // Character count
        if (turn.chars !== null && turn.chars !== undefined) {
          html += '<span>' + turn.chars + " chars</span>";
        }

        // For "us" turns only: call_mode badge, phase badge, response_time
        if (speaker === "us") {
          if (turn.call_mode) {
            var modeClass = Dash.modeBadgeClass(turn.call_mode);
            var modeLabel = Dash.callModeLabel(turn.call_mode);
            html +=
              '<span class="badge ' +
              modeClass +
              '">' +
              Dash.escapeHtml(modeLabel) +
              "</span>";
          }

          if (turn.phase) {
            var phaseLabel = Dash.phaseLabel(turn.phase);
            html +=
              '<span class="badge badge-phase">' +
              Dash.escapeHtml(phaseLabel) +
              "</span>";
          }

          if (turn.response_time_s !== null && turn.response_time_s !== undefined) {
            html += '<span>' + turn.response_time_s.toFixed(1) + "s</span>";
          }
        }

        html += "</div>"; // close turn-head

        // Turn body: real debate text, escaped, with pre-wrap preserving newlines
        html +=
          '<div class="turn-body">' +
          Dash.escapeHtml(turn.text || "") +
          "</div>";

        html += "</div>"; // close turn
      });
    }

    mainEl.innerHTML = html;
  }
})();
