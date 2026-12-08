(() => {
  "use strict";
  const cfg = window.APP_CONFIG || {};
  const API = (cfg.API_BASE || "").replace(/\/$/, "");
  const $ = s => document.querySelector(s);
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const REGIONS = ["North", "West", "South", "East", "Centre"];
  const THEMES = [["beach", "Beach"], ["north", "North coast church"], ["south", "Seven Coloured Earth"], ["city", "Port Louis"], ["island", "Island and speedboat"], ["dolphin", "Dolphins"], ["catamaran", "Catamaran"]];

  let token = null;
  let data = null;
  let dirty = false;

  try { token = sessionStorage.getItem("admin-token"); } catch {}

  // ---------- api ----------
  async function api(path, opts = {}) {
    const r = await fetch(API + path, {
      ...opts,
      headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(opts.headers || {}) }
    });
    let body = {};
    try { body = await r.json(); } catch {}
    if (r.status === 401 && path !== "/api/admin/login") { logout("Your session has ended. Please log in again."); throw new Error("401"); }
    if (!r.ok) throw Object.assign(new Error(body.error || `Error ${r.status}`), { body, status: r.status });
    return body;
  }

  function msg(el, type, text, list) {
    $(el).innerHTML = text ? `<div class="msg ${type}">${esc(text)}${list?.length ? `<ul>${list.map(l => `<li>${esc(l)}</li>`).join("")}</ul>` : ""}</div>` : "";
  }

  // ---------- views ----------
  function showLogin(text) {
    $("#login-view").hidden = false;
    $("#editor-view").hidden = true;
    $("#savebar").hidden = true;
    if (text) msg("#login-msg", "warn", text);
    $("#password").focus();
  }

  async function showEditor() {
    try {
      data = await api("/api/admin/catalog");
    } catch (e) {
      if (e.message !== "401") showLogin("Could not reach the server. Check that the backend is running and API_BASE in config.js is right.");
      return;
    }
    $("#login-view").hidden = true;
    $("#editor-view").hidden = false;
    $("#savebar").hidden = false;
    $("#brand").textContent = `${data.business.name} · Admin`;
    renderAll();
    setDirty(false);
  }

  function logout(text) {
    token = null;
    try { sessionStorage.removeItem("admin-token"); } catch {}
    showLogin(text);
  }

  // ---------- rendering ----------
  const input = (path, value, { type = "text", cls = "", attrs = "" } = {}) =>
    `<input class="${cls}" type="${type}" data-path="${path}" ${type === "number" ? 'min="0" step="1" inputmode="numeric"' : ""} value="${esc(value)}" ${attrs}>`;

  function renderTransfers() {
    $("#transfers-body").innerHTML = data.transfers.map((t, i) => `
      <tr>
        <td>${input(`transfers.${i}.from`, t.from, { attrs: 'aria-label="From"' })}</td>
        <td>${input(`transfers.${i}.to`, t.to, { attrs: 'aria-label="To"' })}</td>
        <td><select data-path="transfers.${i}.region" aria-label="Region">${REGIONS.map(r => `<option ${r === t.region ? "selected" : ""}>${r}</option>`).join("")}</select></td>
        <td>${input(`transfers.${i}.oneWay`, t.oneWay, { type: "number", cls: "num", attrs: 'aria-label="One way price"' })}</td>
        <td>${input(`transfers.${i}.return`, t.return, { type: "number", cls: "num", attrs: 'aria-label="Return price"' })}</td>
        <td>${input(`transfers.${i}.durationMin`, t.durationMin ?? "", { type: "number", cls: "tiny", attrs: 'aria-label="Driving minutes"' })}</td>
        <td>${input(`transfers.${i}.maxPax`, t.maxPax, { type: "number", cls: "tiny", attrs: 'aria-label="Max people" min="1"' })}</td>
        <td><button class="btn btn-danger btn-small" type="button" data-del="transfers.${i}" aria-label="Delete ${esc(t.to)}">Delete</button></td>
      </tr>`).join("");
  }

  function renderExtras() {
    $("#extras-body").innerHTML = data.extras.map((e, i) => `
      <tr>
        <td>${input(`extras.${i}.name`, e.name, { attrs: 'aria-label="Name"' })}</td>
        <td>${input(`extras.${i}.price`, e.price, { type: "number", cls: "num", attrs: 'aria-label="Price"' })}</td>
        <td>${input(`extras.${i}.unit`, e.unit || "", { attrs: 'aria-label="Unit"' })}</td>
        <td><button class="btn btn-danger btn-small" type="button" data-del="extras.${i}" aria-label="Delete ${esc(e.name)}">Delete</button></td>
      </tr>`).join("");
  }

  function renderTours() {
    $("#tours-body").innerHTML = data.tours.map((t, i) => `
      <div class="tour-ed ${t.active ? "" : "off"}">
        <header>
          <h3>${esc(t.name)}</h3>
          <div style="display:flex;gap:1rem;align-items:center">
            <label class="switch"><input type="checkbox" data-path="tours.${i}.active" ${t.active ? "checked" : ""}> Shown on website</label>
            <button class="btn btn-danger btn-small" type="button" data-del="tours.${i}">Delete</button>
          </div>
        </header>
        <div class="cols-2">
          <div class="field"><label>Name</label>${input(`tours.${i}.name`, t.name)}</div>
          <div class="field"><label>Type</label>${input(`tours.${i}.kind`, t.kind || "", { attrs: 'placeholder="Sightseeing, Full day..."' })}</div>
        </div>
        <div class="cols-2">
          <div class="field"><label>Picture</label>
            <select data-path="tours.${i}.theme">${THEMES.map(([v, l]) => `<option value="${v}" ${v === (t.theme || "beach") ? "selected" : ""}>${l}</option>`).join("")}</select>
            <p class="hint">Illustration shown when there is no photo.</p>
          </div>
          <div class="field"><label>Photo (optional)</label>${input(`tours.${i}.image`, t.image || "", { attrs: 'placeholder="images/north-tour.jpg or https://..."' })}
            <p class="hint">A photo replaces the illustration. Put the file in the images folder, or paste an https:// link.</p>
          </div>
          <div class="field"><label>Photo credit (optional)</label>${input(`tours.${i}.imageCredit`, t.imageCredit || "", { attrs: 'placeholder="e.g. Name / Unsplash"' })}</div>
        </div>
        <div class="cols">
          <div class="field"><label>Price per car (Rs)</label>${input(`tours.${i}.pricePerCar`, t.pricePerCar, { type: "number" })}</div>
          <div class="field"><label>Extra hour (Rs)</label>${input(`tours.${i}.extraHourPrice`, t.extraHourPrice, { type: "number" })}</div>
          <div class="field"><label>Hours</label>${input(`tours.${i}.durationHours`, t.durationHours, { type: "number" })}</div>
          <div class="field"><label>Max people</label>${input(`tours.${i}.maxPax`, t.maxPax, { type: "number", attrs: 'min="1"' })}</div>
        </div>
        <div class="field">
          <label>Stops, one per line</label>
          <textarea data-path="tours.${i}.stops" data-list rows="4">${esc((t.stops || []).join("\n"))}</textarea>
        </div>
        <label class="switch"><input type="checkbox" data-package="${i}" ${t.package ? "checked" : ""}> Has a day package (price per person)</label>
        ${t.package ? `
          <div class="pkg">
            <div class="cols-2">
              <div class="field"><label>Package price per person (Rs)</label>${input(`tours.${i}.package.pricePerPax`, t.package.pricePerPax, { type: "number" })}</div>
              <div class="field"><label>What to bring</label>${input(`tours.${i}.package.bring`, t.package.bring || "")}</div>
            </div>
            <div class="field"><label>Included, one per line</label><textarea data-path="tours.${i}.package.includes" data-list rows="4">${esc((t.package.includes || []).join("\n"))}</textarea></div>
            <div class="field" style="margin:0"><label>Not included</label>${input(`tours.${i}.package.notIncluded`, t.package.notIncluded || "")}</div>
          </div>` : ""}
      </div>`).join("");
  }

  function renderBusiness() {
    const b = data.business;
    const f = (k, label, hint = "") => `<div class="field"><label>${label}</label>${input(`business.${k}`, b[k] || "")}${hint ? `<p class="hint">${hint}</p>` : ""}</div>`;
    $("#business-body").innerHTML =
      f("name", "Business name") + f("tagline", "Short description") +
      f("contactName", "Contact person") + f("role", "Role") +
      f("phone", "Phone (shown on the site)") + f("whatsapp", "WhatsApp number", "Digits only, with country code, e.g. 23052578477") +
      f("email", "Email") + f("currency", "Currency label", "e.g. Rs");
  }

  function renderAll() { renderTransfers(); renderTours(); renderExtras(); renderBusiness(); }

  // ---------- editing ----------
  function setPath(path, value) {
    const keys = path.split(".");
    let o = data;
    keys.slice(0, -1).forEach(k => { o = o[k]; });
    o[keys.at(-1)] = value;
  }

  function setDirty(v) {
    dirty = v;
    $("#save").disabled = !v;
    $("#save-state").textContent = v ? "You have unsaved changes" : "All changes saved";
    $("#save-state").classList.toggle("dirty", v);
  }

  function slug(s) {
    return (s || "item").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) + "-" + Math.random().toString(36).slice(2, 6);
  }

  document.addEventListener("input", ev => {
    const el = ev.target;
    if (!el.dataset.path || !data) return;
    let v;
    if (el.type === "checkbox") v = el.checked;
    else if (el.type === "number") v = el.value === "" ? null : Number(el.value);
    else if ("list" in el.dataset) v = el.value.split("\n").map(s => s.trim()).filter(Boolean);
    else v = el.value;
    setPath(el.dataset.path, v);
    if (el.dataset.path.endsWith(".active")) el.closest(".tour-ed").classList.toggle("off", !v);
    setDirty(true);
  });

  document.addEventListener("change", ev => {
    const el = ev.target;
    if (el.dataset.package !== undefined) {
      const t = data.tours[+el.dataset.package];
      if (el.checked) t.package = t._savedPackage || { pricePerPax: 0, includes: [], bring: "", notIncluded: "" };
      else { t._savedPackage = t.package; t.package = null; }
      renderTours(); setDirty(true);
    }
  });

  document.addEventListener("click", ev => {
    const b = ev.target.closest("button");
    if (!b) return;
    if (b.dataset.tab) {
      document.querySelectorAll("[data-tab]").forEach(x => x.setAttribute("aria-selected", x === b));
      document.querySelectorAll("[data-panel]").forEach(p => p.hidden = p.dataset.panel !== b.dataset.tab);
    }
    if (b.dataset.del) {
      const [list, i] = b.dataset.del.split(".");
      const item = data[list][+i];
      const label = item.to || item.name || "this item";
      if (!confirm(`Delete "${label}"? It's removed from the website when you save.`)) return;
      data[list].splice(+i, 1);
      renderAll(); setDirty(true);
    }
  });

  $("#add-transfer").addEventListener("click", () => {
    data.transfers.push({ id: slug("tr"), from: "SSR Airport", to: "", region: "North", oneWay: 0, return: 0, durationMin: null, maxPax: 4 });
    renderTransfers(); setDirty(true);
    document.querySelector(`[data-path="transfers.${data.transfers.length - 1}.to"]`).focus();
  });
  $("#add-extra").addEventListener("click", () => {
    data.extras.push({ id: slug("ex"), name: "", price: 0, unit: "" });
    renderExtras(); setDirty(true);
    document.querySelector(`[data-path="extras.${data.extras.length - 1}.name"]`).focus();
  });
  $("#add-tour").addEventListener("click", () => {
    data.tours.push({ id: slug("tour"), name: "New tour", kind: "Sightseeing", durationHours: 8, pricePerCar: 0, maxPax: 4, extraHourPrice: 0, active: false, theme: "beach", image: "", stops: [], package: null });
    renderTours(); setDirty(true);
    document.querySelector(`[data-path="tours.${data.tours.length - 1}.name"]`).select();
  });

  // ---------- save / login ----------
  function clean(d) {
    const copy = JSON.parse(JSON.stringify(d, (k, v) => k === "_savedPackage" ? undefined : v));
    copy.transfers.forEach(t => { if (t.durationMin === null) delete t.durationMin; });
    return copy;
  }

  $("#save").addEventListener("click", async () => {
    $("#save").disabled = true;
    $("#save-state").textContent = "Saving…";
    try {
      const r = await api("/api/admin/catalog", { method: "PUT", body: JSON.stringify(clean(data)) });
      data.updatedAt = r.updatedAt;
      setDirty(false);
      msg("#top-msg", "ok", `Saved. The website shows the new prices now (${new Date(r.updatedAt).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}).`);
    } catch (e) {
      if (e.message === "401") return;
      setDirty(true);
      msg("#top-msg", "err", e.body?.error || "Could not save. Check your connection and try again.", e.body?.details);
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  });

  $("#download").addEventListener("click", () => {
    const blob = new Blob([JSON.stringify(clean(data), null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `prices-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  });

  $("#logout").addEventListener("click", () => {
    if (dirty && !confirm("You have unsaved changes. Log out anyway?")) return;
    logout();
  });

  $("#login-form").addEventListener("submit", async ev => {
    ev.preventDefault();
    msg("#login-msg", "", "");
    try {
      const r = await api("/api/admin/login", { method: "POST", body: JSON.stringify({ password: $("#password").value }) });
      token = r.token;
      try { sessionStorage.setItem("admin-token", token); } catch {}
      $("#password").value = "";
      showEditor();
    } catch (e) {
      msg("#login-msg", "err", e.status ? e.message : "Could not reach the server. Check that the backend is running.");
    }
  });

  window.addEventListener("beforeunload", ev => { if (dirty) { ev.preventDefault(); ev.returnValue = ""; } });

  token ? showEditor() : showLogin();
})();
