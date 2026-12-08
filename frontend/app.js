(() => {
  "use strict";
  const cfg = window.APP_CONFIG || {};
  const $ = s => document.querySelector(s);
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  let catalog = null;
  let trip = "oneWay";
  let region = "All";

  const money = n => `${catalog.business.currency || "Rs"} ${Number(n).toLocaleString("en-US")}`;
  const mins = m => !m ? "" : m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? " " + (m % 60) + " min" : ""}`;
  const feeMark = s => esc(s).replace(/\((?=[^)]*(entry fee|closed))([^)]*)\)/gi, '<span class="fee">($2)</span>');

  async function load() {
    const base = (cfg.API_BASE || "").replace(/\/$/, "");
    try {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 6000);
      const r = await fetch(`${base}/api/catalog`, { signal: ctrl.signal, cache: "no-store" });
      clearTimeout(timer);
      if (!r.ok) throw new Error(r.status);
      return await r.json();
    } catch {
      const r = await fetch(cfg.FALLBACK_CATALOG || "data/catalog.json", { cache: "no-store" });
      const data = await r.json();
      data.tours = data.tours.filter(t => t.active);
      return data;
    }
  }

  function waLink(text) {
    return `https://wa.me/${catalog.business.whatsapp}${text ? "?text=" + encodeURIComponent(text) : ""}`;
  }

  function renderBusiness() {
    const b = catalog.business;
    document.querySelectorAll("[data-text]").forEach(el => {
      const v = el.dataset.text.split(".").reduce((o, k) => o?.[k], catalog);
      if (v) el.textContent = v;
    });
    document.querySelectorAll(".js-wa").forEach(a => a.href = waLink(`Hello ${b.contactName}, I'd like some information about a transfer or tour.`));
    document.querySelectorAll(".js-call").forEach(a => a.href = `tel:${b.phone.replace(/\s/g, "")}`);
    document.querySelectorAll(".js-mail").forEach(a => a.href = `mailto:${b.email}`);
    if (catalog.updatedAt) {
      const d = new Date(catalog.updatedAt);
      if (!isNaN(d)) $("#updated").textContent = `Updated ${d.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })}`;
    }
  }

  function renderBoard() {
    const picks = [
      ...catalog.transfers.slice().sort((a, b) => b.oneWay - a.oneWay).slice(0, 2).map(t => ({ name: `Airport → ${t.to}`, sub: "One way, per car", price: t.oneWay })),
      ...catalog.tours.slice(0, 1).map(t => ({ name: t.name, sub: `${t.durationHours} hours, per car`, price: t.pricePerCar }))
    ];
    $("#board").innerHTML = picks.map(p => `<div class="board-row"><span>${esc(p.name)}<small>${esc(p.sub)}</small></span><b>${money(p.price)}</b></div>`).join("");
  }

  function renderRegions() {
    const regions = ["All", ...new Set(catalog.transfers.map(t => t.region).filter(Boolean))];
    $("#regions").innerHTML = regions.map(r => `<button type="button" data-region="${esc(r)}" aria-pressed="${r === region}">${esc(r)}</button>`).join("");
  }

  function renderTariff() {
    const rows = catalog.transfers.filter(t => region === "All" || t.region === region);
    $("#tariff").innerHTML = rows.map(t => `
      <tr>
        <td><b>${esc(t.from)} → ${esc(t.to)}</b>${t.region ? `<span class="region">${esc(t.region)}</span>` : ""}</td>
        <td class="dur">${t.durationMin ? "about " + mins(t.durationMin) : ""}</td>
        <td class="price">${money(t[trip])}</td>
        <td class="act"><button class="btn btn-line btn-small" type="button" data-book="tr:${esc(t.id)}">Book</button></td>
      </tr>`).join("") || `<tr><td colspan="4">No transfers in this region yet.</td></tr>`;
    $("#extras").innerHTML = catalog.extras.map(e => `<span>${esc(e.name)}: <b>${money(e.price)}</b> ${esc(e.unit || "")}</span>`).join("");
  }

  function renderTours() {
    $("#tour-list").innerHTML = catalog.tours.map(t => `
      <article class="tour">
        <div class="tour-pic">
          ${t.image ? `<img src="${esc(t.image)}" alt="${esc(t.name)}" data-theme="${esc(t.theme || "")}" loading="lazy">` : (window.tourScene ? window.tourScene(t.theme, t.name) : "")}
          <span class="dur">${t.durationHours} hours</span>
          ${t.image && t.imageCredit ? `<span class="credit">Photo: ${esc(t.imageCredit)}</span>` : ""}
        </div>
        <span class="kind">${esc(t.kind || "Tour")}</span>
        <h3>${esc(t.name)}</h3>
        <div class="tour-price"><b>${money(t.pricePerCar)}</b><span class="muted">per car, up to ${t.maxPax} people</span></div>
        <p class="tour-meta">Extra hour: ${money(t.extraHourPrice)}</p>
        ${t.stops?.length ? `
          <details>
            <summary>${t.stops.length} stops on this tour</summary>
            <ul>${t.stops.map(s => `<li>${feeMark(s)}</li>`).join("")}</ul>
          </details>` : ""}
        ${t.package ? `
          <div class="package">
            <b>Day package: ${money(t.package.pricePerPax)} per person</b> <span class="muted">(book in advance)</span>
            <ul>${t.package.includes.map(s => `<li>${esc(s)}</li>`).join("")}</ul>
            ${t.package.bring ? `<p><strong>Bring:</strong> ${esc(t.package.bring)}</p>` : ""}
            ${t.package.notIncluded ? `<p><strong>Not included:</strong> ${esc(t.package.notIncluded)}</p>` : ""}
          </div>` : ""}
        <div class="spacer"></div>
        <button class="btn btn-main" type="button" data-book="to:${esc(t.id)}">Book this tour</button>
      </article>`).join("");
  }

  // ---------- booking form ----------
  function fillServices() {
    const tr = catalog.transfers.map(t => `<option value="tr:${esc(t.id)}">Transfer: ${esc(t.from)} → ${esc(t.to)}</option>`).join("");
    const to = catalog.tours.map(t => `<option value="to:${esc(t.id)}">Tour: ${esc(t.name)}</option>`).join("");
    $("#f-service").innerHTML = `<optgroup label="Airport transfers">${tr}</optgroup><optgroup label="Tours">${to}</optgroup>`;
  }

  function selected() {
    const [kind, id] = $("#f-service").value.split(":");
    const item = kind === "tr" ? catalog.transfers.find(t => t.id === id) : catalog.tours.find(t => t.id === id);
    return { kind, item };
  }

  function estimate() {
    const { kind, item } = selected();
    if (!item) return null;
    const pax = Math.max(1, parseInt($("#f-pax").value, 10) || 1);
    const lines = [];
    let total = 0;
    if (kind === "tr") {
      const t = $("#f-trip").value;
      lines.push([`${t === "return" ? "Return" : "One way"} transfer, per car`, item[t]]);
      total += item[t];
    } else {
      const hours = Math.max(0, parseInt($("#f-hours").value, 10) || 0);
      lines.push([`${item.name}, ${item.durationHours} h, per car`, item.pricePerCar]);
      total += item.pricePerCar;
      if (hours) { lines.push([`${hours} extra hour${hours > 1 ? "s" : ""}`, hours * item.extraHourPrice]); total += hours * item.extraHourPrice; }
      if (item.package && $("#f-package").checked) {
        lines.push([`Day package × ${pax}`, item.package.pricePerPax * pax]);
        total += item.package.pricePerPax * pax;
      }
    }
    const van = catalog.extras.find(e => e.id === "ex-van");
    if (pax > item.maxPax && van) { lines.push(["Van for more than " + item.maxPax + " people", van.price]); total += van.price; }
    return { kind, item, pax, lines, total };
  }

  function updateForm() {
    const { kind, item } = selected();
    $("#wrap-trip").hidden = kind !== "tr";
    $("#wrap-hours").hidden = kind !== "to";
    $("#wrap-package").hidden = !(kind === "to" && item?.package);
    if (item?.package) $("#package-price").textContent = money(item.package.pricePerPax);
    $("#f-flight").closest(".field").hidden = kind !== "tr";
    const e = estimate();
    if (!e) return;
    $("#est-total").textContent = money(e.total);
    $("#est-lines").innerHTML = e.lines.map(([l, v]) => `<li><span>${esc(l)}</span><span>${money(v)}</span></li>`).join("");
  }

  function pickService(value) {
    $("#f-service").value = value;
    if (value.startsWith("tr:")) $("#f-trip").value = trip;
    updateForm();
    $("#book").scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
    setTimeout(() => $("#f-date").focus({ preventScroll: true }), 400);
  }

  function submit(ev) {
    ev.preventDefault();
    const need = ["#f-date", "#f-time", "#f-pickup", "#f-pax", "#f-name"];
    const missing = need.filter(s => !$(s).value.trim());
    need.forEach(s => $(s).setAttribute("aria-invalid", missing.includes(s)));
    if (missing.length) {
      $("#form-error").textContent = "Please fill in the date, pickup time, pickup place, passengers and your name.";
      $(missing[0]).focus();
      return;
    }
    $("#form-error").textContent = "";
    const e = estimate();
    const date = new Date($("#f-date").value + "T00:00").toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
    const what = e.kind === "tr"
      ? `${$("#f-trip").value === "return" ? "Return" : "One-way"} transfer: ${e.item.from} → ${e.item.to}`
      : `Tour: ${e.item.name}`;
    const msg = [
      `Hello ${catalog.business.contactName}, I'd like to book:`,
      ``,
      `• ${what}`,
      `• Date: ${date}`,
      `• Pickup time: ${$("#f-time").value}`,
      `• Pickup place: ${$("#f-pickup").value.trim()}`,
      `• Passengers: ${e.pax}`,
      e.kind === "tr" && $("#f-flight").value.trim() ? `• Flight: ${$("#f-flight").value.trim()}` : null,
      e.kind === "to" && parseInt($("#f-hours").value, 10) > 0 ? `• Extra hours: ${parseInt($("#f-hours").value, 10)}` : null,
      e.kind === "to" && e.item.package && $("#f-package").checked ? `• With day package for ${e.pax}` : null,
      `• Name: ${$("#f-name").value.trim()}`,
      $("#f-notes").value.trim() ? `• Notes: ${$("#f-notes").value.trim()}` : null,
      ``,
      `Estimated price from the website: ${money(e.total)}`
    ].filter(l => l !== null).join("\n");
    window.open(waLink(msg), "_blank", "noopener");
  }

  function bind() {
    document.addEventListener("click", ev => {
      const b = ev.target.closest("button");
      if (!b) return;
      if (b.dataset.trip) {
        trip = b.dataset.trip;
        document.querySelectorAll("[data-trip]").forEach(x => x.setAttribute("aria-pressed", x === b));
        renderTariff();
      } else if (b.dataset.region) {
        region = b.dataset.region;
        renderRegions(); renderTariff();
      } else if (b.dataset.book) {
        pickService(b.dataset.book);
      }
    });
    ["#f-service", "#f-trip", "#f-hours", "#f-package", "#f-pax"].forEach(s => $(s).addEventListener("input", updateForm));
    $("#book-form").addEventListener("submit", submit);
    const today = new Date(); today.setMinutes(today.getMinutes() - today.getTimezoneOffset());
    $("#f-date").min = today.toISOString().slice(0, 10);
  }

  // if a tour photo fails to load, show its illustration instead
  document.addEventListener("error", ev => {
    const img = ev.target;
    const pic = img.tagName === "IMG" && img.closest(".tour-pic");
    if (!pic || !window.tourScene) return;
    pic.querySelector(".credit")?.remove();
    img.outerHTML = window.tourScene(img.dataset.theme, img.alt);
  }, true);

  load().then(data => {
    catalog = data;
    renderBusiness(); renderBoard(); renderRegions(); renderTariff(); renderTours(); fillServices();
    bind(); updateForm();
  }).catch(() => {
    const n = $("#notice");
    n.hidden = false;
    n.textContent = "Prices could not be loaded. Please contact us on WhatsApp.";
  });
})();
