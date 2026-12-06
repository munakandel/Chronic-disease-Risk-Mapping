/* Chronic disease risk explorer. Plain JavaScript, data from explorer/data/*.json. */
(async () => {
  "use strict";
  const $ = (s) => document.querySelector(s);
  const NS = "http://www.w3.org/2000/svg";
  const fmt = (n) => n.toLocaleString("en-US");
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const CLASS = ["Low", "Medium", "High"];
  const STATES = { "01": ["AL", "Alabama"], "02": ["AK", "Alaska"], "04": ["AZ", "Arizona"], "05": ["AR", "Arkansas"], "06": ["CA", "California"], "08": ["CO", "Colorado"], "09": ["CT", "Connecticut"], "10": ["DE", "Delaware"], "11": ["DC", "District of Columbia"], "12": ["FL", "Florida"], "13": ["GA", "Georgia"], "15": ["HI", "Hawaii"], "16": ["ID", "Idaho"], "17": ["IL", "Illinois"], "18": ["IN", "Indiana"], "19": ["IA", "Iowa"], "20": ["KS", "Kansas"], "21": ["KY", "Kentucky"], "22": ["LA", "Louisiana"], "23": ["ME", "Maine"], "24": ["MD", "Maryland"], "25": ["MA", "Massachusetts"], "26": ["MI", "Michigan"], "27": ["MN", "Minnesota"], "28": ["MS", "Mississippi"], "29": ["MO", "Missouri"], "30": ["MT", "Montana"], "31": ["NE", "Nebraska"], "32": ["NV", "Nevada"], "33": ["NH", "New Hampshire"], "34": ["NJ", "New Jersey"], "35": ["NM", "New Mexico"], "36": ["NY", "New York"], "37": ["NC", "North Carolina"], "38": ["ND", "North Dakota"], "39": ["OH", "Ohio"], "40": ["OK", "Oklahoma"], "41": ["OR", "Oregon"], "42": ["PA", "Pennsylvania"], "44": ["RI", "Rhode Island"], "45": ["SC", "South Carolina"], "46": ["SD", "South Dakota"], "47": ["TN", "Tennessee"], "48": ["TX", "Texas"], "49": ["UT", "Utah"], "50": ["VT", "Vermont"], "51": ["VA", "Virginia"], "53": ["WA", "Washington"], "54": ["WV", "West Virginia"], "55": ["WI", "Wisconsin"], "56": ["WY", "Wyoming"] };
  const RAMP = ["#F6E7EA", "#EBC0C8", "#DC8C9B", "#C85A6E", "#A8304A", "#6E1A2C"], CUTS = [0.05, 0.15, 0.3, 0.45, 0.6];
  const color = (v) => { let i = 0; while (i < CUTS.length && v >= CUTS[i]) i++; return RAMP[i]; };

  const [topo, states, counties] = await Promise.all(["us-counties.json", "data/states.json", "data/counties.json"].map((u) => fetch(u).then((r) => r.json())));
  const feats = topojson.feature(topo, topo.objects.counties).features;
  const nameOf = Object.fromEntries(feats.map((f) => [f.id, (f.properties && f.properties.n) || f.id]));

  // ---- draw every county once; zooming is just a viewBox change
  const svg = $("#map"), tip = $("#tip");
  const ring = (r) => "M" + r.map((p) => p[0].toFixed(1) + "," + p[1].toFixed(1)).join("L") + "Z";
  const toPath = (g) => g.type === "Polygon" ? g.coordinates.map(ring).join("") : g.type === "MultiPolygon" ? g.coordinates.map((p) => p.map(ring).join("")).join("")
    : g.coordinates.map((l) => "M" + l.map((p) => p[0].toFixed(1) + "," + p[1].toFixed(1)).join("L")).join("");
  const paths = {};
  const frag = document.createDocumentFragment();
  for (const f of feats) {
    const p = document.createElementNS(NS, "path");
    p.setAttribute("d", toPath(f.geometry));
    const c = counties[f.id];
    p.setAttribute("class", "c" + (c ? "" : " none"));
    if (c) p.style.fill = color(c[1]);
    p.dataset.id = f.id;
    frag.appendChild(p); paths[f.id] = p;
  }
  const mesh = document.createElementNS(NS, "path");
  mesh.setAttribute("class", "st");
  mesh.setAttribute("d", toPath(topojson.mesh(topo, topo.objects.states, (a, b) => a !== b)));
  frag.appendChild(mesh);
  svg.appendChild(frag);

  // ---- state list
  const sel = $("#state");
  Object.entries(STATES).sort((a, b) => a[1][1].localeCompare(b[1][1])).forEach(([fips, [ab, name]]) => {
    const o = document.createElement("option");
    o.value = ab; o.textContent = name + (states[ab] ? "" : " (no data)"); o.disabled = !states[ab];
    sel.appendChild(o);
  });
  const fipsOf = Object.fromEntries(Object.entries(STATES).map(([f, [ab]]) => [ab, f]));

  let stateData = null, current = null, sortBy = "risk", showAll = false;
  const cache = {};
  async function loadState(ab) { return cache[ab] || (cache[ab] = await fetch(`data/state-${ab}.json`).then((r) => r.json())); }

  function zoomTo(ids) {
    const box = ids.map((id) => paths[id].getBBox()).reduce((a, b) => ({ x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), x2: Math.max(a.x2, b.x + b.width), y2: Math.max(a.y2, b.y + b.height) }), { x: 1e9, y: 1e9, x2: -1e9, y2: -1e9 });
    const pad = 12, w = box.x2 - box.x + pad * 2, h = box.y2 - box.y + pad * 2;
    // keep the map's shape: grow the shorter side
    const ar = 975 / 610; let W = w, H = h;
    if (W / H > ar) H = W / ar; else W = H * ar;
    svg.setAttribute("viewBox", `${box.x - pad - (W - w) / 2} ${box.y - pad - (H - h) / 2} ${W} ${H}`);
  }

  async function pickState(ab, keepCounty) {
    hideTip();
    const list = $("#county-list"), input = $("#county");
    if (!ab) {
      stateData = null; svg.setAttribute("viewBox", "0 0 975 610");
      Object.values(paths).forEach((p) => p.classList.remove("dim"));
      input.disabled = true; input.value = ""; input.placeholder = "Choose a state first";
      const tot = Object.values(states).reduce((a, s) => ({ t: a.t + s.tracts, h: a.h + s.high, x: a.x + s.hot }), { t: 0, h: 0, x: 0 });
      $("#summary").innerHTML = `United States: <b>${fmt(tot.t)}</b> neighborhoods, <b>${Math.round((tot.h / tot.t) * 100)}%</b> at high risk`;
      if (!keepCounty) { location.hash = ""; showEmpty(); }
      return;
    }
    stateData = await loadState(ab);
    const fp = fipsOf[ab], ids = Object.keys(paths).filter((id) => id.startsWith(fp));
    Object.entries(paths).forEach(([id, p]) => p.classList.toggle("dim", !id.startsWith(fp)));
    zoomTo(ids);
    const s = states[ab];
    $("#summary").innerHTML = `${esc(STATES[fp][1])}: <b>${fmt(s.tracts)}</b> neighborhoods, <b>${Math.round((s.high / s.tracts) * 100)}%</b> at high risk`;
    list.innerHTML = Object.keys(stateData.counties).map((c) => `<option value="${esc(nameOf[c] || c)}"></option>`).sort().join("");
    input.disabled = false; input.placeholder = "Type a county name"; input.value = "";
    if (!keepCounty) { location.hash = ab; showEmpty(); }
  }

  function showEmpty() {
    $("#detail").innerHTML = `<div class="empty">
      <h2>${stateData ? "Now click a county on the map" : "Pick a state, or try one of these"}</h2>
      <div class="try">${[["48201", "Harris County, TX"], ["17031", "Cook County, IL"], ["06037", "Los Angeles County, CA"], ["48245", "Jefferson County, TX"]].filter(([id]) => counties[id]).map(([id, n]) => `<button type="button" data-id="${id}">${n}</button>`).join("")}</div>
      <h3>How to read the results</h3>
      <ul class="key">
        <li><span class="chip c0">Low</span><span class="chip c1">Medium</span><span class="chip c2">High</span><span>Predicted risk for the neighborhood</span></li>
        <li><span class="probs demo"><i style="flex:.15"></i><i style="flex:.25"></i><i style="flex:.6"></i></span><span>How sure the model is about each level</span></li>
        <li><span class="hot">Emerging hotspot</span><span>Looks low risk today, but the model expects it to rise</span></li>
      </ul>
    </div>`;
  }

  async function pickCounty(id) {
    const ab = STATES[id.slice(0, 2)]?.[0];
    if (!ab || !counties[id]) return;
    if (sel.value !== ab) { sel.value = ab; await pickState(ab, true); }
    current = id; showAll = false;
    Object.values(paths).forEach((p) => p.classList.remove("sel"));
    paths[id].classList.add("sel");
    paths[id].parentNode.insertBefore(paths[id], mesh);   // draw selected outline on top
    $("#county").value = nameOf[id] || "";
    location.hash = `${ab}/${id}`;
    renderCounty();
  }

  function renderCounty() {
    const id = current, rows = stateData.counties[id] || [];
    const name = nameOf[id] || id, st = STATES[id.slice(0, 2)][1];
    const high = rows.filter((r) => r[2] === 2).length, hot = rows.filter((r) => r[1] === 0 && r[2] >= 1).length;
    const pop = rows.reduce((a, r) => a + r[6], 0);
    const sorted = rows.slice().sort(sortBy === "risk" ? (a, b) => b[5] - a[5] : sortBy === "pop" ? (a, b) => b[6] - a[6] : (a, b) => a[0].localeCompare(b[0]));
    const tractName = (code) => { const n = parseInt(code.slice(0, 4), 10), d = code.slice(4); return `Tract ${n}${d === "00" ? "" : "." + d}`; };
    $("#detail").innerHTML = `
      <div class="county-head"><h2>${esc(name)} County, ${esc(st)}</h2><p>${fmt(rows.length)} neighborhoods (census tracts), about ${fmt(pop)} people</p></div>
      <div class="stats">
        <div><b>${Math.round((high / rows.length) * 100)}%</b><span>of neighborhoods at high risk</span></div>
        <div><b>${hot}</b><span>emerging hotspots</span></div>
        <div><b>${fmt(pop)}</b><span>people</span></div>
      </div>
      <div class="sort" role="group" aria-label="Sort tracts">Sort by
        <button type="button" data-s="risk" aria-pressed="${sortBy === "risk"}">Risk</button>
        <button type="button" data-s="pop" aria-pressed="${sortBy === "pop"}">Population</button>
        <button type="button" data-s="id" aria-pressed="${sortBy === "id"}">Tract</button>
      </div>
      <ul class="tracts">${sorted.slice(0, showAll ? sorted.length : 100).map((r) => {
        const isHot = r[1] === 0 && r[2] >= 1;
        const agree = r[1] === r[2];
        return `<li class="tract">
          <span><span class="name">${tractName(r[0])}</span>${isHot ? '<span class="hot" title="Low risk now, predicted higher">Emerging hotspot</span>' : ""}<br><span class="pop">${fmt(r[6])} people</span></span>
          <span class="chip c${r[2]}" title="Predicted class">${CLASS[r[2]]}</span>
          <span class="probs" title="Model confidence: low ${Math.round(r[3] * 100)}%, medium ${Math.round(r[4] * 100)}%, high ${Math.round(r[5] * 100)}%"><i style="flex:${r[3]}"></i><i style="flex:${r[4]}"></i><i style="flex:${r[5]}"></i></span>
          <span class="note">${Math.round(r[5] * 100)}% chance of high risk · today's data: ${CLASS[r[1]].toLowerCase()}</span>
        </li>`; }).join("")}</ul>${!showAll && sorted.length > 100 ? `<button type="button" class="more">Show all ${fmt(sorted.length)} tracts</button>` : ""}`;
    const more = $("#detail .more"); if (more) more.addEventListener("click", () => { showAll = true; renderCounty(); });
    $("#detail").querySelectorAll(".sort button").forEach((b) => b.addEventListener("click", () => { sortBy = b.dataset.s; renderCounty(); }));
  }

  // ---- events
  sel.addEventListener("change", () => pickState(sel.value));
  $("#county").addEventListener("change", (e) => {
    const v = e.target.value.trim().toLowerCase(), fp = fipsOf[sel.value];
    const id = Object.keys(stateData?.counties || {}).find((c) => c.startsWith(fp) && (nameOf[c] || "").toLowerCase() === v);
    if (id) pickCounty(id);
  });
  svg.addEventListener("click", (e) => { const p = e.target.closest("path.c"); if (p && !p.classList.contains("none") && !p.classList.contains("dim")) pickCounty(p.dataset.id); });
  svg.addEventListener("pointermove", (e) => {
    const p = e.target.closest("path.c");
    if (!p || p.classList.contains("dim")) return hideTip();
    const id = p.dataset.id, c = counties[id], st = STATES[id.slice(0, 2)];
    tip.innerHTML = `<b>${esc(nameOf[id])}${st ? ", " + st[0] : ""}</b><br>` + (c ? `${Math.round(c[1] * 100)}% of ${fmt(c[0])} neighborhoods at high risk<br><i>Click to see them</i>` : "Not in the modeled data");
    tip.hidden = false;
    const r = svg.parentNode.getBoundingClientRect();
    tip.style.left = Math.min(e.clientX - r.left + 14, r.width - tip.offsetWidth - 4) + "px";
    tip.style.top = Math.max(0, e.clientY - r.top - tip.offsetHeight - 10) + "px";
  });
  svg.addEventListener("pointerleave", hideTip);
  $("#detail").addEventListener("click", (e) => { const b = e.target.closest("[data-id]"); if (b) pickCounty(b.dataset.id); });
  function hideTip() { tip.hidden = true; }

  // ---- start from the link, if it names a place (#TX or #TX/48201)
  const [hAb, hId] = decodeURIComponent(location.hash.slice(1)).split("/");
  if (hId && counties[hId]) pickCounty(hId);
  else if (hAb && states[hAb]) { sel.value = hAb; pickState(hAb); }
  else pickState("");
})();
