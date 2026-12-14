/* GridRank frontend: hero sample grid, free scan, waitlist, credit calculator. */
(function () {
  "use strict";

  function pinClass(rank) {
    if (rank === null || rank === undefined) return "none";
    if (rank <= 3) return "top";
    if (rank <= 10) return "mid";
    return "low";
  }

  function renderPins(el, ranks, cols) {
    el.className = "pin-grid " + (cols === 7 ? "g7" : "g5");
    el.innerHTML = "";
    ranks.forEach(function (rank, i) {
      var pin = document.createElement("div");
      pin.className = "pin " + pinClass(rank);
      pin.style.setProperty("--d", i);
      var label = rank === null || rank === undefined ? "–" : String(rank);
      pin.innerHTML = "<span>" + label + "</span>";
      pin.title = rank ? "Rank " + rank : "Not in the top results here";
      el.appendChild(pin);
    });
  }

  /* Hero: clearly labeled sample. Strong near home, weak across town. */
  var heroGrid = document.getElementById("hero-grid");
  if (heroGrid) {
    var sample = [];
    for (var r = 0; r < 7; r++) {
      for (var c = 0; c < 7; c++) {
        var dist = Math.abs(r - 5) + Math.abs(c - 3);
        var rank = dist <= 1 ? 1 : dist === 2 ? 2 : dist === 3 ? 4 :
          dist === 4 ? 7 : dist === 5 ? 12 : dist === 6 ? 16 : null;
        sample.push(rank);
      }
    }
    renderPins(heroGrid, sample, 7);
  }

  /* Free scan */
  var scanForm = document.getElementById("scan-form");
  if (scanForm) {
    var scanMsg = document.getElementById("scan-msg");
    var scanResult = document.getElementById("scan-result");
    scanForm.addEventListener("submit", function (e) {
      e.preventDefault();
      var business = document.getElementById("scan-business").value.trim();
      var keyword = document.getElementById("scan-keyword").value.trim();
      var city = document.getElementById("scan-city").value.trim();
      if (!business || !keyword || !city) {
        scanMsg.textContent = "Fill in all three boxes, then run the scan.";
        scanMsg.className = "form-msg err";
        return;
      }
      var btn = scanForm.querySelector("button[type=submit]");
      btn.disabled = true;
      btn.textContent = "Scanning 25 points…";
      scanMsg.textContent = "";
      scanMsg.className = "form-msg";
      fetch("/api/scan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ business: business, keyword: keyword, city: city })
      })
        .then(function (res) { return res.json(); })
        .then(function (data) {
          if (!data || !Array.isArray(data.ranks)) throw new Error("bad response");
          scanResult.hidden = false;
          renderPins(document.getElementById("scan-grid"), data.ranks, 5);
          var tag = document.getElementById("scan-tag");
          tag.textContent = data.sample ? "Sample data" : "Live scan";
          tag.className = "sample-tag" + (data.sample ? "" : " live-tag");
          document.getElementById("scan-title").textContent =
            (data.business || business) + " — “" + keyword + "”";
          document.getElementById("stat-avg").textContent =
            data.averageRank === null ? "—" : data.averageRank.toFixed(1);
          document.getElementById("stat-top3").textContent = data.top3Coverage + "%";
          document.getElementById("stat-ranked").textContent =
            data.rankedPoints + " of " + data.ranks.length;
          var rival = document.getElementById("scan-rival");
          rival.textContent = data.rival
            ? "Where you are weak, " + data.rival + " is usually #1."
            : "No single rival owns the weak spots on this grid.";
          scanMsg.textContent = data.sample
            ? "This is sample data so you can see how a scan looks. Live scans turn on when the data key is connected."
            : "Done. This is a live scan of 25 points around the business.";
          scanMsg.className = "form-msg ok";
          scanResult.scrollIntoView({ behavior: "smooth", block: "nearest" });
        })
        .catch(function () {
          /* No scan backend on this host (e.g. static preview): show a
             clearly labeled sample so the preview still demonstrates. */
          var ranks = [null, 14, 9, 16, null, 11, 5, 3, 6, 12, 4, 2, 1, 2, 5,
            8, 3, 1, 3, 9, 13, 6, 4, 7, 15];
          var ranked = ranks.filter(function (r) { return r !== null; });
          var avg = ranked.reduce(function (a, b) { return a + b; }, 0) / ranked.length;
          var top3 = Math.round(100 * ranks.filter(function (r) {
            return r !== null && r <= 3;
          }).length / ranks.length);
          scanResult.hidden = false;
          renderPins(document.getElementById("scan-grid"), ranks, 5);
          var tag = document.getElementById("scan-tag");
          tag.textContent = "Sample data";
          tag.className = "sample-tag";
          document.getElementById("scan-title").textContent =
            business + " — “" + keyword + "”";
          document.getElementById("stat-avg").textContent = avg.toFixed(1);
          document.getElementById("stat-top3").textContent = top3 + "%";
          document.getElementById("stat-ranked").textContent =
            ranked.length + " of " + ranks.length;
          document.getElementById("scan-rival").textContent =
            "Sample only. A live scan names the rival who owns your weak spots.";
          scanMsg.textContent =
            "This is sample data so you can see how a scan looks. Live scans turn on when the data key is connected.";
          scanMsg.className = "form-msg ok";
          scanResult.scrollIntoView({ behavior: "smooth", block: "nearest" });
        })
        .finally(function () {
          btn.disabled = false;
          btn.textContent = "Run my free scan";
        });
    });
  }

  /* Waitlist (any form with class waitlist-form) */
  document.querySelectorAll("form.waitlist-form").forEach(function (form) {
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var input = form.querySelector("input[type=email]");
      var msg = form.parentElement.querySelector(".form-msg");
      var email = input.value.trim();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        msg.textContent = "That email does not look right. Check it and try again.";
        msg.className = "form-msg err";
        return;
      }
      var btn = form.querySelector("button[type=submit]");
      btn.disabled = true;
      fetch("/api/waitlist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email })
      })
        .then(function (res) { return res.json().then(function (d) { return { ok: res.ok, d: d }; }); })
        .then(function (r) {
          if (r.ok && r.d.ok) {
            msg.textContent = "You are on the list. We will email you when GridRank opens.";
            msg.className = "form-msg ok";
            input.value = "";
          } else {
            msg.textContent = "That did not go through. Try again in a minute.";
            msg.className = "form-msg err";
          }
        })
        .catch(function () {
          msg.textContent = "That did not go through. Try again in a minute.";
          msg.className = "form-msg err";
        })
        .finally(function () { btn.disabled = false; });
    });
  });

  /* Credit-cost calculator (Local Falcon alternative page).
     Falcon: 1 credit = 1 grid point. Plans checked Dec 2026: $24.99–$199.99/mo
     for 7,500–63,150 credits, unused credits expire each cycle, white-label
     only on Premium at $199.99+. In-plan cost works out near $0.0033/credit;
     pay-as-you-go top-ups reported near $0.05/credit. Both shown, labeled. */
  var calc = document.getElementById("calc-form");
  if (calc) {
    var fields = ["calc-locations", "calc-keywords", "calc-scans"];
    function money(n) {
      return "$" + n.toLocaleString("en-US", { maximumFractionDigits: n < 100 ? 2 : 0 });
    }
    function update() {
      var loc = Math.max(1, +document.getElementById("calc-locations").value || 1);
      var kw = Math.max(1, +document.getElementById("calc-keywords").value || 1);
      var scans = Math.max(1, +document.getElementById("calc-scans").value || 1);
      var credits = loc * kw * scans * 49; /* 7x7 grid */
      var inPlan = credits * 0.0033;
      var payg = credits * 0.05;
      var tier = loc <= 5 ? ["Starter", 29] : loc <= 15 ? ["Growth", 59] :
        loc <= 40 ? ["Agency", 99] : ["Agency × " + Math.ceil(loc / 40), 99 * Math.ceil(loc / 40)];
      document.getElementById("calc-credits").textContent = credits.toLocaleString("en-US");
      document.getElementById("calc-falcon-plan").textContent = money(inPlan) + "/mo in credits";
      document.getElementById("calc-falcon-payg").textContent = money(payg) + "/mo pay-as-you-go";
      document.getElementById("calc-gridrank").textContent = money(tier[1]) + "/mo flat";
      document.getElementById("calc-tier").textContent =
        "GridRank " + tier[0] + " covers " + loc + (loc === 1 ? " location" : " locations") +
        ". White-label reports included. Nothing expires.";
    }
    fields.forEach(function (id) {
      document.getElementById(id).addEventListener("input", update);
    });
    update();
  }

  var year = document.getElementById("year");
  if (year) year.textContent = new Date().getFullYear();
})();
