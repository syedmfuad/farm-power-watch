/* Farm Hotspots: which farm economies are most exposed to an electricity price increase,
   given what they produce, and where that overlaps with data center load on the local utility.
   Data: window.FPW_HOT (data/hotspots.js, built by scripts/build_hotspots.py) and
         window.FPW_DATA (data/data.js: data center facilities). */
(function () {
  "use strict";
  const H = window.FPW_HOT;
  const D = window.FPW_DATA || {};
  if (!H) {
    document.getElementById("hs-cards").innerHTML = '<p class="muted">The county data did not load.</p>';
    return;
  }

  const STATE_NAMES = {
    AL: "Alabama", AK: "Alaska", AZ: "Arizona", AR: "Arkansas", CA: "California", CO: "Colorado",
    CT: "Connecticut", DE: "Delaware", DC: "District of Columbia", FL: "Florida", GA: "Georgia",
    HI: "Hawaii", ID: "Idaho", IL: "Illinois", IN: "Indiana", IA: "Iowa", KS: "Kansas", KY: "Kentucky",
    LA: "Louisiana", ME: "Maine", MD: "Maryland", MA: "Massachusetts", MI: "Michigan", MN: "Minnesota",
    MS: "Mississippi", MO: "Missouri", MT: "Montana", NE: "Nebraska", NV: "Nevada", NH: "New Hampshire",
    NJ: "New Jersey", NM: "New Mexico", NY: "New York", NC: "North Carolina", ND: "North Dakota",
    OH: "Ohio", OK: "Oklahoma", OR: "Oregon", PA: "Pennsylvania", RI: "Rhode Island",
    SC: "South Carolina", SD: "South Dakota", TN: "Tennessee", TX: "Texas", UT: "Utah", VT: "Vermont",
    VA: "Virginia", WA: "Washington", WV: "West Virginia", WI: "Wisconsin", WY: "Wyoming",
  };
  const TYPE_NOTES = {
    poultry: "Broiler and turkey houses and egg layers run fans, heating and lighting around the clock.",
    spec: "Fruit, nuts, vegetables, greenhouse and nursery crops: irrigation pumping, cooling and cold storage.",
    ofc: "Hay, sugar crops and other field crops, much of it irrigated in the West.",
    oliv: "Sheep, goats, horses, bees and aquaculture. Catfish ponds depend on electric aerators.",
    tcp: "Cotton, tobacco and peanut farms: irrigation, and curing barns for tobacco.",
    dairy: "Milking, milk cooling and barn ventilation. The bill per farm is large, but feed dominates costs.",
    cattle: "Mostly pasture-based beef operations with little powered equipment.",
    hogs: "Barn ventilation and heat, though feed dominates costs.",
    gcg: "Farms mainly growing rice, sorghum and other grains. Rice is pump-irrigated.",
    wheat: "Mostly rain-fed; grain drying and irrigation add load where used.",
    soy: "Mostly rain-fed; grain drying and irrigation add load where used.",
    corn: "Mostly rain-fed; grain drying and irrigation add load where used.",
  };

  // Sequential one-hue ramp, light to dark (validated default sequential blue: steps 100/250/400/550/700).
  const RAMP = ["#cce3fd", "#84b9f3", "#338ced", "#1b64be", "#0e3d7e"];
  const NODATA = "#e4e2dc";
  const HOT = "#993c1d"; // site accent-deep: hotspot outline

  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const pct1 = (x) => (x * 100).toFixed(1) + "%";
  const pct0 = (x) => Math.round(x * 100) + "%";
  const usd = (x) => (x < 0 ? "-$" : "$") + Math.round(Math.abs(x)).toLocaleString("en-US");
  const usdC = (x) => {
    const a = Math.abs(x), s = x < 0 ? "-$" : "$";
    if (a >= 1e9) return s + (a / 1e9).toFixed(1) + "B";
    if (a >= 1e6) return s + (a / 1e6).toFixed(a >= 1e8 ? 0 : 1) + "M";
    if (a >= 1e4) return s + Math.round(a / 1e3) + "K";
    return s + Math.round(a).toLocaleString("en-US");
  };
  const mw = (x) => Math.round(x).toLocaleString("en-US") + " MW";
  const card = (lbl, val, note, cls = "") =>
    `<div class="card"><p class="lbl">${lbl}</p><p class="val ${cls}">${val}</p>${note ? `<p class="note">${note}</p>` : ""}</div>`;

  const C = H.counties;
  const FIPS = Object.keys(C);
  const PROD = H.products;
  const TYPES = H.types;

  const S = { st: "", pct: 10, measure: "mx", dots: true, sortK: "default", sortDir: -1, showAll: false, sel: null };

  const val = (c) => (S.measure === "mx" ? c.mx : c.dep);
  const bins = () => (S.measure === "mx" ? H.bins_mix : H.bins_dep);
  function colorFor(v) {
    if (v == null) return NODATA;
    const b = bins();
    let i = 0;
    while (i < b.length && v >= b[i]) i++;
    return RAMP[i];
  }
  function binLabels() {
    const b = bins().map((x) => (x * 100).toFixed(1).replace(/\.0$/, ""));
    return [`under ${b[0]}%`, `${b[0]} to ${b[1]}%`, `${b[1]} to ${b[2]}%`, `${b[2]} to ${b[3]}%`, `${b[3]}% or more`];
  }
  const geoName = () => (S.st ? STATE_NAMES[S.st] || S.st : "the U.S.");
  const inGeo = () => FIPS.map((f) => C[f]).filter((c) => !S.st || c.st === S.st);
  const added = (c) => (c.ue ? (S.pct / 100) * H.elec * c.ue : null);
  const prodList = (arr, n) => (arr || []).slice(0, n).map(([k, s]) => `${esc(PROD[k].n)} ${pct0(s)}`);

  /* ---------------- controls ---------------- */
  function initControls() {
    const sel = document.getElementById("hs-state");
    const sts = Object.keys(H.states)
      .filter((st) => FIPS.some((f) => C[f].st === st && (C[f].mx != null || C[f].dep != null)))
      .sort((a, b) => (STATE_NAMES[a] || a).localeCompare(STATE_NAMES[b] || b));
    sel.innerHTML = `<option value="">All states</option>` +
      sts.map((st) => `<option value="${st}">${esc(STATE_NAMES[st] || st)}</option>`).join("");
    sel.addEventListener("change", () => setState(sel.value));

    const pct = document.getElementById("hs-pct");
    pct.addEventListener("input", () => {
      S.pct = +pct.value;
      document.getElementById("hs-pct-out").textContent = S.pct + "%";
      renderCards();
      renderTable();
    });
    document.querySelectorAll("#hs-measure button").forEach((b) =>
      b.addEventListener("click", () => {
        S.measure = b.dataset.m;
        document.querySelectorAll("#hs-measure button").forEach((x) => {
          x.classList.toggle("on", x === b);
          x.setAttribute("aria-pressed", x === b ? "true" : "false");
        });
        restyle();
        renderLegend();
      }));
    document.getElementById("hs-dots").addEventListener("change", (e) => {
      S.dots = e.target.checked;
      drawDots();
      renderLegend();
    });
    document.querySelectorAll("#hs-table th[data-k]").forEach((th) =>
      th.addEventListener("click", () => {
        const k = th.dataset.k;
        if (S.sortK === k) S.sortDir *= -1;
        else { S.sortK = k; S.sortDir = k === "name" ? 1 : -1; }
        renderTable();
      }));
    document.getElementById("hs-more").addEventListener("click", () => {
      S.showAll = !S.showAll;
      renderTable();
    });
  }

  function setState(st, keepSel) {
    S.st = st;
    S.showAll = false;
    S.sortK = "default";
    if (!keepSel) S.sel = null;
    document.getElementById("hs-state").value = st;
    renderAll();
    fitGeo();
  }

  /* ---------------- summary cards ---------------- */
  function renderCards() {
    const cs = inGeo();
    const withIdx = cs.filter((c) => c.mx != null);
    const intense = withIdx.filter((c) => c.mx >= H.mix_hi).length;
    const hot = cs.filter((c) => c.hot).length;
    const ue = cs.reduce((a, c) => a + (c.ue || 0), 0);
    const add = (S.pct / 100) * H.elec * ue;
    const nci = cs.reduce((a, c) => a + (c.nci || 0), 0);
    document.getElementById("hs-cards").innerHTML = [
      card("Counties with an electricity-intensive farm mix", intense.toLocaleString("en-US"),
        `of ${withIdx.length.toLocaleString("en-US")} with enough published data (index ${pct1(H.mix_hi)} or more)`),
      card("Hotspots", hot.toLocaleString("en-US"),
        hot || !S.st
          ? "electricity-intensive farm mix and heavy data center load on the main utility"
          : `no county's main utility carries ${H.omw_hi.toLocaleString("en-US")} MW of operating or ${H.pmw_hi.toLocaleString("en-US")} MW of planned data center load`,
        hot ? "up" : ""),
      card("Farm utilities bill", usdC(ue) + "/yr", `all farms in ${esc(geoName())}, 2022`),
      card(`Added cost if farm electricity rose ${S.pct}%`, usdC(add) + "/yr",
        nci > 0 ? `equal to ${(add / nci * 100).toFixed(1)}% of net cash farm income` : "", "up"),
    ].join("");
  }

  /* ---------------- farm types chart ---------------- */
  function renderBars() {
    const sh = S.st ? ((H.states[S.st] || {}).sh || {}) : H.nat;
    const where = S.st ? STATE_NAMES[S.st] || S.st : "U.S.";
    document.getElementById("hs-types-geo").textContent = S.st ? `· highlighted for ${where}` : "";
    const rows = Object.entries(TYPES).sort((a, b) => b[1].ux - a[1].ux);
    const max = rows[0][1].ux;
    const head =
      `<div class="hd" role="columnheader">Type of farm</div>` +
      `<div class="hd" role="columnheader">Utilities share of cash expenses</div>` +
      `<div class="hd hs-share" role="columnheader">Share of ${esc(where)} farm sales</div>`;
    const body = rows.map(([k, t]) => {
      const s = sh[k] || 0;
      const dim = s < 0.05 ? " dim" : "";
      const tip = `${t.n}: utilities are ${pct1(t.ux)} of farm cash expenses (2021 to 2024). ${TYPE_NOTES[k] || ""}`;
      return `<div class="lab" role="rowheader" title="${esc(tip)}">${esc(t.n)}</div>` +
        `<div class="hs-bar-cell" role="cell" title="${esc(tip)}">` +
        `<span class="hs-bar${dim}" style="width:${(t.ux / max * 82).toFixed(1)}%"></span>` +
        `<span class="hs-bar-val">${pct1(t.ux)}</span></div>` +
        `<div class="hs-share" role="cell">${s >= 0.0005 ? (s * 100).toFixed(s < 0.01 ? 1 : 0) + "%" : "&lt;0.1%"}</div>`;
    }).join("");
    document.getElementById("hs-bars").innerHTML = head + body;
    document.getElementById("hs-bars-note").textContent =
      `Darker bars: farm types that make up at least 5% of ${where} farm sales.`;
  }

  /* ---------------- map ---------------- */
  let map, countyLayer, dotLayer, dcRenderer;
  const layerByFips = {};
  const boundsCache = {};

  function tipFor(f) {
    const c = C[f];
    const lines = [`<b>${esc(c.n)}, ${esc(c.st)}</b>${c.hot ? ' <span class="badge hot">hotspot</span>' : ""}`];
    lines.push(c.mx != null ? `Farm-mix index <b>${pct1(c.mx)}</b>` : "Farm-mix index: not enough published sales data");
    if (c.dep != null) lines.push(`Measured utilities share of farm costs ${pct1(c.dep)}`);
    const mix = prodList(c.mix, 3);
    if (mix.length) lines.push(`Main products: ${mix.join(", ")}`);
    const drv = prodList(c.drv, 2);
    if (drv.length) lines.push(`Biggest power users: ${drv.join(", ")}`);
    if (c.irs != null && c.irs >= 0.2) lines.push(`Irrigated land equal to ${pct0(c.irs)} of cropland`);
    const a = added(c);
    if (a != null) lines.push(`Added cost at +${S.pct}%: ${usdC(a)}/yr` +
      (c.nci > 0 ? ` (${(a / c.nci * 100).toFixed(1)}% of net farm income)` : ""));
    if (c.ut) lines.push(`Main utility: ${esc(c.ut)}, ${mw(c.omw)} operating and ${mw(c.pmw)} planned data center load`);
    return lines.join("<br>");
  }

  function styleFor(f) {
    const c = C[f];
    const inGeoNow = !S.st || c.st === S.st;
    const hot = c.hot && inGeoNow;
    return {
      fillColor: colorFor(val(c)),
      fillOpacity: inGeoNow ? 0.88 : 0.16,
      color: hot ? HOT : "#ffffff",
      weight: hot ? 2.2 : 0.5,
      opacity: inGeoNow ? 1 : 0.35,
    };
  }

  function restyle() {
    countyLayer.eachLayer((l) => l.setStyle(styleFor(l.feature.properties.f)));
    // hotspot outlines on top of their neighbours, then the selected county
    countyLayer.eachLayer((l) => { if (C[l.feature.properties.f].hot) l.bringToFront(); });
    if (S.sel && layerByFips[S.sel]) {
      layerByFips[S.sel].setStyle({ color: "#1f1e1c", weight: 3 });
      layerByFips[S.sel].bringToFront();
    }
  }

  function fitGeo() {
    if (!S.st) { map.setView([39.3, -96.5], 4); return; }
    if (!boundsCache[S.st]) {
      const b = L.latLngBounds([]);
      countyLayer.eachLayer((l) => { if (C[l.feature.properties.f].st === S.st) b.extend(l.getBounds()); });
      boundsCache[S.st] = b;
    }
    if (boundsCache[S.st].isValid()) map.fitBounds(boundsCache[S.st], { padding: [12, 12] });
  }

  function drawDots() {
    if (dotLayer) { map.removeLayer(dotLayer); dotLayer = null; }
    if (!S.dots || !D.facilities) return;
    dotLayer = L.layerGroup();
    const scale = S.st ? 1 : 0.6;
    D.facilities.forEach((p) => {
      if (S.st && p.st !== S.st) return;
      const op = p.s === "op";
      const r = (p.mw ? Math.min(9, 2.5 + Math.sqrt(p.mw) / 3.5) : 2.6) * scale + (S.st ? 0 : 1);
      const loc = [p.co ? esc(p.co) + " County" : null, p.st ? esc(p.st) : null].filter(Boolean).join(", ");
      const tip = [
        `<b>${esc(p.nm)}</b>`,
        (p.mw ? Math.round(p.mw).toLocaleString("en-US") + " MW" : "capacity not reported") + " &middot; " + (op ? "operating" : "planned"),
        loc || null,
      ].filter(Boolean).join("<br>");
      L.circleMarker(p.ll, {
        renderer: dcRenderer, pane: "dc", radius: r,
        color: op ? "#2b2b29" : "#9a5a12", weight: op ? 0.8 : 1.3,
        fillColor: op ? "#3a3a38" : "#e8a24a", fillOpacity: op ? 0.75 : 0.35,
      }).bindTooltip(tip, { className: "fac-tip", direction: "top", offset: [0, -2], opacity: 1 }).addTo(dotLayer);
    });
    dotLayer.addTo(map);
  }

  function renderLegend() {
    const title = S.measure === "mx" ? "Farm-mix index" : "Measured utilities share of farm costs";
    const sw = binLabels().map((l, i) => `<span><span class="sw" style="background:${RAMP[i]}"></span>${l}</span>`).join("");
    const dots = S.dots
      ? `<span><span class="dot" style="background:#3a3a38"></span>data center, operating</span>` +
        `<span><span class="dot" style="background:rgba(232,162,74,.35);border:1.5px solid #9a5a12;box-sizing:border-box"></span>planned</span>`
      : "";
    document.getElementById("hs-legend").innerHTML =
      `<span class="hs-legend-title">${title}:</span>${sw}` +
      `<span><span class="sw" style="background:${NODATA}"></span>not enough data</span>` +
      `<span><span class="ol"></span>hotspot</span>${dots}`;
  }

  function initMap() {
    map = L.map("hs-map", { scrollWheelZoom: false, zoomSnap: 0.25 }).setView([39.3, -96.5], 4);
    L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}", {
      attribution: '&copy; <a href="https://www.esri.com/">Esri</a>; USDA NASS; Cleanview',
      maxZoom: 12, maxNativeZoom: 12,
    }).addTo(map);
    countyLayer = L.geoJSON(H.geo, {
      style: (f) => styleFor(f.properties.f),
      onEachFeature: (f, lyr) => {
        const fips = f.properties.f;
        layerByFips[fips] = lyr;
        lyr.bindTooltip(() => tipFor(fips), { sticky: true, className: "fac-tip hs-tip", direction: "top", offset: [0, -8], opacity: 1 });
        lyr.on("click", () => selectCounty(fips, "map"));
      },
    }).addTo(map);
    // data center dots on their own pane above the counties, so each dot gets its own hover
    map.createPane("dc");
    map.getPane("dc").style.zIndex = 450;
    dcRenderer = L.svg({ pane: "dc", padding: 0.5 });
    restyle();
  }

  function selectCounty(fips, from) {
    const c = C[fips];
    S.sel = fips;
    if (from === "map" && S.st !== c.st) {
      setState(c.st, true);
    } else {
      restyle();
      renderTable();
    }
    if (from === "table" && layerByFips[fips]) {
      map.fitBounds(layerByFips[fips].getBounds(), { maxZoom: 8, padding: [40, 40] });
      layerByFips[fips].openTooltip(layerByFips[fips].getBounds().getCenter());
    }
    const row = document.querySelector(`#hs-table tr[data-f="${fips}"]`);
    if (row && from === "map") row.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }

  /* ---------------- table ---------------- */
  const SORTS = {
    default: (a, b) => (b.hot - a.hot) || ((b.mx ?? -1) - (a.mx ?? -1)),
    name: (a, b) => a.n.localeCompare(b.n),
    mx: (a, b) => (a.mx ?? -1) - (b.mx ?? -1),
    dep: (a, b) => (a.dep ?? -1) - (b.dep ?? -1),
    add: (a, b) => (added(a) ?? -1) - (added(b) ?? -1),
    mw: (a, b) => (a.omw + a.pmw) - (b.omw + b.pmw),
  };

  function renderTable() {
    let rows = FIPS.map((f) => Object.assign({ f }, C[f])).filter((c) => !S.st || c.st === S.st);
    if (!S.st) rows = rows.filter((c) => c.hot);
    if (S.sortK === "default") {
      // state view: hotspots first, then by farm-mix index; national view: by dollars at stake,
      // so a handful of tiny counties with a pure poultry mix do not crowd out the big farm economies
      rows.sort(S.st ? SORTS.default : (a, b) => (added(b) ?? -1) - (added(a) ?? -1));
    } else {
      const cmp = SORTS[S.sortK];
      rows.sort((a, b) => S.sortDir * cmp(a, b));
    }
    if (S.sel && !S.showAll) {
      const i = rows.findIndex((r) => r.f === S.sel);
      if (i >= 25) S.showAll = true;
    }
    const shown = S.showAll ? rows : rows.slice(0, 25);

    document.getElementById("hs-table-title").textContent =
      S.st ? `${STATE_NAMES[S.st] || S.st} counties ranked by exposure` : "Hotspot counties nationwide";
    document.getElementById("hs-table-note").textContent = S.st
      ? `All ${rows.length} counties, hotspots first, then by farm-mix index. Click a column to sort, or a county to find it on the map.`
      : `The ${rows.length} counties where an electricity-intensive farm mix meets heavy data center load on the main utility, ranked by the dollars at stake under the price increase above. Pick a state to see all of its counties.`;
    document.querySelectorAll("#hs-table th[data-k]").forEach((th) => {
      th.classList.toggle("sorted", th.dataset.k === S.sortK);
      th.setAttribute("aria-sort", th.dataset.k === S.sortK ? (S.sortDir > 0 ? "ascending" : "descending") : "none");
    });
    document.getElementById("hs-add-h").textContent = `Added cost at +${S.pct}%`;

    document.querySelector("#hs-table tbody").innerHTML = shown.map((c) => {
      const a = added(c);
      const mix = prodList(c.mix, 3);
      const drv = prodList(c.drv, 2);
      return `<tr data-f="${c.f}" class="${c.f === S.sel ? "sel" : ""}">` +
        `<td><b>${esc(c.n.replace(/ County$| Parish$/, ""))}</b>${S.st ? "" : `, ${esc(c.st)}`}` +
        `${c.hot ? ' <span class="badge hot">hotspot</span>' : ""}</td>` +
        `<td class="hs-hide-sm">${mix.length ? mix.join("<br>") : '<span class="muted">withheld</span>'}</td>` +
        `<td>${drv.length ? drv.join("<br>") : '<span class="muted">n/a</span>'}</td>` +
        `<td class="num"><span class="hs-chip" style="background:${colorFor(c.mx)}"></span>${c.mx != null ? pct1(c.mx) : "n/a"}</td>` +
        `<td class="num hs-hide-sm">${c.dep != null ? pct1(c.dep) : "n/a"}</td>` +
        `<td class="num">${a != null ? usdC(a) : "n/a"}` +
        `${a != null && c.nci > 0 ? `<span class="sub">${(a / c.nci * 100).toFixed(1)}% of net income</span>` : ""}</td>` +
        `<td class="num hs-hide-sm">${mw(c.omw)} / ${mw(c.pmw)}<span class="sub">${esc(c.ut || "")}</span></td>` +
        `</tr>`;
    }).join("") || `<tr><td colspan="7" class="muted">No counties to show.</td></tr>`;

    document.querySelectorAll("#hs-table tbody tr[data-f]").forEach((tr) =>
      tr.addEventListener("click", () => selectCounty(tr.dataset.f, "table")));
    const more = document.getElementById("hs-more");
    more.hidden = rows.length <= 25;
    more.textContent = S.showAll ? "Show top 25" : `Show all ${rows.length}`;
  }

  function renderAll() {
    renderCards();
    renderBars();
    restyle();
    drawDots();
    renderLegend();
    renderTable();
  }

  function fillMethods() {
    const set = (id, html) => { const el = document.getElementById(id); if (el) el.innerHTML = html; };
    set("hs-rule", `farm-mix index of ${pct1(H.mix_hi)} or more (about the top quarter of counties) and a main
      utility with at least ${H.omw_hi.toLocaleString("en-US")} MW of operating or ${H.pmw_hi.toLocaleString("en-US")} MW of
      planned data center load (each about the top quarter of counties)`);
    set("hs-elec", (H.elec * 100).toFixed(1) + "%");
  }

  initControls();
  initMap();
  fillMethods();
  renderAll();
})();
