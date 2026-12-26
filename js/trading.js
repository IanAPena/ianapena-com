(function () {
  var DATA_URL = "data/qrzc.json";
  var state = {
    data: null,
    ruleFilter: "all",
    periodFilter: "all",
    symbolFilter: "all"
  };

  var els = {};

  function byId(id) {
    return document.getElementById(id);
  }

  function esc(value) {
    return String(value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function formatR(n, digits) {
    var d = digits == null ? 2 : digits;
    var num = Number(n);
    if (!isFinite(num)) return "n/a";
    var sign = num > 0 ? "+" : num < 0 ? "\u2212" : "";
    return sign + Math.abs(num).toFixed(d) + "R";
  }

  function formatPct(n, digits) {
    var d = digits == null ? 1 : digits;
    var num = Number(n);
    var sign = num > 0 ? "+" : num < 0 ? "\u2212" : "";
    return sign + Math.abs(num).toFixed(d) + "%";
  }

  function formatRank(rank, total) {
    return "#" + Number(rank).toLocaleString("en-US") + " / " + Number(total).toLocaleString("en-US");
  }

  function rClass(n) {
    if (n > 0) return "pos";
    if (n < 0) return "neg";
    return "";
  }

  function winRate(trades) {
    if (!trades.length) return 0;
    var wins = trades.filter(function (t) { return t.netR > 0; }).length;
    return (wins / trades.length) * 100;
  }

  function sumR(trades) {
    return trades.reduce(function (acc, t) { return acc + Number(t.netR); }, 0);
  }

  function latestWeek(data) {
    return data.weeks[data.weeks.length - 1];
  }

  function weekCountLabel(count) {
    return count + (count === 1 ? " Week" : " Weeks");
  }

  function resetWeekNumber(data, week) {
    var n = 0;
    for (var i = 0; i < data.weeks.length; i += 1) {
      if (data.weeks[i].startDate >= data.meta.resetStart) n += 1;
      if (data.weeks[i].id === week.id) return data.weeks[i].startDate >= data.meta.resetStart ? n : 0;
    }
    return 0;
  }

  function formatShortDate(iso) {
    var parts = iso.split("-");
    var months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    return months[Number(parts[1]) - 1] + " " + Number(parts[2]);
  }

  function allLoggedLabel() {
    return "All Logged (" + weekCountLabel(state.data.weeks.length) + ")";
  }

  function resetPeriodLabel() {
    return "50-Day Reset Only (" + formatShortDate(state.data.meta.resetStart) + "+)";
  }

  function previousDarwinWeek(data) {
    for (var i = data.weeks.length - 2; i >= 0; i -= 1) {
      if (data.weeks[i].darwinIA) return data.weeks[i];
    }
    return null;
  }

  function isPreRulesWeek(week, resetStart) {
    return week.endDate < resetStart && week.okTrades === 0;
  }

  function showError(message) {
    els.error.textContent = message;
    els.error.classList.remove("hidden");
    els.app.classList.add("hidden");
  }

  function filteredTrades() {
    var data = state.data;
    var resetStart = data.meta.resetStart;
    return data.trades.filter(function (trade) {
      if (state.periodFilter === "reset" && trade.date < resetStart) return false;
      if (state.symbolFilter !== "all" && trade.symbol !== state.symbolFilter) return false;
      if (state.ruleFilter === "ok" && trade.ruleStatus !== "OK") return false;
      if (state.ruleFilter === "broke" && trade.ruleStatus !== "BROKE") return false;
      return true;
    });
  }

  function periodTrades() {
    var data = state.data;
    var resetStart = data.meta.resetStart;
    return data.trades.filter(function (trade) {
      if (state.periodFilter === "reset" && trade.date < resetStart) return false;
      if (state.symbolFilter !== "all" && trade.symbol !== state.symbolFilter) return false;
      return true;
    });
  }

  function publishedWeekSlice() {
    var data = state.data;
    if (state.symbolFilter !== "all") return null;
    var resetStart = data.meta.resetStart;
    var weeks = data.weeks.filter(function (week) {
      if (state.periodFilter === "reset") return week.startDate >= resetStart;
      return true;
    });
    if (!weeks.length) return null;
    return weeks;
  }

  function contrastStats() {
    var weeks = publishedWeekSlice();
    if (weeks) {
      var okTrades = 0;
      var brokeTrades = 0;
      var okR = 0;
      var brokeR = 0;
      weeks.forEach(function (week) {
        okTrades += week.okTrades;
        brokeTrades += week.brokeTrades;
        okR += week.okR;
        brokeR += week.brokeR;
      });
      var period = periodTrades();
      var okList = period.filter(function (t) { return t.ruleStatus === "OK"; });
      var brokeList = period.filter(function (t) { return t.ruleStatus === "BROKE"; });
      return {
        ok: { trades: okTrades, netR: okR, winRate: winRate(okList) },
        broke: { trades: brokeTrades, netR: brokeR, winRate: winRate(brokeList) }
      };
    }
    var list = periodTrades();
    var ok = list.filter(function (t) { return t.ruleStatus === "OK"; });
    var broke = list.filter(function (t) { return t.ruleStatus === "BROKE"; });
    return {
      ok: { trades: ok.length, netR: sumR(ok), winRate: winRate(ok) },
      broke: { trades: broke.length, netR: sumR(broke), winRate: winRate(broke) }
    };
  }

  function renderHero() {
    var meta = state.data.meta;
    els.resetGoal.textContent = meta.resetGoal;
    els.resetStart.textContent = "Reset started " + formatLongDate(meta.resetStart);
    els.darwinCta.href = meta.darwinexUrl;
  }

  function formatLongDate(iso) {
    var parts = iso.split("-");
    var months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    return months[Number(parts[1]) - 1] + " " + Number(parts[2]) + ", " + parts[0];
  }

  function renderDarwin() {
    var data = state.data;
    var latest = data.meta.latestDarwinIA;
    var prevWeek = previousDarwinWeek(data);
    var line = 75;
    var vsLine = latest.rating - line;
    els.darwinRating.textContent = latest.rating.toFixed(2);
    els.darwinRating.className = "stat-value " + (vsLine >= 0 ? "pos" : "neg");
    els.darwinVs.textContent = vsLine >= 0
      ? vsLine.toFixed(2) + " above the 75.00 guaranteed allocation line"
      : Math.abs(vsLine).toFixed(2) + " below the 75.00 guaranteed allocation line";
    els.darwinRank.textContent = formatRank(latest.rank, latest.total);
    els.darwinReturn.textContent = formatPct(latest.decReturnPct, 2);
    els.darwinReturn.className = "stat-value " + rClass(latest.decReturnPct);
    els.darwinSnap.textContent = "Snapshot: " + latest.snapshotLabel;
    if (els.darwinSnapNote) {
      els.darwinSnapNote.textContent = "Latest logged snapshot: " + latest.snapshotLabel + ".";
    }
    if (prevWeek && prevWeek.darwinIA) {
      var prev = prevWeek.darwinIA;
      var ratingDelta = latest.rating - prev.rating;
      var ratingMove = (ratingDelta > 0 ? "+" : ratingDelta < 0 ? "\u2212" : "") + Math.abs(ratingDelta).toFixed(2);
      els.darwinPrev.innerHTML =
        esc(prevWeek.darwinIA.snapshotLabel) + " snapshot: rating " + prev.rating.toFixed(2) +
        ", rank " + formatRank(prev.rank, prev.total) +
        ". Rating moved " + ratingMove + " to " + latest.rating.toFixed(2) +
        "; rank moved from " + formatRank(prev.rank, prev.total) +
        " to " + formatRank(latest.rank, latest.total) + ". " +
        esc(data.meta.darwinIANote);
    } else {
      els.darwinPrev.textContent = data.meta.darwinIANote;
    }
  }

  function renderPinnedWeek() {
    var week = latestWeek(state.data);
    var resetN = resetWeekNumber(state.data, week);
    if (els.pinLead) {
      els.pinLead.textContent = (resetN
        ? "Week " + resetN + " of the 50-day reset. "
        : "Latest logged week. ") +
        "Headline R stats stay pinned here; the weekly card opens full size on click.";
    }
    els.pinLabel.textContent = week.label;
    els.pinNet.textContent = formatR(week.netR);
    els.pinNet.className = "stat-value " + rClass(week.netR);
    els.pinTrades.textContent = String(week.trades);
    els.pinWinRate.textContent = week.winRate.toFixed(1) + "%";
    els.pinRecord.textContent = week.wins + "W / " + week.losses + "L";
    els.pinOk.textContent = formatR(week.okR) + " on " + week.okTrades + " OK trades";
    els.pinOk.className = "stat-value " + rClass(week.okR);
    els.pinBroke.textContent = formatR(week.brokeR) + " on " + week.brokeTrades + " rule breaks";
    els.pinBroke.className = "stat-value " + rClass(week.brokeR);
    els.pinCard.src = week.cardImage;
    els.pinCard.alt = "Sanitized weekly performance card for " + week.label;
    els.pinCard.setAttribute("data-full", week.cardImage);
  }

  function renderInstrumentFilters() {
    var symbols = [];
    state.data.trades.forEach(function (trade) {
      if (symbols.indexOf(trade.symbol) === -1) symbols.push(trade.symbol);
    });
    var html = '<button type="button" class="chip' + (state.symbolFilter === "all" ? " active" : "") + '" data-symbol="all">All</button>';
    symbols.forEach(function (symbol) {
      html += '<button type="button" class="chip' + (state.symbolFilter === symbol ? " active" : "") + '" data-symbol="' + esc(symbol) + '">' + esc(symbol) + "</button>";
    });
    els.instrumentFilters.innerHTML = html;
  }

  function renderContrast() {
    var stats = contrastStats();
    els.okNet.textContent = formatR(stats.ok.netR);
    els.okNet.className = "stat-value " + rClass(stats.ok.netR);
    els.okCount.textContent = stats.ok.trades + " trades · " + stats.ok.winRate.toFixed(1) + "% win rate";
    els.brokeNet.textContent = formatR(stats.broke.netR);
    els.brokeNet.className = "stat-value " + rClass(stats.broke.netR);
    els.brokeCount.textContent = stats.broke.trades + " trades · " + stats.broke.winRate.toFixed(1) + "% win rate";
  }

  function buildSeries(trades) {
    var cum = 0;
    var peak = 0;
    return trades.map(function (trade, index) {
      cum += Number(trade.netR);
      if (cum > peak) peak = cum;
      return {
        index: index + 1,
        trade: trade,
        cumR: cum,
        drawdown: cum - peak
      };
    });
  }

  function niceRange(min, max) {
    if (min === max) {
      min -= 1;
      max += 1;
    }
    var pad = (max - min) * 0.12;
    return { min: min - pad, max: max + pad };
  }

  function renderChart() {
    var trades = filteredTrades();
    var series = buildSeries(trades);
    var svg = els.chart;
    var width = 920;
    var height = 340;
    var pad = { l: 52, r: 18, t: 18, b: 86 };
    var plotW = width - pad.l - pad.r;
    var eqH = 168;
    var ddTop = pad.t + eqH + 28;
    var ddH = 70;

    els.filterStatus.textContent = trades.length
      ? "Showing " + trades.length + " trade" + (trades.length === 1 ? "" : "s") +
        " · " + periodLabel() + " · " + (state.symbolFilter === "all" ? "All instruments" : state.symbolFilter) +
        " · " + ruleLabel() + ". Chart uses trade-level R."
      : "No trades match the current filters.";

    if (!series.length) {
      svg.innerHTML = '<text x="460" y="170" text-anchor="middle" fill="#8c98ad" font-size="14">No trades in this filter.</text>';
      hideTooltip();
      return;
    }

    var eqMin = 0;
    var eqMax = 0;
    var ddMin = 0;
    series.forEach(function (pt) {
      if (pt.cumR < eqMin) eqMin = pt.cumR;
      if (pt.cumR > eqMax) eqMax = pt.cumR;
      if (pt.drawdown < ddMin) ddMin = pt.drawdown;
    });
    var eqRange = niceRange(eqMin, eqMax);
    var ddRange = { min: ddMin === 0 ? -1 : ddMin * 1.15, max: 0 };

    function xAt(i) {
      if (series.length === 1) return pad.l + plotW / 2;
      return pad.l + (i / (series.length - 1)) * plotW;
    }
    function yEq(v) {
      return pad.t + ((eqRange.max - v) / (eqRange.max - eqRange.min)) * eqH;
    }
    function yDd(v) {
      return ddTop + ((ddRange.max - v) / (ddRange.max - ddRange.min)) * ddH;
    }

    var eqPath = series.map(function (pt, i) {
      return (i === 0 ? "M" : "L") + xAt(i).toFixed(2) + " " + yEq(pt.cumR).toFixed(2);
    }).join(" ");
    var ddPath = "M" + xAt(0).toFixed(2) + " " + yDd(0).toFixed(2) + " " + series.map(function (pt, i) {
      return "L" + xAt(i).toFixed(2) + " " + yDd(pt.drawdown).toFixed(2);
    }).join(" ") + " L" + xAt(series.length - 1).toFixed(2) + " " + yDd(0).toFixed(2) + " Z";

    var zeroY = yEq(0);
    var html = "";
    html += '<rect x="0" y="0" width="' + width + '" height="' + height + '" fill="transparent"></rect>';
    html += '<text x="8" y="12" fill="#8c98ad" font-size="11">Equity (R)</text>';
    html += '<line x1="' + pad.l + '" y1="' + zeroY + '" x2="' + (width - pad.r) + '" y2="' + zeroY + '" stroke="#1e2638" stroke-dasharray="4 4"></line>';
    html += '<path d="' + eqPath + '" fill="none" stroke="#f5c26b" stroke-width="2.4"></path>';
    series.forEach(function (pt, i) {
      var color = pt.trade.ruleStatus === "OK" ? "#3ecf8e" : "#e8452c";
      html += '<circle class="pt" data-i="' + i + '" cx="' + xAt(i).toFixed(2) + '" cy="' + yEq(pt.cumR).toFixed(2) + '" r="3.1" fill="' + color + '"></circle>';
    });
    html += '<text x="8" y="' + (ddTop + 12) + '" fill="#8c98ad" font-size="11">Drawdown (R)</text>';
    html += '<path d="' + ddPath + '" fill="rgba(232,69,44,0.28)" stroke="#e8452c" stroke-width="1.4"></path>';
    html += '<line id="hoverLine" x1="0" y1="' + pad.t + '" x2="0" y2="' + (ddTop + ddH) + '" stroke="#8c98ad" stroke-width="1" opacity="0"></line>';
    html += '<text x="' + (pad.l - 8) + '" y="' + (yEq(eqMax) + 4) + '" text-anchor="end" fill="#8c98ad" font-size="11">' + eqMax.toFixed(1) + "</text>";
    html += '<text x="' + (pad.l - 8) + '" y="' + (zeroY + 4) + '" text-anchor="end" fill="#8c98ad" font-size="11">0</text>';
    html += '<text x="' + (pad.l - 8) + '" y="' + (yEq(eqMin) + 4) + '" text-anchor="end" fill="#8c98ad" font-size="11">' + eqMin.toFixed(1) + "</text>";
    html += '<text x="' + (pad.l - 8) + '" y="' + (yDd(ddMin === 0 ? 0 : ddMin) + 4) + '" text-anchor="end" fill="#8c98ad" font-size="11">' + ddMin.toFixed(1) + "</text>";
    html += '<text x="' + pad.l + '" y="' + (height - 18) + '" fill="#8c98ad" font-size="11">Trade 1</text>';
    html += '<text x="' + (width - pad.r) + '" y="' + (height - 18) + '" text-anchor="end" fill="#8c98ad" font-size="11">Trade ' + series.length + "</text>";
    svg.setAttribute("viewBox", "0 0 " + width + " " + height);
    svg.innerHTML = html;
    svg._series = series;
    svg._xAt = xAt;
    svg._pad = pad;
    svg._width = width;
  }

  function periodLabel() {
    return state.periodFilter === "reset" ? resetPeriodLabel() : allLoggedLabel();
  }

  function renderPeriodFilters() {
    var allBtn = document.querySelector('[data-period="all"]');
    var resetBtn = document.querySelector('[data-period="reset"]');
    if (allBtn) allBtn.textContent = allLoggedLabel();
    if (resetBtn) resetBtn.textContent = resetPeriodLabel();
  }

  function ruleLabel() {
    if (state.ruleFilter === "ok") return "Rules OK Only";
    if (state.ruleFilter === "broke") return "Rule Breaks Only";
    return "All Trades";
  }

  function hideTooltip() {
    els.tooltip.classList.add("hidden");
    var line = els.chart.querySelector("#hoverLine");
    if (line) line.setAttribute("opacity", "0");
  }

  function onChartMove(event) {
    var svg = els.chart;
    var series = svg._series;
    if (!series || !series.length) return;
    var rect = svg.getBoundingClientRect();
    var x = ((event.clientX - rect.left) / rect.width) * svg._width;
    var nearest = 0;
    var best = Infinity;
    for (var i = 0; i < series.length; i += 1) {
      var dx = Math.abs(svg._xAt(i) - x);
      if (dx < best) {
        best = dx;
        nearest = i;
      }
    }
    var pt = series[nearest];
    var trade = pt.trade;
    var line = svg.querySelector("#hoverLine");
    if (line) {
      var lx = svg._xAt(nearest);
      line.setAttribute("x1", lx);
      line.setAttribute("x2", lx);
      line.setAttribute("opacity", "0.8");
    }
    els.tooltip.innerHTML =
      "<strong>Trade #" + pt.index + "</strong><br>" +
      esc(trade.date) + " · " + esc(trade.symbol) + " · " + esc(trade.direction) + "<br>" +
      "Trade R: " + formatR(trade.netR) + "<br>" +
      "Cumulative R: " + formatR(pt.cumR) + "<br>" +
      "Status: " + esc(trade.ruleStatus);
    els.tooltip.classList.remove("hidden");
    var wrap = els.chartWrap.getBoundingClientRect();
    var left = event.clientX - wrap.left + 14;
    var top = event.clientY - wrap.top + 14;
    if (left + 210 > wrap.width) left = event.clientX - wrap.left - 210;
    if (top + 120 > wrap.height) top = event.clientY - wrap.top - 120;
    els.tooltip.style.left = Math.max(8, left) + "px";
    els.tooltip.style.top = Math.max(8, top) + "px";
  }

  function renderWeeks() {
    var data = state.data;
    var weeks = data.weeks.slice().reverse();
    var html = "";
    weeks.forEach(function (week, idx) {
      var pre = isPreRulesWeek(week, data.meta.resetStart);
      var maxAbs = 0.01;
      week.days.forEach(function (day) {
        if (Math.abs(day.netR) > maxAbs) maxAbs = Math.abs(day.netR);
      });
      html += '<article class="week-item" data-week="' + esc(week.id) + '">';
      html += '<button type="button" class="week-toggle" aria-expanded="false">';
      html += "<div><div class=\"week-title\">" + esc(week.label);
      if (pre) html += ' <span class="badge badge-pre">Pre-Rules Regime</span>';
      if (week.startDate >= data.meta.resetStart) html += ' <span class="badge badge-ok">50-Day Reset</span>';
      html += '</div><div class="week-meta">' + formatR(week.netR) + " · " + week.trades + " trades · " +
        week.winRate.toFixed(1) + "% win rate · OK " + formatR(week.okR) + " / BROKE " + formatR(week.brokeR) + "</div></div>";
      html += '<div class="stat-value ' + rClass(week.netR) + '">' + formatR(week.netR) + "</div>";
      html += "</button><div class=\"week-body\">";
      if (pre) {
        html += '<p class="section-lead">This week is flagged as a pre-rules regime. The oversized ' +
          formatR(week.netR) + " result was produced outside the current framework and is not comparable to post-reset process.</p>";
      }
      week.days.forEach(function (day) {
        var width = Math.max(4, (Math.abs(day.netR) / maxAbs) * 100);
        var cls = day.netR > 0 ? "pos" : day.netR < 0 ? "neg" : "flat";
        var badge = day.ruleStatus === "OK" ? "badge-ok" : day.ruleStatus === "BROKE" ? "badge-broke" : "";
        html += '<div class="day-row"><div>' + esc(day.label) + '</div><div class="day-bar-track"><div class="day-bar ' +
          cls + '" style="width:' + width.toFixed(1) + '%"></div></div><div class="day-result">' +
          formatR(day.netR) + " · " + day.trades + " trades · " +
          (badge ? '<span class="badge ' + badge + '">' + esc(day.ruleStatus) + "</span>" : esc(day.ruleStatus)) +
          "</div></div>";
      });
      html += "<ul class=\"notes\">";
      week.notes.forEach(function (note) {
        html += "<li>" + esc(note) + "</li>";
      });
      html += "</ul>";
      html += '<div class="next-focus"><strong>Next:</strong> ' + esc(week.nextFocus) + "</div>";
      html += '<p class="section-lead" style="margin-top:1rem">Sanitized weekly card</p>';
      html += '<img class="card-thumb week-card" src="' + esc(week.cardImage) + '" alt="Weekly card for ' + esc(week.label) + '" data-full="' + esc(week.cardImage) + '">';
      html += "</div></article>";
    });
    els.weekList.innerHTML = html;
  }

  function refreshAnalytics() {
    renderContrast();
    renderChart();
    setActiveButtons();
  }

  function setActiveButtons() {
    Array.prototype.forEach.call(document.querySelectorAll("[data-rule]"), function (btn) {
      btn.classList.toggle("active", btn.getAttribute("data-rule") === state.ruleFilter);
    });
    Array.prototype.forEach.call(document.querySelectorAll("[data-period]"), function (btn) {
      btn.classList.toggle("active", btn.getAttribute("data-period") === state.periodFilter);
    });
    Array.prototype.forEach.call(document.querySelectorAll("[data-symbol]"), function (btn) {
      btn.classList.toggle("active", btn.getAttribute("data-symbol") === state.symbolFilter);
    });
  }

  function openLightbox(src, alt) {
    els.lightboxImg.src = src;
    els.lightboxImg.alt = alt || "Weekly performance card";
    els.lightbox.classList.add("open");
  }

  function closeLightbox() {
    els.lightbox.classList.remove("open");
    els.lightboxImg.removeAttribute("src");
  }

  function bindEvents() {
    document.addEventListener("click", function (event) {
      var ruleBtn = event.target.closest("[data-rule]");
      if (ruleBtn) {
        state.ruleFilter = ruleBtn.getAttribute("data-rule");
        refreshAnalytics();
        return;
      }
      var periodBtn = event.target.closest("[data-period]");
      if (periodBtn) {
        state.periodFilter = periodBtn.getAttribute("data-period");
        refreshAnalytics();
        return;
      }
      var symbolBtn = event.target.closest("[data-symbol]");
      if (symbolBtn) {
        state.symbolFilter = symbolBtn.getAttribute("data-symbol");
        refreshAnalytics();
        return;
      }
      var weekToggle = event.target.closest(".week-toggle");
      if (weekToggle) {
        var item = weekToggle.parentNode;
        var open = item.classList.toggle("open");
        weekToggle.setAttribute("aria-expanded", open ? "true" : "false");
        return;
      }
      var card = event.target.closest(".card-thumb");
      if (card) {
        openLightbox(card.getAttribute("data-full") || card.src, card.alt);
        return;
      }
      if (event.target === els.lightbox || event.target === els.lightboxClose) {
        closeLightbox();
      }
    });

    document.addEventListener("keydown", function (event) {
      if (event.key === "Escape") closeLightbox();
    });

    els.chart.addEventListener("mousemove", onChartMove);
    els.chart.addEventListener("mouseleave", hideTooltip);
    els.chart.addEventListener("touchstart", function (event) {
      if (event.touches && event.touches[0]) onChartMove(event.touches[0]);
    }, { passive: true });

    els.newsletterForm.addEventListener("submit", function (event) {
      event.preventDefault();
      var email = els.newsletterEmail.value.trim();
      var endpoint = window.QRZC_NEWSLETTER_ENDPOINT || "";
      if (!email) {
        els.formStatus.textContent = "Enter an email address to subscribe.";
        return;
      }
      if (!endpoint) {
        var subject = encodeURIComponent("QRZC journal updates");
        var body = encodeURIComponent("Please add " + email + " to the monthly QRZC performance and discipline note.");
        window.location.href = "mailto:ian@ianapena.com?subject=" + subject + "&body=" + body;
        els.formStatus.textContent = "No form endpoint is configured yet, so this opened a mailto fallback. Plug in Buttondown, Kit, or a Cloudflare Worker URL in trading.html.";
        return;
      }
      els.formStatus.textContent = "Submitting…";
      fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ email: email, source: "qrzc-journal" })
      }).then(function (res) {
        if (!res.ok) throw new Error("Subscribe request failed");
        els.formStatus.textContent = "Thanks. You are on the list for the monthly journal note.";
        els.newsletterForm.reset();
      }).catch(function () {
        els.formStatus.textContent = "Could not reach the form endpoint. Email ian@ianapena.com instead.";
      });
    });
  }

  function cacheEls() {
    els.error = byId("loadError");
    els.app = byId("journalApp");
    els.resetGoal = byId("resetGoal");
    els.resetStart = byId("resetStart");
    els.darwinCta = byId("darwinCta");
    els.darwinRating = byId("darwinRating");
    els.darwinVs = byId("darwinVs");
    els.darwinRank = byId("darwinRank");
    els.darwinReturn = byId("darwinReturn");
    els.darwinSnap = byId("darwinSnap");
    els.darwinSnapNote = byId("darwinSnapNote");
    els.darwinPrev = byId("darwinPrev");
    els.pinLead = byId("pinLead");
    els.pinLabel = byId("pinLabel");
    els.pinNet = byId("pinNet");
    els.pinTrades = byId("pinTrades");
    els.pinWinRate = byId("pinWinRate");
    els.pinRecord = byId("pinRecord");
    els.pinOk = byId("pinOk");
    els.pinBroke = byId("pinBroke");
    els.pinCard = byId("pinCard");
    els.instrumentFilters = byId("instrumentFilters");
    els.okNet = byId("okNet");
    els.okCount = byId("okCount");
    els.brokeNet = byId("brokeNet");
    els.brokeCount = byId("brokeCount");
    els.chart = byId("equityChart");
    els.chartWrap = byId("chartWrap");
    els.tooltip = byId("chartTooltip");
    els.filterStatus = byId("filterStatus");
    els.weekList = byId("weekList");
    els.lightbox = byId("lightbox");
    els.lightboxImg = byId("lightboxImg");
    els.lightboxClose = byId("lightboxClose");
    els.newsletterForm = byId("newsletterForm");
    els.newsletterEmail = byId("newsletterEmail");
    els.formStatus = byId("formStatus");
  }

  function boot(data) {
    state.data = data;
    els.error.classList.add("hidden");
    els.app.classList.remove("hidden");
    renderHero();
    renderDarwin();
    renderPinnedWeek();
    renderPeriodFilters();
    renderInstrumentFilters();
    renderWeeks();
    refreshAnalytics();
    bindEvents();
  }

  function load() {
    cacheEls();
    if (window.location.protocol === "file:") {
      showError("This journal loads data/qrzc.json over HTTP. Open trading.html through a local server or ianapena.com, rather than as a local file.");
      return;
    }
    fetch(DATA_URL).then(function (res) {
      if (!res.ok) throw new Error("Could not load " + DATA_URL + " (" + res.status + ")");
      return res.json();
    }).then(boot).catch(function (err) {
      showError("Could not load the QRZC journal data. " + err.message);
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", load);
  } else {
    load();
  }
})();
