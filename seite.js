"use strict";
(() => {
  const NAMEN = { ham: "Flughafen Hamburg", bre: "Flughafen Bremen", haj: "Flughafen Hannover", hhbf: "Hamburg Hbf", row: "Klinikum Rotenburg" };
  const GELB = "#ffcc00", LAND = "#eef0dd";
  const ruhig = matchMedia("(prefers-reduced-motion: reduce)"), rechner = matchMedia("(min-width: 62.01rem)");
  const $ = (s) => document.querySelector(s);

  /* ---------- Karte: eigene Kacheln aus dem Ordner kacheln/, nichts von fremden Servern ---------- */
  const K = window.KARTE, cv = $("#karte"), cx = cv.getContext("2d"), dpr = () => Math.min(devicePixelRatio || 1, 2);
  const wege = {};
  for (const [k, z] of Object.entries(K.ziele)) {
    const p = [], l = [0]; let x = 0, y = 0;
    for (let i = 0; i < z.weg.length; i += 2) { x += z.weg[i]; y += z.weg[i + 1]; p.push([x / 20, y / 20]); }
    for (let i = 1; i < p.length; i++) l.push(l[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]));
    wege[k] = { p, l, ges: l[l.length - 1] };
  }
  let ziel = "ham", blick = null, von = null, nach = null, start = 0, lauf = 0, anteil = 1, breite = 0, hoehe = 0, bestellt = 0;

  const kacheln = new Map();
  function kachel(z, x, y) {
    const g = K.kacheln[z]; if (!g || x < g[0] || x > g[1] || y < g[2] || y > g[3]) return null;
    const id = `${z}/${x}/${y}`; let b = kacheln.get(id);
    if (!b) { b = new Image(); b.decoding = "async"; b.onload = () => { b.da = true; if (!bestellt) bestellt = requestAnimationFrame(() => { bestellt = 0; male(anteil); }); }; b.src = `kacheln/${id}.webp`; kacheln.set(id, b); }
    return b;
  }
  function stufe(s) { return Math.max(8, Math.min(13, Math.round(10 + Math.log2(s) + (dpr() > 1 ? .15 : -.35)))); }
  function sichtbar(z, b) {
    const g = 256 * 2 ** (10 - z), [ox, oy] = K.nullpunkt, aus = [];
    const x0 = Math.floor(((0 - b.x) / b.s + ox) / g), x1 = Math.floor(((breite - b.x) / b.s + ox) / g), y0 = Math.floor(((0 - b.y) / b.s + oy) / g), y1 = Math.floor(((hoehe - b.y) / b.s + oy) / g);
    for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) aus.push([z, x, y, (x * g - ox) * b.s + b.x, (y * g - oy) * b.s + b.y, g * b.s]);
    return aus;
  }
  function grund() {
    const z = stufe(blick.s);
    // Gröbere Stufen zuerst: füllt Ränder und überbrückt das Laden
    for (const q of [8, z - 1, z]) {
      if (q < 8 || (q === 8 && z === 8 && q !== z)) continue;
      for (const [a, x, y, px, py, g] of sichtbar(q, blick)) { const b = kachel(a, x, y); if (b && b.da) cx.drawImage(b, Math.floor(px), Math.floor(py), Math.ceil(g) + 1, Math.ceil(g) + 1); }
    }
  }

  // Ausschnitt so wählen, dass die Strecke im freien Kartenbereich liegt (am Rechner rechts neben dem Schild)
  const textkante = () => rechner.matches ? $(".schild-platz").getBoundingClientRect().right - cv.getBoundingClientRect().left : 0;
  const leiste = () => rechner.matches ? $("#ziele").offsetHeight : 0;
  function ausschnitt(k) {
    const xs = wege[k].p.map((q) => q[0]), ys = wege[k].p.map((q) => q[1]), r = rechner.matches;
    const links = r ? textkante() + 130 : 70, oben = r ? 90 : 130, unten = leiste() + (r ? 90 : 84), rechts = r ? 150 : 70;
    const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
    const s = Math.min((breite - links - rechts) / Math.max(x1 - x0, 1), (hoehe - oben - unten) / Math.max(y1 - y0, 1), 10);
    return { s, x: (links + breite - rechts) / 2 - s * (x0 + x1) / 2, y: (oben + hoehe - unten) / 2 - s * (y0 + y1) / 2 };
  }
  const px = (q) => [q[0] * blick.s + blick.x, q[1] * blick.s + blick.y];
  function zug(p, farbe, b) { cx.strokeStyle = farbe; cx.lineWidth = b; cx.beginPath(); p.forEach((q, i) => cx[i ? "lineTo" : "moveTo"](...px(q))); cx.stroke(); }
  function schrift(t, x, y, g, fett) {
    cx.font = `${fett ? 700 : 400} ${g}px "D-DIN",sans-serif`; cx.textAlign = "center"; cx.textBaseline = "middle";
    cx.lineWidth = fett ? 5 : 4; cx.strokeStyle = "rgb(255 255 255 / .88)"; cx.strokeText(t, x, y); cx.fillStyle = "#000"; cx.fillText(t, x, y);
  }
  function nummer(t, x, y) {
    const ab = t[0] === "A", n = ab ? t.slice(1).trim() : t.slice(1).trim(); cx.font = '700 12px "D-DIN",sans-serif';
    const b = Math.max(20, cx.measureText(n).width + (ab ? 15 : 9)), h = 17;
    cx.beginPath();
    if (ab) { const i = 5; cx.moveTo(x - b / 2 + i, y - h / 2); cx.lineTo(x + b / 2 - i, y - h / 2); cx.lineTo(x + b / 2, y); cx.lineTo(x + b / 2 - i, y + h / 2); cx.lineTo(x - b / 2 + i, y + h / 2); cx.lineTo(x - b / 2, y); cx.closePath(); }
    else cx.roundRect(x - b / 2, y - h / 2, b, h, 3);
    cx.fillStyle = ab ? "#00507c" : GELB; cx.strokeStyle = ab ? "#fff" : "#000"; cx.lineWidth = ab ? 1.6 : 1.2; cx.fill(); cx.stroke();
    cx.fillStyle = ab ? "#fff" : "#000"; cx.textAlign = "center"; cx.textBaseline = "middle"; cx.fillText(n, x, y + .5);
  }
  function teil(w, a) {
    const bis = w.ges * a, p = [w.p[0]]; let i = 1;
    for (; i < w.p.length && w.l[i] <= bis; i++) p.push(w.p[i]);
    if (i < w.p.length) { const t = (bis - w.l[i - 1]) / (w.l[i] - w.l[i - 1] || 1), A = w.p[i - 1], B = w.p[i]; p.push([A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t]); }
    const e = p[p.length - 1]; let j = p.length - 1; while (j > 0 && Math.hypot(e[0] - p[j][0], e[1] - p[j][1]) * blick.s < 16) j--;
    return { p, e, winkel: Math.atan2(e[1] - p[j][1], e[0] - p[j][0]) };
  }

  // Kombi-Taxi von oben in Hellelfenbein, Front nach rechts. Einmal groß gezeichnet, dann verkleinert.
  const wagen = (() => {
    const c = document.createElement("canvas"), f = 5; c.width = 84 * f; c.height = 44 * f; const g = c.getContext("2d"); g.scale(f, f); g.translate(42, 22);
    const form = (d, farbe) => { g.fillStyle = farbe; g.fill(new Path2D(d)); }, linie = (d, farbe, b) => { g.strokeStyle = farbe; g.lineWidth = b; g.stroke(new Path2D(d)); };
    const umriss = "M-28-11.500C-30-11-31-9-31.200-5V5C-31-9-31 9-31.200 5C-31 9-30 11-28 11.500L-18 12.300H14L23 11.700C28 11 31 8.500 32 4C32.500 1.500 32.500-1.500 32-4C31-8.500 28-11 23-11.700L14-12.300H-18Z";
    g.save(); g.filter = `blur(${2.2 * f}px)`; g.translate(1.500, 2.500); form(umriss, "rgb(0 0 0 / .55)"); g.restore();
    form("M9-12 10.500-15.500 13-15.800 12.500-11.500ZM9 12 10.500 15.500 13 15.800 12.500 11.500Z", "#1d2225");
    const lack = g.createLinearGradient(0, -12.500, 0, 12.500); [["0", "#b9a886"], [".16", "#eadcbf"], [".5", "#f8f0dd"], [".84", "#e6d7b8"], ["1", "#ad9c7a"]].forEach(([s, q]) => lack.addColorStop(+s, q));
    form(umriss, lack); linie(umriss, "#4a4232", .7);
    linie("M14.500-9.500C20-9 26-7.500 30-4M14.500 9.500C20 9 26 7.500 30 4", "rgb(90 78 50 / .55)", .5); linie("M16-3.500C21-3.200 26-2.600 31-1.600M16 3.500C21 3.200 26 2.600 31 1.600", "rgb(90 78 50 / .25)", .5);
    const glas = g.createLinearGradient(6, -9, 14, 9); glas.addColorStop(0, "#4b5d68"); glas.addColorStop(.45, "#1b252b"); glas.addColorStop(1, "#33434d");
    form("M6.500-8.300 13.500-10.300C16-5 16-5 16 0C16 5 16 5 13.500 10.300L6.500 8.300C7.500 3 7.500-3 6.500-8.300Z", glas);
    form("M-25.500-8.500-28.800-9.600C-29.800-4-29.800 4-28.800 9.600L-25.500 8.500C-26.300 3-26.300-3-25.500-8.500Z", glas);
    form("M-23.500-9.600 5-9.400 10.500-11.200-21-11.300ZM-23.500 9.600 5 9.400 10.500 11.200-21 11.300Z", "#222c32");
    linie("M-13.500-11.300V-9.500M-4-11.300V-9.500M-13.500 11.300V9.500M-4 11.300V9.500", "#d9caa8", .9);
    linie("M-23-8.500H4.500M-23 8.500H4.500", "#8f9498", .8);
    form("M28.500-9.300C30.500-8 31.500-6 31.800-4.200L29-5.200C28.500-6.600 28-8 27-9.800ZM28.500 9.300C30.500 8 31.500 6 31.800 4.200L29 5.200C28.500 6.600 28 8 27 9.800Z", "#f7fbff");
    form("M-30.900-8.500-29.600-10.700-28.500-10.200-30-6ZM-30.900 8.500-29.600 10.700-28.500 10.200-30 6Z", "#b5121b");
    g.fillStyle = "rgb(0 0 0 / .3)"; g.fillRect(-6, -6.700, 5.500, 14);
    g.fillStyle = "#000"; g.beginPath(); g.roundRect(-6.700, -7.400, 5.600, 14.800, 1.200); g.fill(); g.fillStyle = GELB; g.beginPath(); g.roundRect(-6, -6.700, 4.200, 13.400, .8); g.fill();
    g.save(); g.translate(-3.850, 0); g.rotate(Math.PI / 2); g.fillStyle = "#000"; g.font = "700 4.300px sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText("TAXI", 0, .2); g.restore();
    return c;
  })();
  function taxi(q, w) { const [x, y] = px(q); cx.save(); cx.translate(x, y); cx.rotate(w); cx.imageSmoothingQuality = "high"; cx.drawImage(wagen, -38, -20, 76, 76 * wagen.height / wagen.width); cx.restore(); }

  function male(a) {
    if (!blick) return; anteil = a;
    const d = dpr(), frei = textkante(), boden = hoehe - leiste(); cx.setTransform(d, 0, 0, d, 0, 0);
    cx.fillStyle = LAND; cx.fillRect(0, 0, breite, hoehe); cx.lineCap = cx.lineJoin = "round"; grund();
    // Am Rechner liegt links Text auf der Karte: dort die Karte zurücknehmen
    if (frei) { const g = cx.createLinearGradient(0, 0, frei + 110, 0); g.addColorStop(0, "rgb(238 240 221 / .95)"); g.addColorStop(.72, "rgb(238 240 221 / .86)"); g.addColorStop(1, "rgb(238 240 221 / 0)"); cx.fillStyle = g; cx.fillRect(0, 0, frei + 110, hoehe); }
    const w = wege[ziel], t = teil(w, a), [zx, zy] = px(w.p[w.p.length - 1]), [sx, sy] = px(w.p[0]);
    cx.globalAlpha = .45; cx.setLineDash([1, 9]); zug(w.p, "#000", 5); cx.setLineDash([]); cx.globalAlpha = 1;
    zug(t.p, "rgb(255 255 255 / .75)", 15); zug(t.p, "#000", 11); zug(t.p, GELB, 6);
    const unten = zy > sy, lx = Math.min(Math.max(zx, frei + 125), breite - 110), ly = zy + (unten ? 46 : -46), ay = sy + (unten ? -32 : 32);
    const belegt = [[zx, zy, 44, 26], [lx, ly, 100, 16], [sx, sy, 20, 16], [sx, ay, 50, 14], [breite - 140, frei ? 10 : hoehe - 10, 150, 14]];
    // Strecke freihalten: alle ~18 px ein gesperrtes Feld
    const spur = []; let zuletzt = null;
    for (const q of w.p) { const r = px(q); if (!zuletzt) { zuletzt = r; spur.push(r); continue; } const e = Math.hypot(r[0] - zuletzt[0], r[1] - zuletzt[1]), c = Math.floor(e / 18); for (let i = 1; i <= c; i++) spur.push([zuletzt[0] + (r[0] - zuletzt[0]) * i / c, zuletzt[1] + (r[1] - zuletzt[1]) * i / c]); if (c) zuletzt = r; }
    const strecke = (x, y, b, h) => spur.some((q) => Math.abs(q[0] - x) < b + 7 && Math.abs(q[1] - y) < h + 7);
    const passt = (x, y, b, h) => x - b > (frei ? frei + 20 : 8) && x + b < breite - 8 && y > (frei ? 18 : 88) && y < boden - 16 && !belegt.some((q) => Math.abs(q[0] - x) < q[2] + b && Math.abs(q[1] - y) < q[3] + h);
    const schmal = breite < 700, abArt = blick.s > 3 ? 0 : 1; let n = 0;
    for (const [name, x, y, art] of K.orte) {
      if (n >= (schmal ? 9 : 26) || art < abArt) continue;
      const g = art === 2 ? 20 : art ? 15 : 14, b = name.length * g * .27 + 12, h = g * .6 + 6, [mx, my] = px([x, y]);
      if (mx < 0 || my < 0 || mx > breite || my > boden) continue;
      const ort = [[0, 0], [0, -22], [0, 22], [b + 10, 0], [-b - 10, 0]].map(([p, q]) => [mx + p, my + q]).find(([p, q]) => passt(p, q, b, h) && !strecke(p, q, b - 6, h - 6));
      if (!ort) continue; const [ox, oy] = ort;
      belegt.push([ox, oy, b, h]); schrift(name, ox, oy, g, art === 2); n++;
    }
    let m = 0;
    for (const [ref, x, y] of K.schilder) { const [ox, oy] = px([x, y]); if (m >= (schmal ? 6 : 18) || !passt(ox, oy, 16, 12) || (ref[0] === "B" && strecke(ox, oy, 12, 8))) continue; if (belegt.some((q) => q[4] === ref && Math.hypot(q[0] - ox, q[1] - oy) < 260)) continue; belegt.push([ox, oy, 16, 12, ref]); nummer(ref, ox, oy); m++; }
    for (const [x, y] of [[sx, sy], [zx, zy]]) { cx.beginPath(); cx.arc(x, y, 8, 0, 7); cx.fillStyle = "#fff"; cx.fill(); cx.lineWidth = 4.5; cx.strokeStyle = "#000"; cx.stroke(); }
    schrift(NAMEN[ziel], lx, ly, 22, true); schrift("Scheeßel", sx, ay, 22, true);
    taxi(t.e, t.winkel);
  }
  const weich = (t) => t < .5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2;
  function bild(jetzt) {
    const t = jetzt - start, f = weich(Math.min(1, Math.max(0, t / 900))), a = weich(Math.min(1, Math.max(0, (t - 600) / 2600)));
    const s = von.s * (nach.s / von.s) ** f, mx = (breite + textkante()) / 2, my = (hoehe - leiste()) / 2, mitte = (b) => [(mx - b.x) / b.s, (my - b.y) / b.s], A = mitte(von), B = mitte(nach);
    blick = { s, x: mx - s * (A[0] + (B[0] - A[0]) * f), y: my - s * (A[1] + (B[1] - A[1]) * f) };
    male(a); if (a < 1) lauf = requestAnimationFrame(bild);
  }
  function fahre(k) {
    ziel = k; cancelAnimationFrame(lauf); nach = ausschnitt(k); von = blick || nach;
    sichtbar(stufe(nach.s), nach).forEach(([z, x, y]) => kachel(z, x, y));
    if (ruhig.matches) { blick = nach; male(1); return; }
    start = performance.now(); lauf = requestAnimationFrame(bild);
  }
  function groesse() {
    const r = cv.getBoundingClientRect(), d = dpr();
    if (r.width === breite && r.height === hoehe) return;
    breite = r.width; hoehe = r.height; cv.width = breite * d; cv.height = hoehe * d;
    cancelAnimationFrame(lauf); blick = nach = von = ausschnitt(ziel); male(1);
  }

  /* ---------- Straße: Das Taxi fährt mit dem Scrollen ---------- */
  const band = $(".strasse"), gross = $("#wagen");
  gross.width = wagen.width; gross.height = wagen.height; gross.getContext("2d").drawImage(wagen, 0, 0);
  let wartet = false;
  function rolle() {
    wartet = false; const r = band.getBoundingClientRect(), h = innerHeight; if (r.bottom < -50 || r.top > h + 50) return;
    const p = ruhig.matches ? .55 : (h - r.top) / (h + r.height);
    gross.style.transform = `translateX(${(-gross.offsetWidth + p * (r.width + gross.offsetWidth)).toFixed(1)}px)`;
  }
  const bitteRollen = () => { if (!wartet) { wartet = true; requestAnimationFrame(rolle); } };
  addEventListener("scroll", bitteRollen, { passive: true }); addEventListener("resize", bitteRollen); rolle();

  /* ---------- Ziele und Schild ---------- */
  const tafel = $(".schild-oben");
  function klappe(name, km) {
    const setze = () => { $("#schild-ziel").textContent = name; $("#schild-km").textContent = km; };
    if (ruhig.matches || !tafel.animate) { setze(); return; }
    tafel.getAnimations().forEach((a) => a.cancel());
    tafel.animate([{ transform: "perspective(50rem) rotateX(0)" }, { transform: "perspective(50rem) rotateX(-90deg)" }], { duration: 190, easing: "ease-in" }).onfinish = () => {
      setze(); tafel.animate([{ transform: "perspective(50rem) rotateX(90deg)" }, { transform: "perspective(50rem) rotateX(0)" }], { duration: 260, easing: "cubic-bezier(.2,1.2,.4,1)" });
    };
  }
  const nachFeld = $("#nach"); let selbst = false;
  document.querySelectorAll("#ziele input").forEach((i) => {
    const z = K.ziele[i.value], km = Math.round(z.km), min = Math.round(z.min / 5) * 5;
    i.nextElementSibling.querySelector("small").textContent = `${km} km, etwa ${min} Min.`;
    i.addEventListener("change", () => {
      klappe(NAMEN[i.value], km); fahre(i.value);
      if (!selbst) { nachFeld.value = NAMEN[i.value]; vorschau(); }
    });
  });

  /* ---------- Anfrage ---------- */
  const f = $("#formular"), fehler = $("#fehler");
  const heute = new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
  f.tag.min = heute;
  function angaben() {
    const tag = f.tag.value ? new Date(f.tag.value + "T12:00").toLocaleDateString("de-DE", { weekday: "long", day: "numeric", month: "long", year: "numeric" }) : "";
    const extra = [f.rueck.checked && "auch zurück", f.rollstuhl.checked && "Rollstuhl kommt mit", f.kasse.checked && "Fahrt mit Verordnung"].filter(Boolean);
    const z = K.ziele[Object.keys(NAMEN).find((k) => NAMEN[k] === f.nach.value.trim())];
    return [["Von", f.von.value.trim()], ["Nach", f.nach.value.trim()], ...(z ? [["Strecke", `${Math.round(z.km)} km ab Scheeßel, etwa ${Math.round(z.min / 5) * 5} Min.`]] : []),
      ["Wann", [tag, f.zeit.value && `${f.zeit.value} Uhr`].filter(Boolean).join(", ")], ["Personen", f.personen.value], ...(extra.length ? [["Dazu", extra.join(", ")]] : []), ["Telefon", f.telefon.value.trim()]];
  }
  const text = () => angaben().map(([k, v]) => `${k}: ${v || "noch offen"}`).join("\n");
  function vorschau() {
    $("#vorschau").replaceChildren(...angaben().map(([k, v]) => {
      const s = document.createElement("span"), b = document.createElement("b"), i = document.createElement("i");
      b.textContent = k; i.textContent = v || "noch offen"; if (!v) s.className = "offen"; s.append(b, i); return s;
    }));
  }
  f.addEventListener("input", (e) => { if (e.target === nachFeld) selbst = nachFeld.value !== ""; fehler.textContent = ""; vorschau(); });
  f.addEventListener("submit", (e) => {
    e.preventDefault();
    const fehlt = [["von", "Abholung"], ["nach", "Ziel"], ["tag", "Tag"], ["zeit", "Abholzeit"], ["telefon", "Telefon"]].filter(([n]) => !f[n].value.trim());
    if (fehlt.length) { fehler.textContent = `Bitte noch ausfüllen: ${fehlt.map((x) => x[1]).join(", ")}.`; f[fehlt[0][0]].focus(); return; }
    if (f.tag.value < heute) { fehler.textContent = "Der Tag liegt in der Vergangenheit. Bitte wählen Sie einen neuen."; f.tag.focus(); return; }
    location.href = `mailto:info@beeke-taxi.de?subject=${encodeURIComponent("Fahrtanfrage nach " + f.nach.value.trim())}&body=${encodeURIComponent("Guten Tag,\n\nich möchte eine Fahrt anfragen.\n\n" + text() + "\n")}`;
  });
  vorschau();

  (document.fonts ? Promise.all([document.fonts.load('700 20px "D-DIN"'), document.fonts.load('400 20px "D-DIN"')]) : Promise.resolve()).finally(() => {
    groesse(); new ResizeObserver(groesse).observe(cv); if (!ruhig.matches) fahre("ham");
  });
})();
