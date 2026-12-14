/* GridRank frontend: MicroSlats canvas hero, in-page views, sample pins,
   free scan (relative api attempt + labeled sample fallback), pricing toggle,
   FAQ (native details), waitlist, credit calculator. No root-absolute paths:
   the preview lives under a subpath. */
(function () {
  "use strict";
  var reduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---------- MicroSlats: animated 2D canvas emerald slats ----------
     Swell preset from Red's component: vertical pill slats, swell wave,
     white glint on crests, intro sweep, cursor stir + lean ~0.5.
     Paints immediately; gradient fallback sits behind the canvas. */
  function initSlats(canvas) {
    var ctx = canvas.getContext("2d");
    if (!ctx) return;
    var W = 0, H = 0, dpr = 1, raf = 0, start = performance.now();
    var pointer = { x: -9999, y: -9999, vx: 0, active: false };
    var trail = [];
    function resize() {
      var r = canvas.getBoundingClientRect();
      dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      W = Math.max(1, Math.round(r.width)); H = Math.max(1, Math.round(r.height));
      canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    function mix(a, b, t) { return Math.round(a + (b - a) * t); }
    function frame(now) {
      raf = 0;
      var t = (now - start) / 1000;
      var intro = reduced ? 1 : Math.min(1, t / 1.5);
      var introE = 1 - Math.pow(1 - intro, 2);
      ctx.clearRect(0, 0, W, H);
      var cellW = 13, cellH = 28, slatW = 10, slatH = 25;
      var cols = Math.ceil(W / cellW) + 1, rows = Math.ceil(H / cellH) + 1;
      var dir = 250 * Math.PI / 180, hx = Math.cos(dir), hy = Math.sin(dir);
      for (var row = 0; row < rows; row++) {
        for (var col = 0; col < cols; col++) {
          var cx = col * cellW + cellW / 2, cy = row * cellH + cellH / 2;
          var v = cy / Math.max(H, 1);
          var horizon = 4.2, depth = (1 + horizon) / (v + horizon);
          var wx = (cx - W / 2) / Math.max(H, 1) * depth, wy = (depth - 1) * horizon * 0.9;
          var meander = 0.55 * Math.sin((wx * 0.23 + wy * 0.41) * 2.2 + t * 0.35)
                      + 0.3 * Math.sin((-wx * 0.37 + wy * 0.19) * 3.4 - t * 0.25);
          var h = 0, turns = [0, -0.95, 0.78, 1.62], lens = [2.6, 1.7, 1.12, 0.76],
              amps = [1, 0.75, 0.5, 0.3], shifts = [0, 2.3, 4.1, 1.1];
          for (var i = 0; i < 4; i++) {
            var a = dir + turns[i], k = 6.2832 / lens[i];
            var theta = k * (wx * Math.cos(a) + wy * Math.sin(a)) - Math.sqrt(9.81 * k) * 0.35 * t * 0.6
                      + shifts[i] + meander * (0.6 + 0.3 * i);
            h += amps[i] * (Math.cos(theta) + 0.25 * Math.cos(2 * theta));
          }
          var level = Math.max(0, Math.min(1, 0.5 + 0.5 * h / 2.9));
          var crest = Math.max(0, (level - 0.6) / 0.4); crest = crest * crest;
          var glint = crest * 0.7;
          var haze = 1 - 0.55 * Math.pow(1 - v, 1.4);
          var light = (Math.pow(level, 1.25) + glint * 0.8) * haze;
          /* cursor stir: glow + lean near pointer and its trail */
          var glow = 0, lean = 0;
          if (pointer.active && !reduced) {
            for (var j = 0; j < trail.length; j++) {
              var p = trail[j], dx = cx - p.x, dy = cy - p.y;
              var d2 = dx * dx + dy * dy, rad = 150;
              if (d2 < rad * rad) {
                var f = (1 - Math.sqrt(d2) / rad) * p.life;
                glow = Math.max(glow, f); lean += f * p.vx * 0.004;
              }
            }
          }
          light = 1 - (1 - Math.min(1, light)) * (1 - glow * 0.85);
          var front = introE * 1.35;
          var reveal = 1 - Math.max(0, Math.min(1, (v - (front - 0.35)) / 0.35));
          var sweep = Math.exp(-Math.pow((v - front + 0.22) / 0.07, 2)) * (1 - introE);
          light = Math.max(0.05 * reveal, (light + sweep * 0.8) * reveal);
          if (light <= 0.01) continue;
          var tint = Math.min(1, Math.max(glint * 1.4, glow * 0.9) + sweep);
          /* emerald base -> teal -> white glint */
          var rC = mix(mix(4, 16, light), 255, tint * light);
          var gC = mix(mix(38, 185, light), 255, tint * light);
          var bC = mix(mix(28, 129, light), 255, tint * light);
          var span = (0.55 + 0.45 * level + glow * 0.25) * (0.15 + 0.85 * reveal);
          var hh = slatH * Math.min(1, span);
          ctx.save();
          ctx.translate(cx, cy);
          ctx.rotate(Math.max(-0.35, Math.min(0.35, lean)) * 0.5);
          ctx.fillStyle = "rgba(" + rC + "," + gC + "," + bC + "," + (0.25 + 0.75 * light).toFixed(3) + ")";
          ctx.beginPath();
          var x0 = -slatW / 2, y0 = -hh / 2, rad2 = Math.min(slatW, hh) * 0.42;
          if (ctx.roundRect) ctx.roundRect(x0, y0, slatW, hh, rad2);
          else ctx.rect(x0, y0, slatW, hh);
          ctx.fill();
          ctx.restore();
        }
      }
      trail.forEach(function (p) { p.life *= 0.92; });
      trail = trail.filter(function (p) { return p.life > 0.03; });
      if (!reduced && !document.hidden) raf = requestAnimationFrame(frame);
    }
    function wake() { if (!raf) raf = requestAnimationFrame(frame); }
    canvas.parentElement.addEventListener("pointermove", function (e) {
      var r = canvas.getBoundingClientRect();
      var x = e.clientX - r.left, y = e.clientY - r.top;
      var vx = pointer.active ? x - pointer.x : 0;
      pointer.x = x; pointer.y = y; pointer.active = true;
      trail.push({ x: x, y: y, vx: vx, life: 1 });
      if (trail.length > 26) trail.shift();
      wake();
    }, { passive: true });
    canvas.parentElement.addEventListener("pointerleave", function () { pointer.active = false; });
    if (window.ResizeObserver) new ResizeObserver(function () { resize(); wake(); }).observe(canvas);
    window.addEventListener("resize", function () { resize(); wake(); });
    document.addEventListener("visibilitychange", wake);
    resize();
    frame(performance.now()); /* paint immediately, never blank */
    if (!reduced) wake();
  }
  document.querySelectorAll("canvas.slats").forEach(initSlats);

  /* ---------- circular rank pins ---------- */
  function pinClass(rank) {
    if (rank === null || rank === undefined) return "none";
    if (rank <= 3) return "top";
    if (rank <= 10) return "mid";
    return "low";
  }
  function renderPins(el, ranks, cols) {
    if (!el) return;
    el.className = "pin-grid " + (cols === 7 ? "g7" : "g5");
    el.innerHTML = "";
    ranks.forEach(function (rank, i) {
      var pin = document.createElement("div");
      pin.className = "pin " + pinClass(rank);
      pin.style.setProperty("--d", i);
      pin.textContent = (rank === null || rank === undefined) ? "–" : String(rank);
      pin.title = rank ? "Rank " + rank : "Not in the top results here";
      el.appendChild(pin);
    });
  }
  /* Sample 7x7 matching the artifact panel: avg 5.9, 18% top-3 (9 of 49). */
  var SAMPLE_7 = [
    12, 9, 7, 6, 8, 11, null,
    9, 6, 4, 3, 5, 7, 10,
    7, 4, 2, 1, 3, 5, 8,
    6, 3, 1, 1, 2, 4, 6,
    7, 4, 4, 2, 4, 6, 8,
    8, 5, 4, 4, 5, 7, 9,
    11, 8, 6, 6, 7, 10, null
  ];
  document.querySelectorAll("[data-sample-grid]").forEach(function (el) {
    renderPins(el, SAMPLE_7, 7);
  });

  /* ---------- in-page views (landing / scan / compare / geo / dashboard) ---------- */
  var views = document.querySelectorAll(".view[data-view]");
  function showView(name, scroll) {
    if (!views.length) return false;
    var found = false;
    views.forEach(function (v) {
      var on = v.getAttribute("data-view") === name;
      v.classList.toggle("active", on);
      if (on) found = true;
    });
    if (found && scroll !== false) window.scrollTo({ top: 0, behavior: reduced ? "auto" : "smooth" });
    return found;
  }
  function route() {
    var hash = (location.hash || "").replace("#", "");
    var map = { scan: "scan", compare: "compare", geo: "geo", dashboard: "dashboard",
                pricing: "landing", waitlist: "landing", how: "landing", home: "landing", "": "landing" };
    if (!(hash in map)) return;
    showView(map[hash], hash === "" || map[hash] !== "landing");
    if (map[hash] === "landing" && (hash === "pricing" || hash === "waitlist" || hash === "how")) {
      var target = document.getElementById(hash);
      if (target) setTimeout(function () { target.scrollIntoView({ behavior: reduced ? "auto" : "smooth" }); }, 30);
    }
  }
  document.querySelectorAll("[data-nav]").forEach(function (el) {
    el.addEventListener("click", function () {
      var name = el.getAttribute("data-nav");
      if (showView(name)) {
        history.replaceState(null, "", name === "landing" ? location.pathname : "#" + name);
      }
      var menu = document.getElementById("mobile-menu");
      if (menu) menu.classList.remove("open");
      var burger = document.querySelector(".hamburger");
      if (burger) burger.setAttribute("aria-expanded", "false");
    });
  });
  window.addEventListener("hashchange", route);
  if (views.length) route();

  /* hamburger */
  var burger = document.querySelector(".hamburger");
  var menu = document.getElementById("mobile-menu");
  if (burger && menu) {
    burger.addEventListener("click", function () {
      var open = menu.classList.toggle("open");
      burger.setAttribute("aria-expanded", open ? "true" : "false");
    });
  }

  /* sidebar location/keyword switching (sample dashboard + hero panel) */
  document.querySelectorAll(".sidebar").forEach(function (side) {
    side.querySelectorAll(".side-item").forEach(function (item) {
      item.addEventListener("click", function () {
        var group = item.parentElement;
        group.querySelectorAll(".side-item").forEach(function (i) { i.classList.remove("active"); });
        item.classList.add("active");
        var panel = side.closest(".product");
        if (!panel) return;
        var title = panel.querySelector("[data-panel-title]");
        if (title && item.getAttribute("data-title")) title.textContent = item.getAttribute("data-title");
        var grid = panel.querySelector("[data-sample-grid]");
        if (grid) renderPins(grid, SAMPLE_7, 7); /* re-run pin-in */
      });
    });
  });

  /* ---------- free scan ---------- */
  var scanForm = document.getElementById("scan-form");
  if (scanForm) {
    var scanMsg = document.getElementById("scan-msg");
    var scanResult = document.getElementById("scan-result");
    function showResult(data, business, keyword) {
      scanResult.hidden = false;
      renderPins(document.getElementById("scan-grid"), data.ranks, 5);
      var tag = document.getElementById("scan-tag");
      tag.textContent = data.sample ? "Sample data" : "Live scan";
      tag.className = "sample-tag" + (data.sample ? "" : " live-tag");
      document.getElementById("scan-title").textContent = (data.business || business) + " — “" + keyword + "”";
      document.getElementById("stat-avg").textContent =
        data.averageRank === null ? "—" : "#" + data.averageRank.toFixed(1);
      document.getElementById("stat-top3").textContent = data.top3Coverage + "%";
      document.getElementById("stat-ranked").textContent = data.rankedPoints + " of " + data.ranks.length;
      document.getElementById("scan-rival").textContent = data.rival
        ? "Where you are weak, " + data.rival + " is usually #1."
        : "Sample only. A live scan names the rival who owns your weak spots.";
      scanMsg.innerHTML = data.sample
        ? "This is sample data so you can see how a scan looks. Live scans turn on when the data key is connected."
        : "<span class=\"success-check\">✓</span>Done. This is a live scan of 25 points around the business.";
      scanMsg.className = "form-msg ok";
      scanResult.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "nearest" });
    }
    function sampleResult(business, keyword) {
      var ranks = [null, 14, 9, 16, null, 11, 5, 3, 6, 12, 4, 2, 1, 2, 5,
                   8, 3, 1, 3, 9, 13, 6, 4, 7, 15];
      var ranked = ranks.filter(function (r) { return r !== null; });
      showResult({
        sample: true, business: business, ranks: ranks,
        averageRank: ranked.reduce(function (a, b) { return a + b; }, 0) / ranked.length,
        top3Coverage: Math.round(100 * ranks.filter(function (r) { return r !== null && r <= 3; }).length / ranks.length),
        rankedPoints: ranked.length, rival: null
      }, business, keyword);
    }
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
      btn.classList.add("scan-pulse");
      scanMsg.textContent = "";
      scanMsg.className = "form-msg";
      /* relative path: works at a root domain, fails soft on static preview */
      fetch("api/scan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ business: business, keyword: keyword, city: city })
      })
        .then(function (res) { if (!res.ok) throw new Error("no endpoint"); return res.json(); })
        .then(function (data) {
          if (!data || !Array.isArray(data.ranks)) throw new Error("bad response");
          showResult(data, business, keyword);
        })
        .catch(function () { sampleResult(business, keyword); })
        .finally(function () {
          btn.disabled = false;
          btn.textContent = "Run my free scan";
          btn.classList.remove("scan-pulse");
        });
    });
  }

  /* ---------- waitlist (per-plan + band forms) ---------- */
  document.querySelectorAll("form.waitlist-form").forEach(function (form) {
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var input = form.querySelector("input[type=email]");
      var msg = form.parentElement.querySelector(".form-msg") || form.querySelector(".form-msg");
      var email = input.value.trim();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        if (msg) { msg.textContent = "That email does not look right. Check it and try again."; msg.className = "form-msg err"; }
        return;
      }
      var btn = form.querySelector("button[type=submit]");
      btn.disabled = true;
      fetch("api/waitlist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email, plan: form.getAttribute("data-plan") || "" })
      })
        .then(function (res) { return res.json().then(function (d) { return { ok: res.ok, d: d }; }); })
        .then(function (r) {
          if (r.ok && r.d.ok) {
            if (msg) { msg.innerHTML = "<span class=\"success-check\">✓</span>You are on the list. We will email you when GridRank opens."; msg.className = "form-msg ok"; }
            input.value = "";
          } else { throw new Error("not saved"); }
        })
        .catch(function () {
          /* Static preview has no waitlist endpoint — say so honestly. */
          if (msg) {
            msg.textContent = "The waitlist is not connected on this preview yet, so your email was not saved. It turns on with the full launch.";
            msg.className = "form-msg err";
          }
        })
        .finally(function () { btn.disabled = false; });
    });
  });

  /* ---------- pricing monthly/annual toggle ---------- */
  var toggle = document.querySelector(".toggle");
  if (toggle) {
    var buttons = toggle.querySelectorAll("button[data-period]");
    function setPeriod(period) {
      buttons.forEach(function (b) { b.classList.toggle("active", b.getAttribute("data-period") === period); });
      document.querySelectorAll(".plan .price [data-monthly]").forEach(function (el) {
        el.textContent = period === "annual" ? el.getAttribute("data-annual") : el.getAttribute("data-monthly");
      });
      document.querySelectorAll(".plan .price .per").forEach(function (el) {
        el.textContent = period === "annual" ? "/yr" : "/mo";
      });
      document.querySelectorAll(".plan .annual-note").forEach(function (el) {
        el.textContent = period === "annual" ? el.getAttribute("data-note") : "";
      });
    }
    buttons.forEach(function (b) {
      b.addEventListener("click", function () { setPeriod(b.getAttribute("data-period")); });
    });
    setPeriod("monthly");
  }

  /* ---------- credit-cost calculator (Local Falcon alternative page) ---------- */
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
      var credits = loc * kw * scans * 49;
      var tier = loc <= 5 ? ["Starter", 29] : loc <= 15 ? ["Growth", 59] :
        loc <= 40 ? ["Agency", 99] : ["Agency × " + Math.ceil(loc / 40), 99 * Math.ceil(loc / 40)];
      document.getElementById("calc-credits").textContent = credits.toLocaleString("en-US");
      document.getElementById("calc-falcon-plan").textContent = money(credits * 0.0033) + "/mo in credits";
      document.getElementById("calc-falcon-payg").textContent = money(credits * 0.05) + "/mo pay-as-you-go";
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

/* matt's touches: scroll reveal, count-up stats, header depth, price flip */
(function () {
  "use strict";
  var reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* header shadow on scroll */
  var header = document.querySelector("header.site");
  if (header) {
    var onScroll = function () {
      header.classList.toggle("scrolled", window.scrollY > 24);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();
  }

  /* reveal sections as they enter */
  var targets = document.querySelectorAll(
    "section .intro, .steps > div, .three > div, .bento .cell, .plan, .fix-list li, .report, .faq details, .band .wrap > div"
  );
  if (!reduced && "IntersectionObserver" in window) {
    targets.forEach(function (el, i) {
      el.classList.add("reveal");
      el.style.transitionDelay = (i % 3) * 70 + "ms";
    });
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) {
          e.target.classList.add("in");
          io.unobserve(e.target);
        }
      });
    }, { threshold: 0.12, rootMargin: "0px 0px -40px 0px" });
    targets.forEach(function (el) { io.observe(el); });
  }

  /* count the sample stats up when the panel arrives */
  function countUp(el) {
    var text = el.textContent.trim();
    var m = text.match(/^#?([\d.]+)(%?)$/);
    if (!m || reduced) return;
    var end = parseFloat(m[1]), suffix = m[2], prefix = text.charAt(0) === "#" ? "#" : "";
    var decimals = (m[1].split(".")[1] || "").length;
    var start = null, dur = 1100;
    function frame(t) {
      if (!start) start = t;
      var p = Math.min(1, (t - start) / dur);
      var eased = 1 - Math.pow(1 - p, 3);
      el.textContent = prefix + (end * eased).toFixed(decimals) + suffix;
      if (p < 1) requestAnimationFrame(frame);
      else el.textContent = text;
    }
    requestAnimationFrame(frame);
  }
  var stats = document.querySelectorAll(".stat b");
  if (stats.length && "IntersectionObserver" in window) {
    var so = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) { countUp(e.target); so.unobserve(e.target); }
      });
    }, { threshold: 0.4 });
    stats.forEach(function (el) { so.observe(el); });
  }

  /* price flip when the billing toggle changes */
  document.querySelectorAll(".toggle button").forEach(function (btn) {
    btn.addEventListener("click", function () {
      document.querySelectorAll(".plan .price").forEach(function (price) {
        price.classList.remove("flip");
        void price.offsetWidth;
        price.classList.add("flip");
      });
    });
  });
})();
