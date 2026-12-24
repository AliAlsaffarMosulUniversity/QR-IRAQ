"use strict";
const $ = id => document.getElementById(id);
const store = {
  get(k, d){ try { const v = JSON.parse(localStorage.getItem(k)); return v ?? d; } catch { return d; } },
  set(k, v){ try { localStorage.setItem(k, JSON.stringify(v)); } catch {} }
};
const KEY = "qriraq-log", MAX = 500;
const DESK = /Electron/.test(navigator.userAgent), PHONE = /Android|iPhone|iPad/i.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
const APP = window.QRNative || null;               // موجود داخل تطبيق أندرويد فقط
let log = store.get(KEY, []); if (!Array.isArray(log)) log = [];
const save = () => store.set(KEY, log);

/* ========== فهم محتوى الرمز ========== */
const KIND = {url:["موقع إلكتروني","web"], wifi:["شبكة واي فاي","wifi"], tel:["رقم هاتف","tel"], mail:["بريد إلكتروني","mail"], sms:["رسالة نصية","sms"], geo:["موقع على الخريطة","geo"], card:["بطاقة اتصال","card"], text:["نص","text"]};
const SHORT = ["bit.ly","tinyurl.com","t.co","goo.gl","is.gd","cutt.ly","ow.ly","rb.gy","shorturl.at","s.id","t.ly","rebrand.ly","buff.ly","tiny.cc","v.gd","qrco.de","l.ead.me","linktr.ee"];

function fields(s){                              // ‎S:name;P:pass;;‎ مع مراعاة الرموز المهرّبة
  const o = {}, re = /([A-Z-]+):((?:\\.|[^;\\])*);?/gi; let m;
  while ((m = re.exec(s))) { const k = m[1].toUpperCase(); if (!(k in o)) o[k] = m[2].replace(/\\(.)/g, "$1"); }
  return o;
}
const safeDecode = s => { try { return decodeURIComponent(s.replace(/\+/g, " ")); } catch { return s; } };
const telOK = s => s.replace(/[^\d+*#,;]/g, "");

function parse(raw){
  const s = raw.trim(); let m;
  if (/^https?:\/\//i.test(s)) { const u = web(s); if (u) return u; }
  if (/^WIFI:/i.test(s)) {
    const f = fields(s.slice(5)), open = !f.T || /^nopass$/i.test(f.T);
    return {type:"wifi", title:f.S || "شبكة بلا اسم", rows:[["اسم الشبكة", f.S || "غير مذكور"], ["كلمة المرور", f.P || (open ? "الشبكة مفتوحة" : "غير مذكورة")], ["الحماية", open ? "بلا حماية" : f.T]], copy:f.P || f.S || s, copyL:f.P ? "نسخ كلمة المرور" : "نسخ الاسم"};
  }
  if ((m = s.match(/^tel:(.+)/i))) return tel(m[1]);
  if ((m = s.match(/^mailto:([^?]*)/i))) { const a = safeDecode(m[1]); return {type:"mail", title:a || "رسالة بريد", go:s, goL:"كتابة رسالة", copy:a}; }
  if (/^MATMSG:/i.test(s)) { const f = fields(s.slice(7)), a = f.TO || ""; return {type:"mail", title:a, go:"mailto:" + encodeURIComponent(a) + "?subject=" + encodeURIComponent(f.SUB || "") + "&body=" + encodeURIComponent(f.BODY || ""), goL:"كتابة رسالة", copy:a}; }
  if ((m = s.match(/^(?:smsto|sms):([^:?]*)(?::([\s\S]*)|\?(?:.*&)?body=([^&]*))?/i))) { const n = telOK(m[1]), b = m[2] || (m[3] ? safeDecode(m[3]) : ""); return {type:"sms", title:n, body:b, go:"sms:" + n + (b ? "?body=" + encodeURIComponent(b) : ""), goL:"كتابة الرسالة", copy:n}; }
  if ((m = s.match(/^geo:(-?[\d.]+),(-?[\d.]+)/i))) { const p = m[1] + "," + m[2]; return {type:"geo", title:p, go:"https://www.google.com/maps/search/?api=1&query=" + p, web:true, goL:"فتح الخريطة", copy:p}; }
  if (/^(BEGIN:VCARD|MECARD:)/i.test(s)) return card(s);
  if (/^[+]?[\d][\d\s()-]{7,17}$/.test(s) && /^(\+|0)/.test(s)) return tel(s);
  if (/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(s)) return {type:"mail", title:s, go:"mailto:" + s, goL:"كتابة رسالة", copy:s};
  if (/^(?:[\p{L}\d](?:[\p{L}\d-]*[\p{L}\d])?\.)+[\p{L}]{2,}(?:[/?#:]\S*)?$/u.test(s)) { const u = web("https://" + s, s); if (u) return u; }
  return {type:"text", title:s ? s.slice(0, 60) + (s.length > 60 ? "…" : "") : "رمز فارغ", body:s.length > 60 || /\n/.test(s) ? s : "", copy:raw, go:s ? "https://www.google.com/search?q=" + encodeURIComponent(s.slice(0, 300)) : "", web:true, goL:"بحث في الإنترنت"};
}
const tel = n => { n = safeDecode(n.replace(/\+/g, "%2B")); return {type:"tel", title:n.trim(), go:"tel:" + telOK(n), goL:"اتصال", copy:n.trim()}; };
function card(s){
  const o = {}, un = v => v.replace(/\\n/gi, " ").replace(/\\(.)/g, "$1").trim();
  if (/^MECARD/i.test(s)) { const f = fields(s.slice(7)); Object.assign(o, {n:f.N, tel:f.TEL, mail:f.EMAIL, org:f.ORG, url:f.URL}); }
  else s.replace(/\r?\n[ \t]/g, "").split(/\r?\n/).forEach(l => { const m = l.match(/^(?:item\d+\.)?([A-Z]+)[^:]*:(.*)$/i); if (!m) return; const k = {FN:"n", N:"n2", TEL:"tel", EMAIL:"mail", ORG:"org", TITLE:"job", URL:"url"}[m[1].toUpperCase()]; if (k && !o[k]) o[k] = un(k === "n2" ? m[2].split(";").slice(0, 2).reverse().join(" ") : k === "org" ? m[2].replace(/;/g, " ") : m[2]); });
  const rows = [["الهاتف", o.tel], ["البريد", o.mail], ["جهة العمل", o.org], ["الوظيفة", o.job], ["الموقع", o.url]].filter(r => r[1]);
  const p = o.tel && telOK(o.tel.replace(/^tel:/i, ""));
  return {type:"card", title:o.n || o.n2 || "بطاقة اتصال", rows, copy:rows.map(r => r[1]).join("\n") || s, go:p ? "tel:" + p : o.mail ? "mailto:" + o.mail : "", goL:p ? "اتصال" : "كتابة رسالة"};
}
function web(s, shown){
  let u; try { u = new URL(s); } catch { return null; }
  if (!/^https?:$/.test(u.protocol) || !u.hostname) return null;
  const h = u.hostname.replace(/^www\./, ""), notes = [];
  const typed = (s.match(/^https?:\/\/([^/?#]*)/i) || [])[1] || "";
  if (u.protocol === "http:") notes.push("الاتصال غير مشفّر، فلا تكتب فيه كلمة مرور أو بيانات بطاقة.");
  if (u.username || u.password) notes.push("الرابط يخفي العنوان الحقيقي خلف اسم آخر. العنوان الحقيقي هو المكتوب أعلاه.");
  if (/^[\d.]+$/.test(h) || h.startsWith("[")) notes.push("العنوان أرقام بدل اسم موقع معروف.");
  if (/(^|\.)xn--/.test(h)) notes.push(/[\u0600-\u06ff]/.test(typed) ? "اسم الموقع مكتوب بحروف عربية. تأكد من كتابته." : "اسم الموقع فيه حروف غير لاتينية قد تشبه اسماً معروفاً.");
  if (SHORT.some(d => h === d || h.endsWith("." + d))) notes.push("رابط مختصر، ولا يظهر الموقع النهائي إلا بعد فتحه.");
  if (/\.(apk|exe|msi|bat|scr|dmg|jar)$/i.test(u.pathname)) notes.push("الرابط ينزّل برنامجاً. لا تثبّته إلا إذا كنت تثق بمصدره.");
  if (h.split(".").length > 4) notes.push("اسم الموقع طويل ومتفرع. انتبه إلى آخر جزء منه.");
  return {type:"url", title:h, body:shown || s, ltr:true, go:u.href, web:true, goL:"زيارة الموقع", copy:u.href, notes};
}

/* ========== الكاميرا ========== */
const cam = $("cam"), scan = $("scan"), frame = $("frame");
let stream = null, track = null, facing = "environment", camId = store.get("qriraq-dev", ""), running = false, paused = false, busy = false, want = false, seq = 0, native = null;
const cv = document.createElement("canvas"), cx = cv.getContext("2d", {willReadFrequently:true});

(async () => { try { if ("BarcodeDetector" in window && (await BarcodeDetector.getSupportedFormats()).includes("qr_code")) native = new BarcodeDetector({formats:["qr_code"]}); } catch {} })();

const HINT = PHONE ? "ضع الرمز داخل الإطار" : "قرّب الرمز من كاميرا الحاسوب حتى يملأ الإطار";
const FAIL = {
  NotAllowedError:"الكاميرا غير مسموح بها. اسمح بها من " + (APP ? "إعدادات التطبيق في هاتفك" : DESK ? "إعدادات الخصوصية في ويندوز" : "إعدادات المتصفح لهذا الموقع") + "، ثم اضغط الزر.",
  NotFoundError:"لا توجد كاميرا في هذا الجهاز. يمكنك المسح من صورة.",
  NotReadableError:"الكاميرا مشغولة في تطبيق آخر. أغلقه ثم حاول مرة أخرى."
};
async function start(){
  want = true; const my = ++seq; $("start").disabled = true; say("اسمح باستخدام الكاميرا إذا سألك المتصفح");
  try {
    if (!navigator.mediaDevices?.getUserMedia) throw {name:"NoApi"};
    release();
    const s = await navigator.mediaDevices.getUserMedia({audio:false, video:{...(PHONE ? {facingMode:{ideal:facing}} : camId ? {deviceId:{ideal:camId}} : {}), width:{ideal:1920}, height:{ideal:1080}}});
    if (my !== seq || !want) { s.getTracks().forEach(t => t.stop()); return; }
    stream = s; track = s.getVideoTracks()[0]; cam.srcObject = s;
    track.onended = () => { if (track && track.readyState === "ended" && running) { stop(); idle("توقفت الكاميرا. اضغط الزر لتشغيلها من جديد."); } };
    cam.hidden = false; await cam.play();
    if (my !== seq) return;
    const set = track.getSettings?.() || {}, cap = track.getCapabilities?.() || {};
    cam.classList.toggle("me", set.facingMode ? set.facingMode === "user" : !PHONE);
    $("torch").hidden = !cap.torch; $("zoom").hidden = !(cap.zoom && cap.zoom.max >= 2);
    press("torch", false); press("zoom", false);
    track.applyConstraints?.({advanced:[{focusMode:"continuous"}]}).catch(() => {});
    navigator.mediaDevices.enumerateDevices().then(d => { $("flip").hidden = d.filter(x => x.kind === "videoinput").length < 2; }).catch(() => {});
    $("stop").hidden = false; $("idle").hidden = true; scan.classList.add("live");
    camId = set.deviceId || camId; say(HINT); store.set("qriraq-cam", true);
    running = true; paused = $("res").open; loop(my);
  } catch (e) {
    if (my !== seq) return;
    stop(); idle(FAIL[e.name] || (window.isSecureContext ? "تعذّر تشغيل الكاميرا. حاول مرة أخرى، أو امسح من صورة." : "الكاميرا تعمل فقط عبر رابط آمن يبدأ بـ https."));
  } finally { if (my === seq) $("start").disabled = false; }
}
function release(){ running = false; if (track) track.onended = null; stream?.getTracks().forEach(t => t.stop()); stream = track = null; }
function stop(){ want = false; seq++; release(); cam.hidden = true; cam.srcObject = null; scan.classList.remove("live"); $("idle").hidden = false; $("start").disabled = false; ["torch", "zoom", "flip", "stop"].forEach(i => $(i).hidden = true); say(""); }
const idle = t => { $("msg").textContent = t; };
const say = t => { $("hint").textContent = t; };
const press = (id, on) => $(id).setAttribute("aria-pressed", on);

let turn = 0;
async function loop(my){
  while (running && my === seq) {
    if (!paused && !busy && cam.readyState >= 2 && !document.hidden) {
      const t = await readVideo().catch(() => null);
      if (t != null && running && !paused && my === seq) found(t, true);
    }
    await new Promise(r => setTimeout(r, native ? 90 : 60));
  }
}
async function readVideo(){
  if (native) { try { const r = await native.detect(cam); if (r.length) return r[0].rawValue; if (turn++ % 6) return null; } catch { native = null; } }
  const w = cam.videoWidth, h = cam.videoHeight; if (!w) return null;
  // مرة حول الإطار بدقة أعلى، ومرة للصورة كاملة
  const full = turn++ % 3 === 2, side = full ? Math.max(w, h) : Math.min(w, h) * .8, k = Math.min(1, (full ? 900 : 640) / side);
  const sw = full ? w : side, sh = full ? h : side;
  cv.width = sw * k | 0; cv.height = sh * k | 0;
  cx.drawImage(cam, (w - sw) / 2, (h - sh) / 2, sw, sh, 0, 0, cv.width, cv.height);
  return decode(cx.getImageData(0, 0, cv.width, cv.height));
}
function decode(im){ const r = jsQR(im.data, im.width, im.height, {inversionAttempts:"attemptBoth"}); return r ? r.data || null : null; }

/* ========== المسح من صورة ========== */
async function fromImage(file){
  if (!file || !/^image\//.test(file.type)) { toast("هذا الملف ليس صورة."); return; }
  if (busy) return; busy = true; say("جارٍ قراءة الصورة…");
  let hit = null, bad = false;
  const url = URL.createObjectURL(file), img = new Image();
  try {
    img.src = url; await img.decode();
    if (native) { try { const r = await native.detect(img); if (r.length) hit = r[0].rawValue; } catch {} }
    const W = img.naturalWidth || 1000, H = img.naturalHeight || 1000;
    for (const max of [1000, 1800, 600, 400]) {
      if (hit) break; const k = Math.min(1, max / Math.max(W, H)), pad = 24;
      cv.width = (W * k | 0) + pad * 2; cv.height = (H * k | 0) + pad * 2;
      cx.fillStyle = "#fff"; cx.fillRect(0, 0, cv.width, cv.height); cx.drawImage(img, pad, pad, W * k | 0, H * k | 0);
      hit = decode(cx.getImageData(0, 0, cv.width, cv.height));
      await new Promise(r => setTimeout(r));
    }
  } catch { bad = true; }
  URL.revokeObjectURL(url); busy = false; say(running ? HINT : "");
  if (hit) found(hit, false); else toast(bad ? "تعذّر فتح الصورة. جرّب صورة أخرى." : "لم نجد رمز QR في الصورة. جرّب صورة أوضح.");
}

/* ========== النتيجة ========== */
let cur = null;
function found(raw, live){
  paused = true; frame.classList.add("hit");
  try { navigator.vibrate?.(60); } catch {}
  const old = log.findIndex(i => i.r === raw), it = old >= 0 ? log.splice(old, 1)[0] : {r:raw, f:false};
  it.t = Date.now(); log.unshift(it);
  if (log.length > MAX) { for (let i = log.length - 1; i > 0 && log.length > MAX; i--) if (!log[i].f) log.splice(i, 1); }
  save(); draw(); setTimeout(() => show(it), live ? 260 : 0);
}
function el(tag, cls, text){ const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
function show(it){
  cur = it; paused = true; const p = parse(it.r), k = KIND[p.type];
  $("rI").setAttribute("href", "#i-" + k[1]); $("rK").textContent = k[0]; $("rT").textContent = p.title;
  const b = $("rB"), n = $("rN"); b.replaceChildren(); n.replaceChildren();
  if (p.body) b.append(el("p", "raw" + (p.ltr ? " l" : ""), p.body));
  if (p.rows?.length) { const d = el("dl"); p.rows.forEach(r => { const x = el("div"); x.append(el("dt", "", r[0]), el("dd", "", r[1])); d.append(x); }); b.append(d); }
  if (p.type === "url") {
    const x = el("div", "note" + (p.notes.length ? " w" : ""));
    if (p.notes.length) { x.append(el("b", "", "انتبه قبل الزيارة")); const u = el("ul"); p.notes.forEach(t => u.append(el("li", "", t))); x.append(u); }
    else x.textContent = "اقرأ اسم الموقع أعلاه، وتأكد أنه الموقع الذي تقصده.";
    n.append(x);
  }
  const g = $("rGo"); g.hidden = !p.go; if (p.go) { g.href = p.go; g.textContent = p.goL; if (p.web) g.target = "_blank"; else g.removeAttribute("target"); } else g.removeAttribute("href");
  $("rCopy").textContent = p.copyL || "نسخ"; $("rCopy").onclick = () => copy(p.copy || it.r);
  $("rShare").hidden = !APP && (DESK || !navigator.share); $("rShare").onclick = () => APP ? APP.share(p.type === "url" ? p.go : it.r) : navigator.share(p.type === "url" ? {url:p.go} : {text:it.r}).catch(() => {});
  favBtn(); if (!$("res").open) $("res").showModal(); $("rT").tabIndex = -1; $("rT").focus();
}
function favBtn(){ press("rFav", cur.f); $("rFav").textContent = cur.f ? "في المفضلة" : "إضافة إلى المفضلة"; }
$("rFav").onclick = () => { cur.f = !cur.f; save(); favBtn(); draw(); };
$("rX").onclick = () => $("res").close();
$("rAgain").onclick = () => { $("res").close(); go("scan"); if (!running) start(); };
$("res").addEventListener("click", e => { if (e.target === $("res")) $("res").close(); });
$("res").addEventListener("close", () => { frame.classList.remove("hit"); setTimeout(() => { if (!$("res").open) paused = false; }, 700); });
async function copy(t){
  let ok = false; const b = $("rCopy"), was = b.textContent;
  try { await navigator.clipboard.writeText(t); ok = true; }
  catch { const x = el("textarea"); x.value = t; $("res").append(x); x.select(); try { ok = document.execCommand("copy"); } catch {} x.remove(); }
  b.textContent = ok ? "تم النسخ" : "تعذّر النسخ"; setTimeout(() => { if (b.textContent !== was) b.textContent = was; }, 1600);
}

/* ========== السجل ========== */
let filter = "all";
const dayName = t => { const d = new Date(t), n = new Date(), z = x => new Date(x.getFullYear(), x.getMonth(), x.getDate()), k = Math.round((z(n) - z(d)) / 864e5); return k === 0 ? "اليوم" : k === 1 ? "أمس" : d.toLocaleDateString("ar-IQ-u-nu-latn", {weekday:"long", day:"numeric", month:"long", year:"numeric"}); };
function draw(){
  const q = $("find").value.trim().toLowerCase(), box = $("list"); box.replaceChildren(); let day = "", n = 0;
  log.forEach((it, i) => {
    const p = parse(it.r);
    if (filter === "url" && p.type !== "url" || filter === "fav" && !it.f || q && !(it.r + " " + p.title + " " + KIND[p.type][0]).toLowerCase().includes(q)) return;
    const d = dayName(it.t); if (d !== day) { box.append(el("h3", "", d)); day = d; } n++;
    const row = el("div", "it"), o = el("button", "open"), ic = el("span", "ic"), tx = el("span"); o.type = "button";
    ic.innerHTML = `<svg aria-hidden="true"><use href="#i-${KIND[p.type][1]}"/></svg>`;
    tx.append(el("b", "", p.title), el("small", "", new Date(it.t).toLocaleTimeString("ar-IQ-u-nu-latn", {hour:"numeric", minute:"2-digit"}) + " · " + KIND[p.type][0]));
    o.append(ic, tx); o.onclick = () => show(it);
    const s = el("button", "ib"), x = el("button", "ib"); s.type = x.type = "button";
    s.innerHTML = '<svg aria-hidden="true"><use href="#i-star"/></svg>'; x.innerHTML = '<svg aria-hidden="true"><use href="#i-bin"/></svg>';
    s.setAttribute("aria-label", "المفضلة: " + p.title); s.setAttribute("aria-pressed", !!it.f); x.setAttribute("aria-label", "حذف: " + p.title);
    s.onclick = () => { it.f = !it.f; save(); draw(); };
    x.onclick = () => { const was = log.slice(); log = log.filter(y => y !== it); save(); draw(); toast("حُذف من السجل", was); };
    row.append(o, s, x); box.append(row);
  });
  if (!n) box.append(el("p", "none", log.length ? "لا توجد نتائج مطابقة." : "لم تمسح أي رمز بعد. كل رمز تمسحه يظهر هنا لتعود إليه."));
  $("clear").hidden = !log.length;
}
$("find").oninput = draw;
$("chips").onclick = e => { const b = e.target.closest("[data-f]"); if (!b) return; filter = b.dataset.f; document.querySelectorAll("[data-f]").forEach(x => x.setAttribute("aria-pressed", x === b)); draw(); };
$("clear").onclick = () => { const was = log.slice(), f = log.filter(i => i.f); log = f.length && f.length < was.length ? f : []; save(); draw(); toast(log.length ? "مُسح السجل وبقيت المفضلة" : "مُسح السجل", was); };
let tt; function toast(t, undo){
  const b = $("toast").lastElementChild; $("toast").firstElementChild.textContent = t; b.hidden = !undo;
  b.onclick = () => { log = undo; save(); draw(); $("toast").classList.remove("on"); };
  $("toast").classList.add("on"); clearTimeout(tt); tt = setTimeout(() => $("toast").classList.remove("on"), undo ? 6000 : 3500);
}

/* ========== الأزرار والتنقل ========== */
const wide = matchMedia("(min-width:900px)");
function go(tab){ document.querySelector("main").dataset.tab = tab; document.querySelectorAll("[data-go]").forEach(b => b.dataset.go === tab ? b.setAttribute("aria-current", "page") : b.removeAttribute("aria-current")); if (!$("res").open) paused = tab !== "scan" && !wide.matches; }
document.querySelectorAll("[data-go]").forEach(b => b.onclick = () => go(b.dataset.go));
frame.onclick = () => { if (!running && !$("start").disabled) start(); };   // الضغط على المربع كله يشغّل الكاميرا
$("stop").onclick = () => { stop(); idle("الكاميرا متوقفة."); store.set("qriraq-cam", false); };
$("flip").onclick = async () => {
  if (PHONE) facing = facing === "user" ? "environment" : "user";
  else {                                          // الحاسوب: الانتقال إلى الكاميرا التالية
    const d = (await navigator.mediaDevices.enumerateDevices()).filter(x => x.kind === "videoinput");
    camId = d[(d.findIndex(x => x.deviceId === camId) + 1) % d.length]?.deviceId || ""; store.set("qriraq-dev", camId);
  }
  start();
};
const adv = (id, on, off) => async () => { const v = $(id).getAttribute("aria-pressed") !== "true"; try { await track.applyConstraints({advanced:[v ? on : off]}); press(id, v); } catch { toast("هذه الميزة غير متاحة في كاميرتك."); } };
$("torch").onclick = adv("torch", {torch:true}, {torch:false});
$("zoom").onclick = adv("zoom", {zoom:2}, {zoom:1});
$("pick").onclick = () => $("file").click();
$("file").onchange = e => { const f = e.target.files[0]; e.target.value = ""; if (f) fromImage(f); };
addEventListener("paste", e => { const f = [...(e.clipboardData?.files || [])].find(x => /^image\//.test(x.type)); if (f) { e.preventDefault(); fromImage(f); } });
addEventListener("dragover", e => { e.preventDefault(); scan.classList.add("drop"); });
addEventListener("dragleave", e => { if (!e.relatedTarget) scan.classList.remove("drop"); });
addEventListener("drop", e => { e.preventDefault(); scan.classList.remove("drop"); const f = e.dataTransfer.files[0]; if (f) fromImage(f); });
document.addEventListener("visibilitychange", () => { if (document.hidden) { if (running) { release(); seq++; } } else if (want && !running) start(); });

/* ========== التثبيت على الحاسوب والهاتف ========== */
const installed = matchMedia("(display-mode: standalone), (display-mode: window-controls-overlay)");
const showInstall = () => { $("install").hidden = !!APP || DESK || installed.matches || navigator.standalone === true; };
showInstall(); installed.addEventListener?.("change", showInstall);
addEventListener("appinstalled", () => { window.askInstall = null; $("install").hidden = true; toast(PHONE ? "ثُبّت التطبيق. تجده في شاشة هاتفك." : "ثُبّت التطبيق. تجده بين برامج حاسوبك."); });
$("install").onclick = async () => {
  const ask = window.askInstall;
  if (ask) { window.askInstall = null; try { ask.prompt(); await ask.userChoice; } catch {} return; }
  // المتصفح لم يعرض نافذة التثبيت: نشرح الخطوات المناسبة له
  const u = navigator.userAgent, ios = /iPhone|iPad/.test(u) || (PHONE && /Macintosh/.test(u)), menu = ["افتح قائمة المتصفح من أعلى الصفحة.", "اختر «تثبيت التطبيق» أو «إضافة إلى الشاشة الرئيسية».", "اضغط «تثبيت»."];
  const [t, l] = ios ? ["التثبيت على آيفون وآيباد", ["اضغط زر المشاركة في المتصفح.", "اختر «إضافة إلى الشاشة الرئيسية».", "اضغط «إضافة»."]]
    : PHONE ? ["التثبيت على الهاتف", menu]
    : /Firefox/.test(u) ? ["متصفحك لا يدعم التثبيت", ["افتح هذا الموقع في متصفح كروم أو إيدج.", "اضغط زر «تثبيت التطبيق» مرة أخرى.", "يمكنك المسح من هنا أيضاً دون تثبيت."]]
    : /Edg\//.test(u) ? ["التثبيت من متصفح إيدج", ["إذا كان التطبيق مثبتاً، فافتحه من قائمة ابدأ.", "وإلا فافتح قائمة المتصفح (النقاط الثلاث) واختر «التطبيقات».", "اختر «تثبيت هذا الموقع كتطبيق»."]]
    : /Chrome\//.test(u) ? ["التثبيت من متصفح كروم", ["إذا كان التطبيق مثبتاً، فافتحه من قائمة ابدأ.", "وإلا فاضغط أيقونة التثبيت في آخر شريط العنوان.", "اضغط «تثبيت»."]]
    : ["التثبيت على ماك", ["افتح قائمة «ملف» في سفاري.", "اختر «إضافة إلى Dock».", "اضغط «إضافة»."]];
  $("hT").textContent = t; $("hL").replaceChildren(...l.map(x => el("li", "", x))); $("how").showModal(); $("hT").focus();
};
$("hX").onclick = $("hOk").onclick = () => $("how").close();
$("how").addEventListener("click", e => { if (e.target === $("how")) $("how").close(); });

draw();
// من سمح بالكاميرا سابقاً تفتح له مباشرة
if (APP) { if (store.get("qriraq-cam", false)) start(); }
else if (store.get("qriraq-cam", false)) navigator.permissions?.query({name:"camera"}).then(p => { if (p.state === "granted") start(); }).catch(() => {});
window.appBack = () => { if ($("how").open) { $("how").close(); return true; } if ($("res").open) { $("res").close(); return true; } if (!wide.matches && document.querySelector("main").dataset.tab !== "scan") { go("scan"); return true; } return false; };
if (!APP && !DESK && "serviceWorker" in navigator) addEventListener("load", () => navigator.serviceWorker.register("sw.js").catch(() => {}));
