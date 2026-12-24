// «Кебабця WORK» Mini App. Screens: День, задача, ＋, Структура (відділи, люди, потоки), Правила (документи),
// Я (тиждень, місяць, звіт тижня), Анкета посади, Кабінет СЕО, Люди (адмін). Data comes from the work-bot function.
"use strict";
const API = "https://obpmsgxanigythxkvrmh.supabase.co/functions/v1/work-bot";
const tg = window.Telegram && Telegram.WebApp;
const initData = tg && tg.initData || "";
const DEMO = !initData;
const DAYS = ["Неділя", "Понеділок", "Вівторок", "Середа", "Четвер", "Пʼятниця", "Субота"];
const DSHORT = ["нд", "пн", "вт", "ср", "чт", "пт", "сб"];
const MONTHS = ["січня", "лютого", "березня", "квітня", "травня", "червня", "липня", "серпня", "вересня", "жовтня", "листопада", "грудня"];
const svg = (d, size = 22, w = 2) => `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const ICON = {
  den: svg('<rect x="3" y="4" width="18" height="17" rx="3"/><path d="M8 2v4M16 2v4M3 10h18"/>'),
  team: svg('<rect x="9" y="2" width="6" height="5" rx="1.5"/><rect x="2" y="17" width="6" height="5" rx="1.5"/><rect x="16" y="17" width="6" height="5" rx="1.5"/><path d="M12 7v5M5 17v-2.5a2.5 2.5 0 0 1 2.5-2.5h9a2.5 2.5 0 0 1 2.5 2.5V17"/>'),
  rules: svg('<path d="M4 19.5V5a2 2 0 0 1 2-2h14v16H6.5A2.5 2.5 0 0 0 4 21.5"/><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/>'),
  me: svg('<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>'),
  ceo: svg('<path d="M3 3v18h18"/><path d="M7 15l4-4 3 3 5-6"/>'),
  people: svg('<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><path d="M16 4.5a3.5 3.5 0 0 1 0 7M18 14a6 6 0 0 1 3.5 6"/>'),
  plus: svg('<path d="M12 5v14M5 12h14"/>', 26, 2.6),
  plusS: svg('<path d="M12 5v14M5 12h14"/>', 14, 3),
  check: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg>',
  open: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
  back: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/></svg>',
  alert: svg('<circle cx="12" cy="12" r="9"/><path d="M12 7v5M12 16h.01"/>', 20),
  inbox: svg('<path d="M22 12h-6l-2 3h-4l-2-3H2"/><path d="M5.5 5h13L22 12v6a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2v-6Z"/>', 20),
  eye: svg('<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>', 20),
  ok: svg('<path d="M20 6 9 17l-5-5"/>', 20, 2.4),
  chev: svg('<path d="m9 6 6 6-6 6"/>', 18, 2.4),
  tick: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg>',
  clock: svg('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>', 18),
  done: svg('<path d="M20 6 9 17l-5-5"/>', 18, 2.4),
  moved: svg('<path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>', 18),
  plan: svg('<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/>', 18),
  late: svg('<circle cx="12" cy="12" r="9"/><path d="M12 7v5M12 16h.01"/>', 18),
  give: svg('<path d="M5 12h14M13 6l6 6-6 6"/>', 18),
  target: svg('<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>', 20),
  flag: svg('<path d="M4 22V4M4 4h12l-2 4 2 4H4"/>', 20),
  heart: svg('<path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8l1 1.1L12 21l7.8-7.5 1-1.1a5.5 5.5 0 0 0 0-7.8Z"/>', 20),
  doc: svg('<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z"/><path d="M14 2v6h6M8 13h8M8 17h5"/>', 20),
  form: svg('<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 8h8M8 12h8M8 16h5"/>', 20),
  send: svg('<path d="M22 2 11 13M22 2l-7 20-4-9-9-4Z"/>', 18),
  tgm: svg('<path d="M21.5 4.5 2.5 11.5l6 2 2 6 3-4 5 4Z"/>', 18),
};
const TABS = [["den", "День", ICON.den], ["team", "Структура", ICON.team], ["rules", "Правила", ICON.rules], ["me", "Я", ICON.me]];
const STATUS = { new: "Нове", open: "В роботі", waiting: "Чекаю іншого", review: "На перевірці", done: "Готово", dropped: "Прибрано" };
const COLORS = ["t", "p", "v", "o", "b", "g"];
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const initial = (s) => (s || "К").trim().charAt(0).toUpperCase();
const plural = (n, one, few, many) => { const a = n % 10, b = n % 100; return a === 1 && b !== 11 ? one : a >= 2 && a <= 4 && (b < 10 || b >= 20) ? few : many; };
const pct = (v) => (v === null || v === undefined ? "—" : `${v}%`);
const AV = ["v", "t", "p", "o", "b", "g"];
const avatar = (name, id, cls = "av") => `<span class="${cls} c-${AV[Math.abs(Number(id) || 0) % AV.length]}" aria-hidden="true">${esc(initial(name))}</span>`;

let boot = null;          // me, people, departments, badges
let route = { name: "den", arg: "" };
let state = null;         // the «День» data
let filter = "all";
let period = "week";
let ceoPeriod = "week";
let teamTab = "depts";

function theme() {
  const dark = tg && tg.colorScheme ? tg.colorScheme === "dark" : matchMedia("(prefers-color-scheme: dark)").matches;
  document.documentElement.dataset.theme = dark ? "dark" : "light";
  if (tg && tg.setHeaderColor) { try { tg.setHeaderColor(dark ? "#0F1A19" : "#F3F7F6"); tg.setBackgroundColor(dark ? "#0F1A19" : "#F3F7F6"); } catch (_) {} }
}

// ---------- dates ----------
const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const plusDays = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return iso(d); };
const nextFri = () => { const d = new Date(); d.setDate(d.getDate() + (((5 - d.getDay() + 7) % 7) || 7)); return iso(d); };
const dmy = (s) => { const d = new Date(s.length === 10 ? s + "T12:00:00" : s); return `${d.getDate()} ${MONTHS[d.getMonth()]}`; };
const hhmm = (v) => { const d = new Date(v); return `${d.getHours()}:${String(d.getMinutes()).padStart(2, "0")}`; };
function deadline(v) {
  if (!v) return "";
  const d = new Date(v);
  const endOfDay = d.getHours() === 23 && d.getMinutes() === 59;
  const day = iso(d) === plusDays(0) ? "сьогодні" : iso(d) === plusDays(1) ? "завтра" : `${DSHORT[d.getDay()]}, ${d.getDate()}.${String(d.getMonth() + 1).padStart(2, "0")}`;
  return endOfDay ? day : `${day}, ${hhmm(v)}`;
}
function ago(v) {
  const m = Math.round((Date.now() - new Date(v)) / 6e4);
  if (m < 60) return m < 2 ? "щойно" : `${m} хв тому`;
  if (m < 60 * 24) return `${Math.round(m / 60)} год тому`;
  return dmy(v) + ", " + hhmm(v);
}

// ---------- server ----------
async function call(action, extra = {}) {
  if (DEMO) return demoCall(action, extra);
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), 20000);
  try {
    const res = await fetch(`${API}?api=${action}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ initData, ...extra }), signal: ctl.signal });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(body.error || "server");
    return body;
  } catch (e) {
    if (e.name === "AbortError") throw new Error("timeout");
    if (!navigator.onLine) throw new Error("offline");
    throw e;
  } finally { clearTimeout(timer); }
}
const why = (e) => ({
  timeout: "Сервер не відповів за 20 секунд.",
  offline: "Немає інтернету.",
  access: "Сюди немає доступу. Якщо це помилка, напиши адміну.",
  auth: "Не вдалося перевірити, що це ти. Закрий апку і відкрий її знову з бота.",
  task: "Цю задачу не знайдено або вона не твоя.",
  title: "Напиши, що треба зробити (до 300 знаків).",
  date: "Дата має бути від сьогодні до 4 місяців уперед.",
  time: "Час у форматі 15:00.",
  doer: "Цієї людини немає в WORK.",
  state: "Задача вже змінилась. Онови екран.",
  comment: "Напиши коментар: так людина знатиме, що виправити.",
  survey_left: "Ще є питання без відповіді.",
  name_taken: "Відділ з такою назвою вже є.",
  name: "Напиши назву.",
  demo: "У прикладі зміни не зберігаються. Справжня апка відкривається з бота.",
}[e.message] || "Щось пішло не так на сервері.");

// ---------- shell ----------
function tabs() {
  const t = TABS.slice();
  return t;
}
function navHtml(kind) {
  const cur = { task: "den", add: "add", dept: "team", person: "team", doc: "rules", docedit: "rules", survey: "survey", week: "me" }[route.name] || route.name;
  const btn = ([key, label, icon], badge) => `<button type="button" data-go="${key}" ${cur === key ? 'aria-current="page"' : ""}>${kind === "dock" ? `<span class="pi">${icon}${badge ? `<i class="dot" aria-label="${badge}"></i>` : ""}</span>` : icon}${label}${kind !== "dock" && badge ? `<em class="badge">${badge}</em>` : ""}</button>`;
  const badges = { rules: boot && boot.unread_docs ? boot.unread_docs : 0, me: boot && boot.survey && !boot.survey.done_at ? "!" : 0 };
  const items = tabs().map((t) => btn(t, kind !== "dock" && t[0] === "me" ? 0 : badges[t[0]]));
  if (kind === "dock") { items.splice(2, 0, `<button type="button" class="plus" data-go="add" aria-label="Нова задача">${ICON.plus}</button>`); return items.join(""); }
  if (boot) items.splice(4, 0, btn(["survey", "Анкета посади", ICON.form], boot.survey && !boot.survey.done_at ? "!" : 0));
  if (boot && boot.cabinet) items.push(btn(["ceo", boot.me.role === "ceo" || boot.me.admin ? "Кабінет СЕО" : "Мій відділ", ICON.ceo]));
  if (boot && boot.me.admin) items.push(btn(["admin", "Люди і доступ", ICON.people], boot.pending || 0));
  return items.join("");
}
function shell() {
  $("dock").innerHTML = navHtml("dock");
  $("sidenav").innerHTML = navHtml("side");
  const me = boot ? boot.me : { name: "", position: "" };
  $("me").textContent = me.name ? initial(me.name) : "";
  $("sideAv").textContent = initial(me.name);
  $("sideName").textContent = me.name || "Кебабця WORK";
  $("sidePos").textContent = me.position || "";
  $("demo").innerHTML = DEMO ? '<div class="demo">Це приклад з вигаданими даними. Справжня апка відкривається з бота кнопкою «WORK».</div>' : "";
  const sub = !["den", "team", "rules", "me", "ceo", "admin"].includes(route.name);
  if (tg && tg.BackButton) { sub ? tg.BackButton.show() : tg.BackButton.hide(); }
}
const SCREENS = {};
function go(to, push = true) {
  const [name, arg = ""] = String(to || "den").split("/");
  route = { name: SCREENS[name] ? name : "den", arg };
  const hash = "#" + route.name + (route.arg ? "/" + route.arg : "");
  if (push && location.hash !== hash) history.pushState(null, "", hash);
  $("toast").hidden = true;
  shell();
  scrollTo(0, 0);
  SCREENS[route.name](route.arg);
}
function loading(h = 220) {
  $("app").setAttribute("aria-busy", "true");
  $("content").innerHTML = `<span class="sr">Завантажую…</span><div class="sk" style="height:40px;width:50%;margin-bottom:18px"></div><div class="sk" style="height:${h}px;border-radius:24px"></div>`;
}
function done() { $("app").setAttribute("aria-busy", "false"); }
function render(html) { $("content").innerHTML = html; done(); }
function showError(e, title, retry) {
  render(`<div class="err" role="alert"><h2>${esc(title)}</h2><p>${esc(why(e))}</p><button type="button" class="btn" id="retry">Спробувати ще раз</button></div>`);
  $("retry").onclick = retry;
}
let toastTimer;
function toast(text, undo) {
  const el = $("toast");
  el.innerHTML = `<span>${esc(text)}</span>${undo ? '<button type="button" id="undo">Скасувати</button>' : ""}`;
  el.hidden = false;
  clearTimeout(toastTimer);
  if (undo) $("undo").onclick = () => { el.hidden = true; undo(); };
  toastTimer = setTimeout(() => { el.hidden = true; }, 6000);
}
const haptic = () => { if (tg && tg.HapticFeedback) tg.HapticFeedback.notificationOccurred("success"); };
const here = (name, arg) => route.name === name && (arg === undefined || String(route.arg) === String(arg));
async function refreshBoot() { try { boot = await call("boot"); shell(); } catch (_) {} }
const personName = (id) => (boot && boot.people.find((p) => p.id === id) || {}).name || "";
const deptOf = (id) => (boot && boot.depts.find((d) => d.id === id)) || null;
const pill = (cls, text) => `<span class="pill ${cls}">${esc(text)}</span>`;
function statusPill(t) {
  if (t.late) return pill("late", "Прострочено");
  return pill("st-" + t.status, STATUS[t.status] + (t.status === "waiting" && t.waiting_for ? `: ${t.waiting_for}` : ""));
}

// ---------- День ----------
function taskRow(t, opts = {}) {
  const isDone = t.status === "done" || t.status === "review";
  const meta = [];
  if (t.from_other && t.mine) meta.push(`від ${esc(t.creator_name)}`);
  if (!t.mine) meta.push(`робить ${esc(t.doer_name)}`);
  if (t.deadline && t.status !== "done") meta.push(`${t.late ? '<span class="late">' : ""}до ${deadline(t.deadline)}${t.late ? "</span>" : ""}`);
  if (t.status === "done" && t.done_at) meta.push(`готово ${hhmm(t.done_at)}`);
  if (!meta.length) meta.push(t.source === "plan" ? "Ранковий план" : t.source === "evening" ? "Поза планом" : "Моя");
  const showPill = t.late || ["new", "waiting", "review"].includes(t.status) || (t.carried && t.status === "open");
  const box = opts.check === false || !t.mine
    ? `<span class="cbx ghost">${avatar(t.doer_name, t.doer, "av sm")}</span>`
    : `<button type="button" class="cbx" role="checkbox" aria-checked="${isDone}" data-toggle="${t.id}" data-done="${isDone ? 0 : 1}" aria-label="${esc(t.title)}"><span class="cb${t.status === "done" ? " on" : t.status === "review" ? " rv" : ""}">${t.status === "done" ? ICON.tick : t.status === "review" ? svg('<circle cx="11" cy="11" r="6"/><path d="m20 20-4-4"/>', 13, 3) : ""}</span></button>`;
  return `<div class="task${t.status === "done" ? " d" : ""}">${box}
    <button type="button" class="body" data-go="task/${t.id}"><div class="t">${esc(t.title)}</div><div class="s">${meta.join(" · ")}</div>
    ${showPill ? (t.carried && t.status === "open" && !t.late ? pill("moved", "Перенесено") : statusPill(t)) : ""}</button></div>`;
}
const WHY = { new: ["Нове", ICON.inbox, "n-new"], late: ["Прострочено", ICON.alert, "n-late"], review: ["На перевірку тобі", ICON.eye, "n-review"] };
function needRow(t) {
  const [label, icon, cls] = WHY[t.why];
  const sub = t.why === "review" ? `від ${esc(t.doer_name)}` : t.why === "new" ? `від ${esc(t.creator_name)}${t.deadline ? ` · до ${deadline(t.deadline)}` : ""}` : `був до ${deadline(t.deadline)}`;
  const act = t.why === "review"
    ? `<button type="button" class="arr" data-act="accept" data-id="${t.id}" aria-label="Прийняти: ${esc(t.title)}">${ICON.ok}</button>`
    : t.why === "new"
      ? `<button type="button" class="mini-btn" data-act="take" data-id="${t.id}">Беру</button>`
      : `<button type="button" class="arr" data-go="task/${t.id}" aria-label="Відкрити: ${esc(t.title)}">${ICON.chev}</button>`;
  return `<div class="nrow ${cls}"><div class="ic">${icon}</div>
    <button type="button" class="nbody" data-go="task/${t.id}"><div class="t">${esc(t.title)}</div><div class="s"><span class="why">${label}</span> · ${sub}</div></button>${act}</div>`;
}
function renderDay() {
  if (!here("den")) return;
  const s = state;
  const tasks = s.tasks;
  const fin = tasks.filter((t) => t.status === "done" || t.status === "review");
  const open = tasks.filter((t) => !(t.status === "done" || t.status === "review"));
  const carried = open.filter((t) => t.carried);
  const d = new Date(s.day + "T12:00:00");
  const total = tasks.length;
  const C = 2 * Math.PI * 44;
  const part = total ? (fin.length / total) * C : 0;
  const ring = `<div class="ring" role="img" aria-label="Зроблено ${fin.length} з ${total}">
    <svg width="104" height="104" viewBox="0 0 104 104" aria-hidden="true"><circle cx="52" cy="52" r="44" stroke="rgba(255,255,255,.18)" stroke-width="10" fill="none"/>
    <circle class="v" cx="52" cy="52" r="44" stroke="#F49AB9" stroke-width="10" fill="none" stroke-linecap="round" stroke-dasharray="${part.toFixed(1)} ${C.toFixed(1)}" ${part ? "" : 'opacity="0"'}/></svg>
    <div class="val"><div><b>${fin.length}/${total}</b><span>задач</span></div></div></div>`;
  const needs = s.needs.length
    ? `<div class="needs">${s.needs.map(needRow).join("")}</div>`
    : `<div class="calm"><i>${ICON.ok}</i><div>Нічого не горить: нового, простроченого і перевірок немає.</div></div>`;
  const lists = { all: tasks, open, done: fin, given: s.given };
  const shown = lists[filter] || tasks;
  const chip = (key, label, n) => `<button type="button" class="chip" role="tab" aria-selected="${filter === key}" data-f="${key}">${label} <em>${n}</em></button>`;
  let rows;
  if (filter === "given" && !s.given.length) rows = `<div class="empty"><b>Ти нікому не ставив задач.</b>Постав колезі: «＋» → «Хто робить».</div>`;
  else if (!total && filter !== "given") rows = `<div class="empty"><b>Плану на сьогодні ще немає.</b>Додай задачу кнопкою «＋» або напиши план боту в чаті одним повідомленням.</div>`;
  else if (!shown.length) rows = `<div class="empty">${filter === "done" ? "Ще нічого не позначено. Натисни на кружечок біля задачі." : "Усе зроблено. Гарна робота!"}</div>`;
  else rows = shown.map((t) => taskRow(t)).join("");
  render(`
    <div class="date">${DAYS[s.wd]}, ${d.getDate()} ${MONTHS[d.getMonth()]}</div>
    <h1 class="hello">${s.name ? `Привіт, ${esc(s.name)}` : "Привіт!"}</h1>
    <div class="grid2">
      <div>
        <section class="focus" aria-label="Сьогодні">
          <div class="lbl"><span>Сьогодні</span><span>підсумок о 17:30</span></div>
          ${ring}
          <div class="mini">
            <div><i>${ICON.check}</i>Готово<b>${fin.length}</b></div>
            <div><i>${ICON.open}</i>Відкрито<b>${open.length}</b></div>
            <div><i>${ICON.back}</i>З минулих днів<b>${carried.length}</b></div>
          </div>
        </section>
        ${surveyNudge()}
        <div class="sect"><h2>Потребує тебе</h2><span>${s.needs.length}</span></div>
        ${needs}
      </div>
      <div>
        <div class="sect"><h2>Мої задачі</h2><span>${total}</span></div>
        <div class="chips scroll" role="tablist" aria-label="Фільтр задач">${chip("all", "Усі", total)}${chip("open", "Відкриті", open.length)}${chip("done", "Готово", fin.length)}${chip("given", "Дав іншим", s.given.length)}</div>
        <div class="list" role="tabpanel">${rows}<button type="button" class="add-inline" data-go="add"><i>${ICON.plusS}</i>Додати задачу</button></div>
      </div>
    </div>`);
}
function surveyNudge() {
  const sv = boot && boot.survey;
  if (!sv || sv.done_at) return "";
  return `<button type="button" class="nudge" data-go="survey"><i>${ICON.form}</i><div><b>Анкета посади</b><span>${sv.answered ? `${sv.answered} з ${sv.total} питань · продовж, де зупинився` : `${sv.total} питань, ~20 хвилин · зберігається само`}</span></div><em>${sv.answered ? "Продовжити" : "Пройти"}</em></button>`;
}
SCREENS.den = async function loadDay() {
  if (state) renderDay(); else loading(180);
  try { state = await call("day"); renderDay(); } catch (e) { if (here("den")) showError(e, "День не завантажився", loadDay); }
};
async function toggle(id, toDone, btn) {
  if (btn) { btn.disabled = true; btn.setAttribute("aria-busy", "true"); }
  try {
    state = await call("toggle", { id, done: toDone });
    renderDay();
    haptic();
    const t = state.tasks.find((x) => x.id === id);
    toast(toDone ? (t && t.status === "review" ? `На перевірку: ${t.title}` : `Зроблено: ${t ? t.title : ""}`) : "Знову відкрито", () => toggle(id, !toDone));
  } catch (e) {
    if (btn) { btn.disabled = false; btn.removeAttribute("aria-busy"); }
    toast(`${why(e)} Нічого не збережено.`);
  }
}

// ---------- Задача ----------
let taskView = null;
const EVENT = { created: "створює", status: "", comment: "", deadline: "", return: "повертає", accept: "приймає", review: "здає на перевірку" };
function renderTask(v) {
  if (!here("task", v.task.id)) return;
  taskView = v;
  const t = v.task, can = v.can;
  const facts = [
    ["Поставив", t.creator_name || "—", t.creator],
    ["Робить", t.doer_name, t.doer],
    ["Дедлайн", t.deadline ? deadline(t.deadline) : "без дедлайну"],
    t.reviewer ? ["Перевіряє", t.reviewer_name, t.reviewer] : null,
  ].filter(Boolean);
  const events = v.events.map((e) => {
    const who = e.actor_name || "Бот";
    const text = e.kind === "comment" ? `<q>${esc(e.text)}</q>` : e.kind === "return" ? `повертає: <q>${esc(e.text)}</q>` : esc(EVENT[e.kind] ? `${EVENT[e.kind]}${e.text && e.kind === "created" ? ` · ${e.text}` : ""}` : e.text);
    return `<li class="ev ev-${e.kind}"><b>${esc(who)}</b> ${text}<span>${ago(e.at)}</span></li>`;
  }).join("");
  const btns = [];
  if (can.review) btns.push(`<button type="button" class="ghost-btn" data-act="return" data-id="${t.id}">Повернути</button><button type="button" class="dark-btn" data-act="accept" data-id="${t.id}">Прийняти</button>`);
  else if (can.work) {
    if (t.status === "new") btns.push(`<button type="button" class="dark-btn wide" data-act="take" data-id="${t.id}">Беру в роботу</button>`);
    else btns.push(`<button type="button" class="ghost-btn" data-act="wait" data-id="${t.id}">${t.status === "waiting" ? "Знову в роботі" : "Чекаю іншого"}</button><button type="button" class="dark-btn" data-act="finish" data-id="${t.id}">${t.from_other ? "Здати на перевірку" : "Готово"}</button>`);
  } else if (can.reopen) btns.push(`<button type="button" class="ghost-btn wide" data-act="reopen" data-id="${t.id}">Відкрити знову</button>`);
  const more = [];
  if (can.edit) more.push(`<button type="button" class="link" data-act="move" data-id="${t.id}">Перенести дедлайн</button>`);
  if (can.work && t.status !== "new" && !t.from_other) more.push(`<button type="button" class="link" data-act="handin" data-id="${t.id}">Здати на рішення…</button>`);
  if (can.edit) more.push(`<button type="button" class="link" data-act="edit" data-id="${t.id}">Змінити текст</button>`);
  if (can.drop) more.push(`<button type="button" class="link red" data-act="drop" data-id="${t.id}">Прибрати задачу</button>`);
  render(`<div class="narrow">
    <div class="task-head">${statusPill(t)}<h1 class="task-title">${esc(t.title)}</h1></div>
    <div class="facts">${facts.map(([k, val, id]) => `<div><span>${k}</span>${id ? `<button type="button" class="who-link" data-go="person/${id}">${avatar(val, id, "av xs")}${esc(val)}</button>` : `<b class="${k === "Дедлайн" && t.late ? "late" : ""}">${esc(val)}</b>`}</div>`).join("")}</div>
    ${t.done_when ? `<div class="donewhen"><span>Готово, коли</span>${esc(t.done_when)}</div>` : ""}
    <div id="sheet"></div>
    ${btns.length ? `<div class="two-btn">${btns.join("")}</div>` : ""}
    ${more.length ? `<div class="links">${more.join("")}</div>` : ""}
    <div class="sect"><h2>Хід задачі</h2><span>${v.events.length}</span></div>
    <ol class="timeline">${events || '<li class="ev">Поки нічого.</li>'}</ol>
    <form class="comment" id="commentForm"><label class="sr" for="commentText">Коментар</label><textarea class="inp" id="commentText" rows="2" maxlength="1000" placeholder="Написати коментар…"></textarea><button type="submit" class="send" aria-label="Надіслати коментар">${ICON.send}</button></form>
  </div>`);
}
SCREENS.task = async function loadTask(id) {
  loading(320);
  try { renderTask(await call("task", { id: Number(id) })); } catch (e) { if (here("task", id)) showError(e, "Задачу не відкрито", () => loadTask(id)); }
};
async function act(id, what, extra = {}, okText) {
  try {
    const v = await call("act", { id, do: what, ...extra });
    state = null;
    haptic();
    if (here("task", id)) renderTask(v);
    if (okText) toast(okText);
    return v;
  } catch (e) { toast(why(e)); return null; }
}
function sheet(html) { const el = $("sheet"); if (el) { el.innerHTML = html; const f = el.querySelector("input,textarea,select"); if (f) f.focus(); } }
function peopleOptions(selected, exceptMe = false) {
  return (boot ? boot.people : []).filter((p) => !(exceptMe && p.id === boot.me.id)).map((p) => `<option value="${p.id}" ${p.id === selected ? "selected" : ""}>${esc(p.name)}${p.position ? ` — ${esc(p.position)}` : ""}</option>`).join("");
}
async function onTaskAct(btn) {
  const id = Number(btn.dataset.id), what = btn.dataset.act;
  const fromDay = here("den");
  if (what === "accept") return fromDay ? (await act(id, "accept", {}, "Прийнято"), SCREENS.den()) : act(id, "accept", {}, "Прийнято");
  if (what === "take") return fromDay ? (await act(id, "take", {}, "Взято в роботу"), SCREENS.den()) : act(id, "take", {}, "Взято в роботу");
  if (what === "finish") return act(id, "finish", {}, taskView && taskView.task.from_other ? "Здано на перевірку" : "Готово");
  if (what === "reopen") return act(id, "reopen", {}, "Знову відкрито");
  if (what === "wait") {
    if (taskView && taskView.task.status === "waiting") return act(id, "take", {}, "Знову в роботі");
    return sheet(`<form class="sheet" data-form="wait" data-id="${id}"><label for="sw">Кого або що чекаєш?</label><input class="inp" id="sw" maxlength="120" placeholder="Наприклад: цифри від uployal"><div class="two-btn"><button type="button" class="ghost-btn" data-close>Скасувати</button><button type="submit" class="dark-btn">Зберегти</button></div></form>`);
  }
  if (what === "return") return sheet(`<form class="sheet" data-form="return" data-id="${id}"><label for="sr">Що виправити? Без коментаря повернути не можна.</label><textarea class="inp" id="sr" rows="3" maxlength="1000"></textarea><div class="two-btn"><button type="button" class="ghost-btn" data-close>Скасувати</button><button type="submit" class="dark-btn">Повернути</button></div></form>`);
  if (what === "move") return sheet(`<form class="sheet" data-form="move" data-id="${id}"><span class="lab">Новий дедлайн</span>${whenPicker("mv")}<label for="mvWhy">Чому (побачить той, хто поставив)</label><input class="inp" id="mvWhy" maxlength="200" placeholder="Необовʼязково"><div class="two-btn"><button type="button" class="ghost-btn" data-close>Скасувати</button><button type="submit" class="dark-btn">Перенести</button></div></form>`);
  if (what === "handin") return sheet(`<form class="sheet" data-form="handin" data-id="${id}"><label for="hr">Хто перевіряє або погоджує</label><select class="inp" id="hr">${peopleOptions(null, true)}</select><p class="hint">Задача зʼявиться в нього в «Потребує тебе», а в СЕО — у «Чекає твого рішення».</p><div class="two-btn"><button type="button" class="ghost-btn" data-close>Скасувати</button><button type="submit" class="dark-btn">Здати</button></div></form>`);
  if (what === "edit") return sheet(`<form class="sheet" data-form="edit" data-id="${id}"><label for="et">Що зробити</label><input class="inp" id="et" maxlength="300" value="${esc(taskView.task.title)}"><label for="ew">Готово, коли</label><textarea class="inp" id="ew" rows="2" maxlength="500">${esc(taskView.task.done_when)}</textarea><div class="two-btn"><button type="button" class="ghost-btn" data-close>Скасувати</button><button type="submit" class="dark-btn">Зберегти</button></div></form>`);
  if (what === "drop") return sheet(`<div class="sheet"><p>Прибрати задачу? Виконавець отримає повідомлення.</p><div class="two-btn"><button type="button" class="ghost-btn" data-close>Ні</button><button type="button" class="red-btn" data-act="drop-yes" data-id="${id}">Прибрати</button></div></div>`);
  if (what === "drop-yes") return act(id, "drop", {}, "Задачу прибрано");
}
async function onSheet(form) {
  const id = Number(form.dataset.id), kind = form.dataset.form;
  const b = form.querySelector('[type="submit"]');
  if (b) b.disabled = true;
  let r = null;
  if (kind === "wait") r = await act(id, "wait", { text: $("sw").value }, "Позначено: чекаю іншого");
  if (kind === "return") {
    if (!$("sr").value.trim()) { toast(why(new Error("comment"))); if (b) b.disabled = false; return; }
    r = await act(id, "return", { text: $("sr").value }, "Повернуто з коментарем");
  }
  if (kind === "move") { const w = whenValue("mv"); if (!w) { toast("Вибери дату."); if (b) b.disabled = false; return; } r = await act(id, "move", { day: w.day, time: w.time, text: $("mvWhy").value }, `Перенесено на ${dmy(w.day)}`); }
  if (kind === "handin") r = await act(id, "finish", { reviewer: Number($("hr").value) }, "Здано на перевірку");
  if (kind === "edit") r = await act(id, "edit", { title: $("et").value, done_when: $("ew").value }, "Збережено");
  if (!r && b) b.disabled = false;
}
async function sendComment(ev) {
  ev.preventDefault();
  const text = $("commentText").value.trim();
  if (!text) return;
  const id = taskView.task.id;
  const r = await act(id, "comment", { text });
  if (r) toast("Коментар надіслано");
}

// ---------- ＋ ----------
function whenPicker(p, sel = "today") {
  const fri = nextFri();
  const opt = (key, label) => `<button type="button" class="chip" aria-pressed="${sel === key}" data-when="${key}" data-p="${p}">${label}</button>`;
  return `<div class="row" role="group">${opt("today", "Сьогодні")}${opt("tomorrow", "Завтра")}${fri !== plusDays(1) ? opt("fri", "Пт") : ""}
    <input class="date-inp" type="date" id="${p}Date" min="${plusDays(0)}" max="${plusDays(120)}" aria-label="Інша дата">
    <input class="date-inp time" type="time" id="${p}Time" aria-label="Час (необовʼязково)"></div>`;
}
function whenValue(p) {
  const pressed = document.querySelector(`[data-p="${p}"][aria-pressed="true"]`);
  const key = pressed ? pressed.dataset.when : "";
  const day = key === "today" ? plusDays(0) : key === "tomorrow" ? plusDays(1) : key === "fri" ? nextFri() : $(p + "Date").value;
  return day ? { day, time: $(p + "Time").value || "" } : null;
}
SCREENS.add = function renderAdd(arg) {
  const doer = Number(arg) || (boot ? boot.me.id : 0);
  const people = boot ? boot.people : [];
  render(`<div class="narrow">
      <h1 class="hello">Нова задача</h1>
      <form class="form" id="addForm" novalidate>
        <div class="field"><label for="title">Що зробити</label>
          <input class="inp" id="title" maxlength="300" autocomplete="off" placeholder="Наприклад: пуш на вихідні, Тернопіль" aria-describedby="titleHint">
          <div class="hint" id="titleHint">Одна задача, коротко. Кілька задач можна написати боту в чаті.</div></div>
        <div class="field"><label for="doneWhen">Готово, коли</label>
          <textarea class="inp" id="doneWhen" rows="2" maxlength="500" placeholder="Наприклад: пуш надіслано, кількість стоїть у таблиці"></textarea>
          <div class="hint" id="dwHint">Необовʼязково для себе. Ставиш колезі: напиши, що здати.</div></div>
        <div class="field"><label for="doer">Хто робить</label>
          <select class="inp" id="doer">${people.map((p) => `<option value="${p.id}" ${p.id === doer ? "selected" : ""}>${p.id === (boot && boot.me.id) ? "Я" : esc(p.name)}${p.position && p.id !== (boot && boot.me.id) ? ` — ${esc(p.position)}` : ""}</option>`).join("") || '<option value="0">Я</option>'}</select>
          <div class="hint">Колега отримає задачу в Telegram і здасть її тобі на перевірку.</div></div>
        <div class="field"><span class="lab">Дедлайн</span>${whenPicker("add")}<div class="hint">Без часу = до кінця дня.</div></div>
        <button type="submit" class="main-btn" id="addBtn">Додати задачу</button>
      </form></div>`);
  setTimeout(() => $("title") && $("title").focus(), 50);
};
async function submitAdd(ev) {
  ev.preventDefault();
  const input = $("title"), btn = $("addBtn"), hint = $("titleHint");
  const title = input.value.replace(/\s+/g, " ").trim();
  if (!title) { input.setAttribute("aria-invalid", "true"); hint.textContent = "Напиши, що треба зробити."; hint.className = "hint bad"; input.focus(); return; }
  const w = whenValue("add");
  if (!w) { toast("Вибери дедлайн."); return; }
  const doer = Number($("doer").value) || (boot && boot.me.id);
  const other = boot && doer !== boot.me.id;
  if (other && !$("doneWhen").value.trim() && !btn.dataset.warned) {
    btn.dataset.warned = "1";
    $("dwHint").className = "hint bad"; $("dwHint").textContent = "Без «Готово, коли» колега не знатиме, що здати. Натисни ще раз, щоб додати так.";
    $("doneWhen").focus(); return;
  }
  btn.disabled = true; btn.textContent = "Зберігаю…";
  try {
    state = await call("add", { title, day: w.day, time: w.time, doer, done_when: $("doneWhen").value });
    haptic();
    go("den");
    toast(other ? `Поставлено: ${personName(doer)} отримає повідомлення` : `Додано на ${w.day === plusDays(0) ? "сьогодні" : dmy(w.day)}: ${title}`);
  } catch (e) {
    btn.disabled = false; btn.textContent = "Додати задачу";
    toast(`${why(e)} Задачу не збережено.`);
  }
}

// ---------- Структура ----------
let team = null;
SCREENS.team = async function loadTeam() {
  if (!team) loading(300);
  try { team = await call("team"); renderTeam(); } catch (e) { if (here("team")) showError(e, "Структура не завантажилась", loadTeam); }
};
function renderTeam() {
  if (!here("team")) return;
  const t = team;
  const meP = t.people.find((p) => p.me) || {};
  const noDept = t.people.filter((p) => !p.dept_id);
  const tabsHtml = `<div class="seg narrow" role="tablist"><button type="button" role="tab" aria-selected="${teamTab === "depts"}" data-tt="depts">Відділи</button><button type="button" role="tab" aria-selected="${teamTab === "flows"}" data-tt="flows">Потоки</button></div>`;
  let body;
  if (teamTab === "flows") {
    body = t.flows.length
      ? `<p class="lead">Що один відділ дав іншому за 30 днів. Рахується само із задач.</p><div class="flows">${t.flows.map((f) => `<div class="flow"><b>${esc(f.from)}</b><span>${ICON.give}</span><b>${esc(f.to)}</b><em>${f.n} ${plural(f.n, "задача", "задачі", "задач")}</em></div>`).join("")}</div>`
      : `<div class="calm"><i>${ICON.give}</i><div>Потоки зʼявляться, коли люди з різних відділів почнуть ставити одне одному задачі. Опис «від кого отримуєш» і «кому віддаєш» додамо з анкети.</div></div>`;
  } else {
    body = `<div class="depts">${t.depts.map((d) => `<button type="button" class="dept c-${esc(d.color)}" data-go="dept/${d.id}">
        <div class="dn"><b>${esc(d.name)}</b><em>${d.people.length}</em></div>
        <p>${esc(d.about || "Опис відділу додасть адмін.")}</p>
        <div class="avs">${d.people.slice(0, 5).map((p) => avatar(p.name, p.id, "av sm")).join("")}${d.people.length > 5 ? `<span class="av sm more">+${d.people.length - 5}</span>` : ""}</div>
        ${d.head_name ? `<span class="head">${esc(d.head_name)}</span>` : ""}</button>`).join("")}</div>
      ${!t.depts.length ? `<div class="calm"><i>${ICON.team}</i><div>Відділів ще немає. ${t.admin ? "Додай їх у «Люди і доступ»." : "Їх додасть адмін після анкети посад."}</div></div>` : ""}
      ${noDept.length ? `<div class="sect"><h2>Без відділу</h2><span>${noDept.length}</span></div><div class="people">${noDept.map(personCard).join("")}</div>` : ""}
      ${meP.dept_id ? `<div class="here"><b>Я тут</b>${esc((t.depts.find((d) => d.id === meP.dept_id) || {}).name || "")} · ${esc(meP.position || "")}</div>` : ""}`;
  }
  render(`<h1 class="hello">Структура</h1>${tabsHtml}${body}`);
}
const personCard = (p) => `<button type="button" class="person${p.me ? " me-card" : ""}" data-go="person/${p.id}">${avatar(p.name, p.id)}
  <div><div class="t">${esc(p.name || "Без імені")}${p.me ? ' <span class="you">· це ти</span>' : ""}</div><div class="s">${esc(p.position || "посаду не вказано")}${p.head ? " · керівник" : ""}</div></div></button>`;
SCREENS.dept = async function loadDept(id) {
  if (!team) { loading(300); try { team = await call("team"); } catch (e) { return showError(e, "Відділ не завантажився", () => loadDept(id)); } }
  const d = team.depts.find((x) => String(x.id) === String(id));
  if (!d) return showError(new Error("x"), "Відділ не знайдено", () => go("team"));
  const members = team.people.filter((p) => p.dept_id === d.id);
  // Who reports to whom inside the department: the head first, then each person under their manager.
  const head = members.find((p) => p.id === d.head_id);
  const rest = members.filter((p) => p !== head);
  render(`<div class="dept-hero c-${esc(d.color)}"><h1>${esc(d.name)}</h1><p>${esc(d.about || "")}</p>
      <div class="nums"><div><b>${members.length}</b>${plural(members.length, "людина", "людини", "людей")}</div><div><b>${d.in_work}</b>у роботі</div><div><b>${pct(d.on_time)}</b>вчасно</div></div></div>
    <div class="sect"><h2>Хто кому звітує</h2></div>
    <div class="tree">${head ? `<div class="lvl0">${personCard(head)}</div>` : ""}<div class="${head ? "lvl1" : ""}">${rest.map(personCard).join("")}</div></div>
    <p class="note">Лінії підпорядкування вказує адмін. Після анкети їх підтверджує керівник.</p>`);
};
SCREENS.person = async function loadPerson(id) {
  loading(300);
  try {
    const p = await call("person", { id: Number(id) });
    if (!here("person", id)) return;
    render(`<div class="narrow">
      <div class="prof">${avatar(p.name, p.id, "av lg")}<div><h1>${esc(p.name)}${p.me ? ' <span class="you">· це ти</span>' : ""}</h1><div class="s">${esc(p.position || "")}${p.dept ? ` · ${esc(p.dept.name)}` : ""}</div>
        ${p.boss ? `<div class="s">Звітує: <button type="button" class="link inline" data-go="person/${p.boss.id}">${esc(p.boss.name)}</button></div>` : ""}</div></div>
      ${p.ask_me.length ? `<div class="card"><div class="lab">Звертайся з</div><div class="tags">${p.ask_me.map((x) => `<span class="tag">${esc(x)}</span>`).join("")}</div>
        ${p.not_me.length ? `<div class="lab" style="margin-top:12px">Не до ${p.me ? "мене" : "цієї людини"}</div><ul class="plain">${p.not_me.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>` : ""}</div>`
        : `<div class="calm"><i>${ICON.form}</i><div>«Звертайся з» зʼявиться після анкети посади.</div></div>`}
      <div class="stats three"><div class="stat"><span>Зараз у роботі</span><b>${p.in_work}</b></div><div class="stat"><span>Від тебе</span><b>${p.from_me}</b></div><div class="stat"><span>Вчасно, 30 днів</span><b>${pct(p.on_time)}</b></div></div>
      ${p.reports.length ? `<div class="sect"><h2>Звітують ${p.me ? "мені" : ""}</h2><span>${p.reports.length}</span></div><div class="people">${p.reports.map(personCard).join("")}</div>` : ""}
      ${p.survey ? `<button type="button" class="row-link" data-go="survey/${p.id}">${ICON.form}<span>Анкета посади</span><em>${{ done: "заповнена", started: "почата", none: "не почата" }[p.survey]}</em>${ICON.chev}</button>` : ""}
      <div class="two-btn">${p.username ? `<a class="ghost-btn" href="https://t.me/${encodeURIComponent(p.username)}" target="_blank" rel="noopener">${ICON.tgm} Telegram</a>` : ""}${!p.me ? `<button type="button" class="dark-btn" data-go="add/${p.id}">Дати задачу</button>` : ""}</div>
    </div>`);
  } catch (e) { if (here("person", id)) showError(e, "Картка не завантажилась", () => loadPerson(id)); }
};

// ---------- Правила ----------
SCREENS.rules = async function loadRules(agree) {
  if (agree !== true) loading(300);
  try {
    const r = await call(agree === true ? "rules_ok" : "rules");
    if (!here("rules")) return;
    const okAt = r.ok_at ? new Date(r.ok_at) : null;
    const tile = (cls, icon, title, text) => `<button type="button" class="tile ${cls}" data-text="${esc(title)}">${icon}<div><b>${title}</b><br><span>${text ? "читати" : "чекає тексту"}</span></div></button>`;
    const deptDocs = r.depts.filter((d) => d.n);
    render(`
      <h1 class="hello">Правила</h1>
      <div class="rules-grid">
        <div>
          <section class="phil"><small>НАША ФІЛОСОФІЯ</small><h2>«Щастя любить шаурму»</h2><p>${esc(r.mission || "Місію і бачення додасть керівник, вони стануть тут першими.")}</p></section>
          <div class="tiles">
            ${tile("t1", ICON.target, "Місія", r.mission)}${tile("t2", ICON.flag, "Бачення", r.vision)}${tile("t3", ICON.heart, "Цінності", r.values)}
            <a class="tile t4" href="#rulesList">${ICON.doc}<div><b>Як ми працюємо</b><br><span>${r.rules.length} правил</span></div></a>
          </div>
          <div id="textBox"></div>
          ${r.can_edit ? `<button type="button" class="link" data-edit-texts>Змінити місію, бачення, цінності</button>` : ""}
          ${r.fresh.length ? `<div class="sect"><h2>Нове для тебе</h2><span>${r.fresh.length}</span></div><div class="list">${r.fresh.map(docRow).join("")}</div>` : ""}
          <div class="sect"><h2>Документи відділів</h2><span>${r.docs.length}</span></div>
          ${r.docs.length ? `<div class="list">${r.docs.map(docRow).join("")}</div>` : `<div class="calm"><i>${ICON.doc}</i><div>Документів ще немає.${r.can_docs.length ? " Додай перший кнопкою нижче." : " Їх додають керівники відділів."}</div></div>`}
          ${r.can_docs.length || r.can_edit ? `<button type="button" class="ghost-btn wide" data-go="docedit/new">${ICON.plusS} Новий документ</button>` : ""}
          ${deptDocs.length ? "" : ""}
        </div>
        <div id="rulesList">
          <div class="sect"><h2>Як ми працюємо</h2><span>${r.rules.length} правил</span></div>
          <ol class="rules">${r.rules.map(([a, b]) => `<li><div><b>${esc(a)}</b> ${esc(b)}</div></li>`).join("")}</ol>
          ${okAt ? `<div class="agreed">${ICON.ok}Прочитано ${okAt.getDate()} ${MONTHS[okAt.getMonth()]}</div>` : '<button type="button" class="agree" id="agree">Прочитано, погоджуюсь</button>'}
        </div>
      </div>`);
    $("content").dataset.texts = JSON.stringify({ "Місія": r.mission, "Бачення": r.vision, "Цінності": r.values });
    if (agree === true) { toast("Дякую! Позначено: правила прочитано."); refreshBoot(); }
  } catch (e) { if (here("rules")) (agree === true ? toast(`${why(e)} Не збережено, натисни ще раз.`) : showError(e, "Правила не завантажились", () => SCREENS.rules())); }
};
const docRow = (d) => `<button type="button" class="drow" data-go="doc/${d.id}"><i>${ICON.doc}</i><div><div class="t">${esc(d.title)}</div><div class="s">${esc(d.dept)} · оновлено ${dmy(d.updated_at)}</div></div>${d.read ? "" : '<span class="pill">Прочитай</span>'}</button>`;
SCREENS.doc = async function loadDoc(id, mark) {
  if (!mark) loading(300);
  try {
    const d = await call(mark ? "doc_read" : "doc", { id: Number(id) });
    if (!here("doc", id)) return;
    render(`<div class="narrow"><div class="date">${esc(d.dept)} · оновлено ${dmy(d.updated_at)}</div><h1 class="hello">${esc(d.title)}</h1>
      <article class="doc-body">${esc(d.body).replace(/\n/g, "<br>")}</article>
      ${d.read_at ? `<div class="agreed">${ICON.ok}Прочитано ${dmy(d.read_at)}</div>` : `<button type="button" class="agree" data-docread="${d.id}">Прочитав(-ла) і погоджуюсь</button>`.replace("Прочитав(-ла) і погоджуюсь", "Прочитано, погоджуюсь")}
      ${d.who ? `<div class="card"><div class="lab">Прочитали: ${d.who.read.length}</div><p class="s">${esc(d.who.read.join(", ") || "поки ніхто")}</p><div class="lab" style="margin-top:10px">Ще ні: ${d.who.not.length}</div><p class="s">${esc(d.who.not.join(", ") || "усі прочитали")}</p></div>` : ""}
      ${d.can_edit ? `<div class="links"><button type="button" class="link" data-go="docedit/${d.id}">Змінити документ</button></div>` : ""}</div>`);
    if (mark) { toast("Позначено: прочитано"); refreshBoot(); }
  } catch (e) { if (here("doc", id)) showError(e, "Документ не відкрився", () => loadDoc(id)); }
};
SCREENS.docedit = async function editDoc(id) {
  loading(300);
  try {
    const r = await call("rules");
    const d = id === "new" ? { id: "", title: "", body: "", dept_id: r.can_docs[0] ?? "" } : await call("doc", { id: Number(id) });
    if (!here("docedit", id)) return;
    const depts = r.depts.filter((x) => r.can_docs.includes(x.id));
    render(`<div class="narrow"><h1 class="hello">${id === "new" ? "Новий документ" : "Змінити документ"}</h1>
      <form class="form" id="docForm" data-id="${esc(d.id)}">
        <div class="field"><label for="dDept">Відділ</label><select class="inp" id="dDept">${r.can_edit ? `<option value="">Уся компанія</option>` : ""}${depts.map((x) => `<option value="${x.id}" ${x.id === d.dept_id ? "selected" : ""}>${esc(x.name)}</option>`).join("")}</select></div>
        <div class="field"><label for="dTitle">Назва</label><input class="inp" id="dTitle" maxlength="120" value="${esc(d.title)}"></div>
        <div class="field"><label for="dBody">Текст</label><textarea class="inp" id="dBody" rows="12" maxlength="20000">${esc(d.body)}</textarea>
          <div class="hint">Після збереження документ стане «Нове для тебе» в усіх, і бот надішле повідомлення.</div></div>
        <button type="submit" class="main-btn">Зберегти і розіслати</button>
        ${id !== "new" ? `<button type="button" class="link red" data-docdel="${esc(d.id)}">Видалити документ</button>` : ""}
      </form></div>`);
  } catch (e) { showError(e, "Не вдалося відкрити", () => editDoc(id)); }
};

// ---------- Я ----------
SCREENS.me = async function loadMe() {
  loading(360);
  try {
    const m = await call("me", { period });
    if (!here("me")) return;
    const max = Math.max(1, ...m.bars.map((b) => b.of || b.n));
    const range = `${+m.from.slice(8)}.${m.from.slice(5, 7)}–${+m.to.slice(8)}.${m.to.slice(5, 7)}`;
    const stat = (icon, label, value, cls = "") => `<div class="stat ${cls}"><i>${icon}</i><span>${label}</span><b>${value}</b></div>`;
    const lw = m.last_week;
    const sv = m.survey;
    render(`
      <div class="prof">${avatar(m.name, boot && boot.me.id, "av lg")}<div><h1>${esc(m.name || "Твій профіль")}</h1><div class="s">${esc(m.position || "")}${m.dept ? ` · ${esc(m.dept)}` : ""}</div></div></div>
      <div class="seg narrow" role="tablist" aria-label="Період"><button type="button" role="tab" aria-selected="${period === "week"}" data-period="week">Тиждень</button><button type="button" role="tab" aria-selected="${period === "month"}" data-period="month">Місяць</button></div>
      <div class="grid2">
        <div>
          <div class="stats">
            ${stat(ICON.clock, "Вчасно", pct(m.on_time))}
            ${stat(ICON.done, "Закрито", `${m.closed} <small>з ${m.total}</small>`)}
            ${stat(ICON.late, "Прострочено зараз", m.late, m.late ? "bad" : "")}
            ${stat(ICON.plan, "Звіти дня", `${m.reports} <small>з ${m.work_days}</small>`)}
          </div>
          <div class="chart"><div class="hd">Закрито по ${period === "week" ? "днях" : "тижнях"}<span>${range}</span></div>
            <div class="bars" role="img" aria-label="${m.bars.map((b) => `${b.label}: ${b.n} з ${b.of}`).join(", ")}">${m.bars.map((b) => `<div class="bar${b.now ? " now" : ""}"><b>${b.future ? "" : b.n}</b><div class="col" style="height:100%"><div class="plan" style="height:${(b.of / max) * 100}%"><div style="height:${b.of ? (b.n / b.of) * 100 : 0}%"></div></div></div><span>${b.label}</span></div>`).join("")}</div>
            <div class="legend"><i class="lg-done"></i>закрито<i class="lg-plan"></i>було в плані</div></div>
          <div class="chart"><div class="hd">Звіти дня<span>${m.reports} з ${m.work_days}</span></div>
            <div class="cal ${period}">${m.calendar.map((c) => `<span class="cd ${c.state}" title="${dmy(c.day)}">${+c.day.slice(8)}</span>`).join("")}</div>
            <div class="legend"><i class="lg-yes"></i>закрив день<i class="lg-no"></i>немає<i class="lg-off"></i>вихідний</div></div>
        </div>
        <div>
          <div class="card main-card"><div class="hd2"><b>Головне за ${period === "week" ? "тиждень" : "місяць"}</b><span>3 рядки від тебе</span></div>
            <textarea class="inp" id="mainText" rows="3" maxlength="600" placeholder="Що найважливіше вдалося? По одному в рядок.">${esc(m.main)}</textarea>
            <button type="button" class="ghost-btn" data-note="${esc(m.key)}">Зберегти</button></div>
          <button type="button" class="week-card" data-go="week">
            <div class="hd2"><b>Звіт за минулий тиждень</b><span>${+lw.from.slice(8)}.${lw.from.slice(5, 7)}–${+lw.to.slice(8)}.${lw.to.slice(5, 7)}</span></div>
            <div class="big"><b>${lw.closed}</b> з ${lw.total}<span>закрито · ${pct(lw.on_time)} вчасно</span></div>${ICON.chev}</button>
          <button type="button" class="survey-card" data-go="survey">
            <div class="hd2"><b>Анкета посади</b><span>${m.survey_done ? "заповнена" : `${sv.answered} з ${sv.total}`}</span></div>
            <div class="segs">${sv.blocks.map((b) => `<i class="${b.done === b.total ? "on" : b.done ? "half" : ""}"></i>`).join("")}</div>
            <span class="s">${m.survey_done ? "Дякуємо! Можна переглянути відповіді." : sv.next >= 0 ? `Далі: «${esc(sv.blocks[sv.next].title)}»` : "Залишилось натиснути «Готово»"}</span>
            <span class="go">${m.survey_done ? "Переглянути" : sv.answered ? "Продовжити" : "Почати"}</span></button>
        </div>
      </div>
      <p class="note">«Вчасно»: задачі, закриті до дедлайну, з усіх, де дедлайн уже минув. «Звіти дня»: дні, коли ти натиснув «Закрити день» о 17:30.</p>`);
  } catch (e) { if (here("me")) showError(e, "Статистика не завантажилась", loadMe); }
};
SCREENS.week = async function loadWeek() {
  loading(360);
  try {
    const m = await call("me", { period: "week" });
    if (!here("week")) return;
    const w = m.last_week;
    const max = Math.max(1, ...w.by_day.map((b) => b.n));
    render(`<div class="narrow"><div class="date">${+w.from.slice(8)} ${MONTHS[+w.from.slice(5, 7) - 1]} – ${+w.to.slice(8)} ${MONTHS[+w.to.slice(5, 7) - 1]} · ${esc(m.name)}</div>
      <h1 class="hello">Звіт тижня</h1>
      <section class="focus wk"><div class="big"><b>${w.closed}</b><span>з ${w.total} задач закрито</span></div>
        <div class="mini"><div><i>${ICON.check}</i>Готово<b>${w.closed}</b></div><div><i>${ICON.back}</i>Перенесено<b>${w.carried}</b></div><div><i>${ICON.open}</i>Прострочено<b>${w.late.length}</b></div></div></section>
      <div class="chart"><div class="hd">По днях<span>вчасно ${pct(w.on_time)}</span></div>
        <div class="bars short">${w.by_day.map((b) => `<div class="bar"><b>${b.n}</b><div class="col" style="height:100%"><div style="height:${(b.n / max) * 100}%"></div></div><span>${b.label}</span></div>`).join("")}</div></div>
      <div class="card main-card"><div class="hd2"><b>Головне за тиждень</b><span>3 рядки від тебе</span></div>
        <textarea class="inp" id="mainText" rows="3" maxlength="600">${esc(w.main)}</textarea><button type="button" class="ghost-btn" data-note="${esc(w.key)}">Зберегти</button></div>
      ${w.late.length || w.open.length ? `<div class="sect"><h2>Не закрито</h2><span>${w.late.length + w.open.length}</span></div>
        <div class="list">${w.late.map((t) => `<button type="button" class="drow" data-go="task/${t.id}"><div><div class="t">${esc(t.title)}</div><div class="s late">прострочено, був до ${deadline(t.deadline)}</div></div>${pill("late", "Прострочено")}</button>`).join("")}
        ${w.open.map((t) => `<button type="button" class="drow" data-go="task/${t.id}"><div><div class="t">${esc(t.title)}</div></div>${pill("st-" + t.status, STATUS[t.status])}</button>`).join("")}</div>` : ""}</div>`);
  } catch (e) { if (here("week")) showError(e, "Звіт не завантажився", loadWeek); }
};

// ---------- Анкета ----------
let survey = null;   // { blocks, answers, progress, done_at, ... , person? }
let sq = 0;          // question index
let saveTimer = null;
const flatQ = () => survey.blocks.flatMap((b, bi) => b.questions.map((q) => ({ ...q, block: bi })));
SCREENS.survey = async function loadSurvey(arg) {
  loading(300);
  try {
    const view = arg && boot && String(boot.me.id) !== String(arg);
    survey = view ? await call("survey_view", { id: Number(arg) }) : await call("survey");
    survey.view = !!view;
    if (!here("survey", arg)) return;
    if (survey.view || survey.done_at) return renderAnswers();
    sq = -1;
    renderSurveyIntro();
  } catch (e) { if (here("survey", arg)) showError(e, "Анкета не відкрилась", () => loadSurvey(arg)); }
};
function renderSurveyIntro() {
  const p = survey.progress;
  render(`<div class="narrow"><h1 class="hello">Анкета посади</h1>
    <p class="lead">Опиши свою роботу, з неї складемо твою посадову. Це не перевірка і не впливає на зарплату. Відповіді бачать лише ти, твій керівник і СЕО. Можна частинами: усе зберігається само.</p>
    <div class="stats three"><div class="stat"><b>${p.total}</b><span>питань</span></div><div class="stat"><b>${survey.blocks.length}</b><span>блоків</span></div><div class="stat"><b>~20</b><span>хвилин</span></div></div>
    <ol class="blocks">${survey.blocks.map((b, i) => { const x = p.blocks[i]; return `<li class="${x.done === x.total ? "done" : i === p.next ? "next" : ""}"><button type="button" data-sblock="${i}"><em>${x.done === x.total ? ICON.ok : i + 1}</em><div><b>${i + 1}. ${esc(b.title)}</b><span>${x.total} ${plural(x.total, "питання", "питання", "питань")}</span></div><span class="st">${x.done === x.total ? "готово" : i === p.next ? "далі" : x.done ? `${x.done} з ${x.total}` : ""}</span></button></li>`; }).join("")}</ol>
    <button type="button" class="main-btn" data-sblock="${Math.max(0, p.next)}">${p.answered ? "Продовжити" : "Почати"}</button></div>`);
}
function renderQuestion() {
  const qs = flatQ();
  const q = qs[sq];
  const b = survey.blocks[q.block];
  const val = survey.answers[q.key];
  let input;
  if (q.kind === "pick5") {
    const options = String(survey.answers.q4 || "").split("\n").map((s) => s.trim()).filter(Boolean);
    const chosen = Array.isArray(val) ? val : [];
    input = options.length
      ? `<p class="hint">Задачі з твоєї відповіді на питання 4. Натискай, друкувати не треба. Обрано <b id="pickN">${chosen.length}</b> з 5.</p><div class="picks">${options.map((o) => `<button type="button" class="pick" aria-pressed="${chosen.includes(o)}" data-pick="${esc(o)}">${esc(o)}</button>`).join("")}</div>`
      : `<div class="calm"><i>${ICON.alert}</i><div>Спершу перелічи задачі в питанні 4, тоді тут можна буде вибрати 5 головних.</div></div>`;
  } else input = `<textarea class="inp big" id="answer" aria-labelledby="qText" rows="7" maxlength="4000" placeholder="${esc(q.example ? "Приклад: " + q.example.split("\n")[0] : "")}">${esc(val || "")}</textarea>`;
  render(`<div class="narrow survey-q">
    <div class="sq-top"><span>Блок ${q.block + 1} з ${survey.blocks.length} · ${esc(b.title)}</span><span id="saved" class="saved">збережено</span></div>
    <div class="segs">${qs.map((_, i) => `<i class="${i < sq ? "on" : i === sq ? "half" : ""}"></i>`).join("")}</div>
    <div class="date">Питання ${sq + 1} з ${qs.length}</div>
    <h1 class="q" id="qText">${esc(q.text)}</h1>
    <div class="whyq"><b>Навіщо питаємо</b>${esc(q.why)}</div>
    ${input}
    ${q.example && q.kind !== "pick5" ? `<p class="hint">Приклад: «${esc(q.example.replace(/\n/g, "; "))}»</p>` : ""}
    <div class="two-btn"><button type="button" class="ghost-btn" data-snav="-1">${sq ? "Назад" : "До блоків"}</button><button type="button" class="dark-btn" data-snav="1">${sq === qs.length - 1 ? "Готово" : "Далі"}</button></div></div>`);
}
function collect() {
  const q = flatQ()[sq];
  if (!q) return null;
  if (q.kind === "pick5") return [...document.querySelectorAll(".pick[aria-pressed=true]")].map((b) => b.dataset.pick);
  const el = $("answer");
  return el ? el.value : null;
}
async function saveAnswer(final) {
  const q = flatQ()[sq];
  const v = collect();
  if (q && v !== null) survey.answers[q.key] = v;
  const s = $("saved");
  if (s) s.textContent = "зберігаю…";
  try {
    const r = await call("survey_save", { answers: q && v !== null ? { [q.key]: v } : {}, done: !!final });
    survey = { ...survey, ...r };
    if ($("saved")) $("saved").textContent = "збережено";
    return true;
  } catch (e) {
    if ($("saved")) $("saved").textContent = "не збережено";
    toast(why(e));
    return false;
  }
}
async function surveyNav(dir) {
  const qs = flatQ();
  clearTimeout(saveTimer);
  if (dir > 0 && sq === qs.length - 1) {
    await saveAnswer(false);
    if (survey.progress.answered < qs.length) {
      const first = qs.findIndex((q) => { const v = survey.answers[q.key]; return Array.isArray(v) ? !v.length : !String(v || "").trim(); });
      toast(`Ще є питання без відповіді: №${first + 1}.`);
      sq = first; return renderQuestion();
    }
    if (await saveAnswer(true)) { haptic(); refreshBoot(); renderSurveyDone(); }
    return;
  }
  await saveAnswer(false);
  sq += dir;
  if (sq < 0) return renderSurveyIntro();
  renderQuestion();
}
function renderSurveyDone() {
  render(`<div class="narrow center"><div class="big-ok">${ICON.ok}</div><h1 class="hello">Готово, дякуємо!</h1>
    <p class="lead">Що буде далі з відповідями:</p>
    <ol class="next-steps"><li><b>Керівник перевіряє</b>до 3 робочих днів, може дописати коментар</li><li><b>2 тижні задач у «День»</b>звіряємо анкету з тим, що ти робиш насправді</li><li><b>Посадова</b>мета, 5 головних обовʼязків, задачі; твої «Звертайся з» зʼявляться для всіх</li></ol>
    <button type="button" class="main-btn" data-go="den">До «Дня»</button></div>`);
}
function renderAnswers() {
  const s = survey;
  const who = s.person ? s.person.name : (boot && boot.me.name);
  render(`<div class="narrow"><div class="date">${s.done_at ? `заповнено ${dmy(s.done_at)}` : `заповнено ${s.progress.answered} з ${s.progress.total}`}</div>
    <h1 class="hello">Анкета: ${esc(who || "")}</h1>
    ${s.reviewed_at ? `<div class="card"><div class="lab">Переглянуто ${dmy(s.reviewed_at)}</div>${s.review_note ? `<p>${esc(s.review_note)}</p>` : ""}</div>` : ""}
    ${s.blocks.map((b, bi) => `<div class="sect"><h2>${bi + 1}. ${esc(b.title)}</h2></div><div class="card answers">${b.questions.map((q) => { const v = s.answers[q.key]; return `<div class="ans"><b>${esc(q.text)}</b><p>${Array.isArray(v) ? v.map((x) => "• " + esc(x)).join("<br>") || "—" : esc(v || "—").replace(/\n/g, "<br>")}</p></div>`; }).join("")}</div>`).join("")}
    ${s.can_review ? `<div class="card"><label class="lab" for="revNote">Коментар людині (необовʼязково)</label><textarea class="inp" id="revNote" rows="3">${esc(s.review_note || "")}</textarea><button type="button" class="dark-btn wide" data-review="${s.person.id}">${s.reviewed_at ? "Оновити коментар" : "Переглянуто"}</button></div>` : ""}
    ${!s.view && !s.done_at ? `<button type="button" class="main-btn" data-sblock="0">Продовжити заповнення</button>` : ""}</div>`);
}

// ---------- Кабінет СЕО ----------
SCREENS.ceo = async function loadCeo() {
  loading(400);
  try {
    const o = await call("ceo", { period: ceoPeriod });
    if (!here("ceo")) return;
    const max = Math.max(1, ...o.weeks.map((w) => w.n));
    const lmax = Math.max(8, ...o.load.map((l) => l.n));
    const tile = (label, value, sub, cls = "") => `<div class="stat ${cls}"><span>${label}</span><b>${value}</b>${sub ? `<small class="sub">${sub}</small>` : ""}</div>`;
    const oldest = o.decisions.length ? ago(o.decisions[0].deadline || new Date().toISOString()) : "";
    render(`
      <div class="date">${boot && (boot.me.role === "ceo" || boot.me.admin) ? "Кабінет СЕО" : "Мій відділ"}</div>
      <h1 class="hello">${esc(o.title)}</h1>
      <div class="seg narrow" role="tablist"><button type="button" role="tab" aria-selected="${ceoPeriod === "week"}" data-cp="week">Тиждень</button><button type="button" role="tab" aria-selected="${ceoPeriod === "month"}" data-cp="month">Місяць</button></div>
      <div class="stats four">
        ${tile("Вчасно", pct(o.on_time), "за період")}
        ${tile("Задач у роботі", o.in_work, `${o.people} ${plural(o.people, "людина", "людини", "людей")}`)}
        ${tile("Прострочено", o.late, "зараз", o.late ? "bad" : "")}
        ${tile("Чекає твого рішення", o.decisions.length, o.decisions.length ? "натисни нижче" : "нічого", o.decisions.length ? "pink" : "")}
      </div>
      <div class="grid2 ceo">
        <div>
          <div class="sect"><h2>Відділи</h2><span>натисни, щоб відкрити</span></div>
          ${o.depts.length ? `<div class="table" role="table"><div class="tr th" role="row"><span>Відділ</span><span>Люди</span><span>Вчасно</span><span>Простр.</span><span>Перев.</span></div>
            ${o.depts.map((d) => `<button type="button" class="tr" role="row" data-go="dept/${d.id}"><span class="dn"><span class="dotc c-${esc(d.color)}"></span>${esc(d.name)}</span><span>${d.people}</span><span>${pct(d.on_time)}</span><span class="${d.late ? "late" : ""}">${d.late}</span><span>${d.review}</span></button>`).join("")}</div>`
            : `<div class="calm"><i>${ICON.team}</i><div>Відділів ще немає. Додай їх у «Люди і доступ».</div></div>`}
          <div class="sect"><h2>Чекає твого рішення</h2><span>${o.decisions.length}</span></div>
          ${o.decisions.length ? `<div class="list">${o.decisions.map((t) => `<div class="dec"><button type="button" class="nbody" data-go="task/${t.id}"><div class="t">${esc(t.title)}</div><div class="s">${esc(t.doer_name)}${t.done_when ? ` · ${esc(t.done_when)}` : ""}</div></button>
              <div class="two-btn sm"><button type="button" class="ghost-btn" data-go="task/${t.id}">Питання</button><button type="button" class="dark-btn" data-act="accept" data-id="${t.id}">Погодити</button></div></div>`).join("")}</div>`
            : `<div class="calm"><i>${ICON.ok}</i><div>Нічого не чекає. Тут зʼявляються задачі, які здали тобі на перевірку або рішення.</div></div>`}
          <div class="chart"><div class="hd">Закрито задач по тижнях<span>${o.depts.length > 1 ? "уся компанія" : ""}</span></div>
            <div class="bars">${o.weeks.map((w, i) => `<div class="bar${i === o.weeks.length - 1 ? " now" : ""}"><b>${w.n}</b><div class="col" style="height:100%"><div style="height:${(w.n / max) * 100}%"></div></div><span>${w.label}</span></div>`).join("")}</div></div>
        </div>
        <div>
          <div class="sect"><h2>Навантаження</h2><span>рожеве = понад 8 відкритих</span></div>
          <div class="card load">${o.load.map((l) => `<button type="button" class="lrow" data-go="person/${l.id}"><span class="ln"><b>${esc(l.name)}</b><small>${esc(l.dept)}</small></span><span class="lbar"><i class="${l.n > 8 ? "over" : ""}" style="width:${(l.n / lmax) * 100}%"></i><em style="left:${(8 / lmax) * 100}%"></em></span><b class="lv">${l.n}</b></button>`).join("") || '<p class="s">Немає людей.</p>'}</div>
          <div class="sect"><h2>Горить понад 2 дні</h2><span>${o.burning.length}</span></div>
          ${o.burning.length ? `<div class="list">${o.burning.map((t) => `<button type="button" class="drow" data-go="task/${t.id}"><div><div class="t">${esc(t.title)}</div><div class="s">${esc(t.doer_name)}</div></div><span class="pill late">${t.days} ${plural(t.days, "день", "дні", "днів")}</span></button>`).join("")}</div>`
            : `<div class="calm"><i>${ICON.ok}</i><div>Нічого не горить довше 2 днів. Менше 2 днів — справа керівника відділу.</div></div>`}
        </div>
      </div>`);
    void oldest;
  } catch (e) { if (here("ceo")) showError(e, "Кабінет не завантажився", loadCeo); }
};

// ---------- Люди і доступ (адмін) ----------
let admin = null;
let adminOpen = null;
SCREENS.admin = async function loadAdmin() {
  if (!admin) loading(300);
  try { admin = await call("admin_people"); renderAdmin(); } catch (e) { if (here("admin")) showError(e, "Список людей не завантажився", loadAdmin); }
};
const ROLE = { staff: "працівник", head: "керівник відділу", ceo: "СЕО" };
const STAT = { pending: "чекає доступу", active: "", blocked: "доступ закрито", new: "ще не назвався" };
function renderAdmin() {
  if (!here("admin")) return;
  const a = admin;
  const deptName = (id) => (a.depts.find((d) => d.id === id) || {}).name || "без відділу";
  const order = { pending: 0, active: 1, new: 2, blocked: 3 };
  const people = a.people.slice().sort((x, y) => order[x.status] - order[y.status] || x.name.localeCompare(y.name, "uk"));
  const editor = (p) => `<form class="sheet" data-admin="${p.tg_id}">
      <div class="two"><div class="field"><label>Імʼя</label><input class="inp" name="name" maxlength="60" value="${esc(p.name)}"></div>
      <div class="field"><label>Посада</label><input class="inp" name="position" maxlength="80" value="${esc(p.position)}"></div></div>
      <div class="two"><div class="field"><label>Відділ</label><select class="inp" name="dept_id"><option value="">без відділу</option>${a.depts.map((d) => `<option value="${d.id}" ${d.id === p.dept_id ? "selected" : ""}>${esc(d.name)}</option>`).join("")}</select></div>
      <div class="field"><label>Звітує</label><select class="inp" name="manager_id"><option value="">нікому</option>${a.people.filter((x) => x.status === "active" && x.tg_id !== p.tg_id).map((x) => `<option value="${x.tg_id}" ${x.tg_id === p.manager_id ? "selected" : ""}>${esc(x.name)}</option>`).join("")}</select></div></div>
      <div class="field"><label>Роль</label><select class="inp" name="role">${Object.entries(ROLE).map(([k, v]) => `<option value="${k}" ${k === p.role ? "selected" : ""}>${v}</option>`).join("")}</select></div>
      <div class="field"><label>Звертайся з (одне в рядок)</label><textarea class="inp" name="ask_me" rows="3">${esc(p.ask_me)}</textarea></div>
      <div class="field"><label>Не до мене (одне в рядок, напр. «Макети → дизайн»)</label><textarea class="inp" name="not_me" rows="2">${esc(p.not_me)}</textarea></div>
      <div class="two-btn">${p.status === "active" && p.tg_id !== boot.me.id ? `<button type="button" class="ghost-btn" data-block="${p.tg_id}">Закрити доступ</button>` : ""}${p.status === "blocked" ? `<button type="button" class="ghost-btn" data-unblock="${p.tg_id}">Повернути доступ</button>` : ""}<button type="submit" class="dark-btn">Зберегти</button></div></form>`;
  render(`<h1 class="hello">Люди і доступ</h1>
    <div class="grid2">
      <div>
        <div class="sect"><h2>Люди</h2><span>${people.filter((p) => p.status === "active").length} з доступом</span></div>
        <div class="list">${people.map((p) => `<div class="arow"><button type="button" class="drow" data-aopen="${p.tg_id}">${avatar(p.name, p.tg_id, "av sm")}<div><div class="t">${esc(p.name || "Без імені")}${p.is_admin ? ' <span class="you">· адмін</span>' : ""}</div><div class="s">${esc(p.position || "")}${p.status === "active" ? ` · ${esc(deptName(p.dept_id))}${p.role !== "staff" ? ` · ${ROLE[p.role]}` : ""}` : ""}</div></div>
            ${p.status === "pending" ? `<span class="two-btn sm"><button type="button" class="dark-btn" data-approve="${p.tg_id}">Пустити</button><button type="button" class="ghost-btn" data-block="${p.tg_id}">Ні</button></span>` : STAT[p.status] ? pill("moved", STAT[p.status]) : ICON.chev}</button>
            ${adminOpen === p.tg_id && p.status !== "pending" ? editor(p) : ""}</div>`).join("")}</div>
      </div>
      <div>
        <div class="sect"><h2>Відділи</h2><span>${a.depts.length}</span></div>
        <div class="list">${a.depts.map((d) => `<div class="arow"><button type="button" class="drow" data-dopen="${d.id}"><span class="dotc c-${esc(d.color)}"></span><div><div class="t">${esc(d.name)}</div><div class="s">${((n) => `${n} ${plural(n, "людина", "людини", "людей")}`)(a.people.filter((p) => p.dept_id === d.id && p.status === "active").length)}${d.head_id ? ` · керівник ${esc((a.people.find((p) => p.tg_id === d.head_id) || {}).name || "")}` : ""}</div></div>${ICON.chev}</button>
          ${adminOpen === "d" + d.id ? deptEditor(d) : ""}</div>`).join("")}
          <div class="arow">${adminOpen === "dnew" ? deptEditor({ id: "", name: "", about: "", color: COLORS[a.depts.length % COLORS.length], head_id: null }) : `<button type="button" class="add-inline" data-dopen="new"><i>${ICON.plusS}</i>Додати відділ</button>`}</div></div>
        <p class="note">Нові люди пишуть боту /start і зʼявляються тут зі статусом «чекає доступу». Відділ, керівника і «Звертайся з» видно всім у «Структурі».</p>
      </div>
    </div>`);
}
function deptEditor(d) {
  const a = admin;
  return `<form class="sheet" data-dept="${esc(d.id)}">
    <div class="field"><label>Назва</label><input class="inp" name="name" maxlength="60" value="${esc(d.name)}"></div>
    <div class="field"><label>Навіщо відділ (один рядок)</label><input class="inp" name="about" maxlength="300" value="${esc(d.about)}"></div>
    <div class="two"><div class="field"><label>Керівник</label><select class="inp" name="head_id"><option value="">—</option>${a.people.filter((x) => x.status === "active").map((x) => `<option value="${x.tg_id}" ${x.tg_id === d.head_id ? "selected" : ""}>${esc(x.name)}</option>`).join("")}</select></div>
    <div class="field"><span class="lab">Колір</span><div class="row colors">${COLORS.map((c) => `<label class="sw c-${c}"><input type="radio" name="color" value="${c}" ${c === d.color ? "checked" : ""}><span class="sr">${c}</span></label>`).join("")}</div></div></div>
    <div class="two-btn">${d.id ? `<button type="button" class="ghost-btn" data-ddel="${d.id}">Видалити</button>` : ""}<button type="submit" class="dark-btn">Зберегти</button></div></form>`;
}
async function adminSave(action, body, okText) {
  try { admin = await call(action, body); team = null; await refreshBoot(); adminOpen = null; renderAdmin(); toast(okText); } catch (e) { toast(why(e)); }
}

// ---------- events ----------
document.addEventListener("click", (ev) => {
  const t = ev.target;
  const g = t.closest("[data-go]");
  if (g && !t.closest("[data-act],[data-toggle],[data-approve],[data-block]")) { ev.preventDefault(); go(g.dataset.go); return; }
  const f = t.closest("[data-f]");
  if (f) { filter = f.dataset.f; renderDay(); return; }
  const tog = t.closest("[data-toggle]");
  if (tog) { toggle(Number(tog.dataset.toggle), tog.dataset.done === "1", tog); return; }
  const a = t.closest("[data-act]");
  if (a) { a.disabled = true; Promise.resolve(onTaskAct(a)).finally(() => { a.disabled = false; }); return; }
  if (t.closest("[data-close]")) { sheet(""); return; }
  const w = t.closest("[data-when]");
  if (w) { const p = w.dataset.p; $(p + "Date").value = ""; document.querySelectorAll(`[data-p="${p}"]`).forEach((b) => b.setAttribute("aria-pressed", b === w)); return; }
  const p = t.closest("[data-period]");
  if (p) { period = p.dataset.period; SCREENS.me(); return; }
  const cp = t.closest("[data-cp]");
  if (cp) { ceoPeriod = cp.dataset.cp; SCREENS.ceo(); return; }
  const tt = t.closest("[data-tt]");
  if (tt) { teamTab = tt.dataset.tt; renderTeam(); return; }
  if (t.closest("#agree")) { t.closest("#agree").disabled = true; SCREENS.rules(true); return; }
  const dr = t.closest("[data-docread]");
  if (dr) { dr.disabled = true; SCREENS.doc(dr.dataset.docread, true); return; }
  const tile = t.closest("[data-text]");
  if (tile) { const texts = JSON.parse($("content").dataset.texts || "{}"); const k = tile.dataset.text; $("textBox").innerHTML = `<div class="card"><div class="lab">${esc(k)}</div><p>${esc(texts[k] || "Текст ще не додано.").replace(/\n/g, "<br>")}</p></div>`; return; }
  if (t.closest("[data-edit-texts]")) {
    const texts = JSON.parse($("content").dataset.texts || "{}");
    $("textBox").innerHTML = `<form class="sheet" id="textsForm">${["Місія", "Бачення", "Цінності"].map((k, i) => `<div class="field"><label for="tx${i}">${k}</label><textarea class="inp" id="tx${i}" rows="3" maxlength="2000">${esc(texts[k] || "")}</textarea></div>`).join("")}<button type="submit" class="dark-btn wide">Зберегти</button></form>`;
    return;
  }
  const note = t.closest("[data-note]");
  if (note) { note.disabled = true; call("note", { period: note.dataset.note, main: $("mainText").value }).then((r) => { $("mainText").value = r.main; toast("Збережено"); }).catch((e) => toast(why(e))).finally(() => { note.disabled = false; }); return; }
  const sb = t.closest("[data-sblock]");
  if (sb) { const bi = Number(sb.dataset.sblock); sq = flatQ().findIndex((q) => q.block === bi); renderQuestion(); return; }
  const sn = t.closest("[data-snav]");
  if (sn) { sn.disabled = true; surveyNav(Number(sn.dataset.snav)); return; }
  const pk = t.closest("[data-pick]");
  if (pk) {
    const on = pk.getAttribute("aria-pressed") === "true";
    const n = document.querySelectorAll(".pick[aria-pressed=true]").length;
    if (!on && n >= 5) { toast("Можна вибрати до 5."); return; }
    pk.setAttribute("aria-pressed", String(!on));
    $("pickN").textContent = document.querySelectorAll(".pick[aria-pressed=true]").length;
    clearTimeout(saveTimer); saveTimer = setTimeout(() => saveAnswer(false), 800);
    return;
  }
  const rv = t.closest("[data-review]");
  if (rv) { rv.disabled = true; call("survey_review", { id: Number(rv.dataset.review), note: $("revNote").value }).then((r) => { survey = { ...survey, ...r, view: true }; renderAnswers(); toast("Позначено: переглянуто"); }).catch((e) => { rv.disabled = false; toast(why(e)); }); return; }
  const ao = t.closest("[data-aopen]");
  if (ao && !t.closest("[data-approve],[data-block]")) { const id = Number(ao.dataset.aopen); adminOpen = adminOpen === id ? null : id; renderAdmin(); return; }
  const dop = t.closest("[data-dopen]");
  if (dop) { const k = dop.dataset.dopen === "new" ? "dnew" : "d" + dop.dataset.dopen; adminOpen = adminOpen === k ? null : k; renderAdmin(); return; }
  const ap = t.closest("[data-approve]");
  if (ap) { ap.disabled = true; adminSave("admin_user", { id: Number(ap.dataset.approve), status: "active" }, "Доступ відкрито, людина отримала повідомлення"); return; }
  const bl = t.closest("[data-block]");
  if (bl) { bl.disabled = true; adminSave("admin_user", { id: Number(bl.dataset.block), status: "blocked" }, "Доступ закрито"); return; }
  const ub = t.closest("[data-unblock]");
  if (ub) { adminSave("admin_user", { id: Number(ub.dataset.unblock), status: "active" }, "Доступ повернуто"); return; }
  const dd = t.closest("[data-ddel]");
  if (dd) { adminSave("admin_dept", { id: Number(dd.dataset.ddel), delete: true }, "Відділ видалено, люди залишились без відділу"); return; }
  const docdel = t.closest("[data-docdel]");
  if (docdel) { call("doc_save", { id: Number(docdel.dataset.docdel), dept_id: Number($("dDept").value) || null, delete: true }).then(() => { toast("Документ видалено"); go("rules"); }).catch((e) => toast(why(e))); }
});
document.addEventListener("change", (ev) => {
  const id = ev.target.id || "";
  if (/Date$/.test(id) && ev.target.value) { const p = id.slice(0, -4); document.querySelectorAll(`[data-p="${p}"]`).forEach((x) => x.setAttribute("aria-pressed", "false")); }
});
document.addEventListener("submit", (ev) => {
  const f = ev.target;
  ev.preventDefault();
  if (f.id === "addForm") return submitAdd(ev);
  if (f.id === "commentForm") return sendComment(ev);
  if (f.dataset.form) return onSheet(f);
  if (f.id === "textsForm") { call("settings_save", { mission: $("tx0").value, vision: $("tx1").value, values: $("tx2").value }).then(() => { toast("Збережено"); SCREENS.rules(); }).catch((e) => toast(why(e))); return; }
  if (f.id === "docForm") {
    const btn = f.querySelector('[type="submit"]'); btn.disabled = true; btn.textContent = "Зберігаю…";
    call("doc_save", { id: f.dataset.id ? Number(f.dataset.id) : undefined, dept_id: Number($("dDept").value) || null, title: $("dTitle").value, body: $("dBody").value })
      .then((d) => { toast("Збережено і розіслано"); go("doc/" + d.id); }).catch((e) => { btn.disabled = false; btn.textContent = "Зберегти і розіслати"; toast(why(e)); });
    return;
  }
  if (f.dataset.admin) {
    const fd = new FormData(f);
    return adminSave("admin_user", { id: Number(f.dataset.admin), name: fd.get("name"), position: fd.get("position"), dept_id: fd.get("dept_id") || null, manager_id: fd.get("manager_id") || null, role: fd.get("role"), ask_me: fd.get("ask_me"), not_me: fd.get("not_me") }, "Збережено");
  }
  if (f.dataset.dept !== undefined) {
    const fd = new FormData(f);
    return adminSave("admin_dept", { id: f.dataset.dept ? Number(f.dataset.dept) : undefined, name: fd.get("name"), about: fd.get("about"), color: fd.get("color"), head_id: fd.get("head_id") || null }, "Відділ збережено");
  }
});
document.addEventListener("input", (ev) => {
  if (ev.target.id === "title" && ev.target.getAttribute("aria-invalid")) { ev.target.removeAttribute("aria-invalid"); $("titleHint").className = "hint"; $("titleHint").textContent = "Одна задача, коротко."; }
  if (ev.target.id === "answer") { clearTimeout(saveTimer); if ($("saved")) $("saved").textContent = "…"; saveTimer = setTimeout(() => saveAnswer(false), 1200); }
});
addEventListener("popstate", () => go(location.hash.slice(1) || "den", false));
addEventListener("offline", () => { $("offline").hidden = false; });
addEventListener("online", () => { $("offline").hidden = true; if (here("den")) SCREENS.den(); });
document.addEventListener("visibilitychange", () => { if (!document.hidden && here("den") && state) SCREENS.den(); });
if (tg) {
  tg.ready(); tg.expand();
  if (tg.onEvent) { tg.onEvent("themeChanged", theme); tg.onEvent("backButtonClicked", () => history.length > 1 ? history.back() : go("den")); }
}

// ---------- demo (opened outside Telegram): made-up data, nothing is saved ----------
function demoData() {
  const now = new Date();
  const at = (h, m, dd = 0) => { const d = new Date(now); d.setDate(d.getDate() + dd); d.setHours(h, m, 0, 0); return d.toISOString(); };
  const T = (id, title, status, extra = {}) => ({ id, title, status, day: plusDays(0), source: "plan", deadline: null, done_at: null, done_when: "", waiting_for: "", late: false, carried: false, doer: 1, doer_name: "Твоє імʼя", creator: 1, creator_name: "Твоє імʼя", reviewer: null, reviewer_name: "", mine: true, from_other: false, ...extra });
  const tasks = [
    T(1, "Звіт за тиждень", "open", { carried: true, deadline: at(23, 59, -1), late: true }),
    T(2, "Банери для доставки", "new", { from_other: true, creator: 2, creator_name: "Колега", deadline: at(15, 0, 1), done_when: "3 банери 1080×1080" }),
    T(3, "Пуш на вихідні", "open", { deadline: at(18, 0) }),
    T(4, "Фото нового кебабу для сайту", "waiting", { waiting_for: "фотограф" }),
    T(5, "Контент-план місяця", "done", { done_at: at(11, 20) }),
    T(6, "Відповісти на відгуки", "done", { done_at: at(10, 5) }),
  ];
  const review = T(7, "Тексти для акції", "review", { mine: false, doer: 3, doer_name: "Колега 2", reviewer: 1 });
  return {
    boot: { me: { id: 1, name: "Твоє імʼя", position: "твоя посада", role: "ceo", admin: true, dept_id: 1 }, cabinet: true,
      people: [{ id: 1, name: "Твоє імʼя", position: "твоя посада", dept_id: 1 }, { id: 2, name: "Колега", position: "посада колеги", dept_id: 1 }, { id: 3, name: "Колега 2", position: "посада колеги", dept_id: 2 }],
      depts: [{ id: 1, name: "Відділ 1", color: "t" }, { id: 2, name: "Відділ 2", color: "p" }], survey: { answered: 0, total: 17, blocks: [], next: 0, done_at: null }, unread_docs: 1, pending: 1, rules_ok: false },
    day: { name: "", position: "", day: plusDays(0), wd: now.getDay(), tasks,
      needs: [{ ...tasks[1], why: "new" }, { ...tasks[0], why: "late" }, { ...review, why: "review" }],
      given: [T(8, "Макет меню", "open", { mine: false, doer: 2, doer_name: "Колега", deadline: at(12, 0, 2) })] },
  };
}
// The same 17 questions as the server (survey.ts), with neutral examples.
const DEMO_SURVEY = [
  ["Посада", [["q1", "Твоя посада, відділ і скільки ти на ній працюєш?", "Базові дані для «Структури».", "Маркетолог, маркетинг, 2 роки"],
    ["q2", "Кому ти підпорядковуєшся і хто підпорядковується тобі?", "Так зʼявляються лінії «хто кому звітує».", "Звітую керівнику маркетингу. Мені: двоє маркетологів"],
    ["q3", "Твій графік і де ти працюєш: офіс, локації, виїзди?", "Видно, хто буває на локаціях і хто на звʼязку у вихідні.", "Пн–пт 10–19, офіс; раз на тиждень обʼїжджаю локації"]]],
  ["Задачі", [["q4", "Перелічи всі задачі, які робиш регулярно, одна в рядок. Біля кожної напиши, як часто: щодня, щотижня чи щомісяця.", "Перелік задач — основа посадової.", "Пуш-сповіщення по містах — щотижня\nЗвіт по пушах — щомісяця"],
    ["q5", "Які 5 задач із цього списку найголовніші для твоєї посади?", "5 головних обовʼязків посади, без перетину з іншими.", "", "pick5"],
    ["q6", "Які задачі бувають лише в певні періоди: свята, сезон, відкриття точок, звітні дати?", "Рідкісні задачі найчастіше забувають.", "Перед відкриттям точки: матеріали і банери за 2 тижні"],
    ["q7", "Які задачі ти робиш, хоча вони, на твою думку, мали б бути в іншої посади?", "Так видно дублі і нічийні задачі.", "Замовляю друк флаєрів, хоча це міг би робити дизайн"],
    ["q8", "Які звіти ти робиш, кому і коли?", "Регулярні звіти стануть задачами з нагадуванням.", "Звіт по пушах керівнику, 1-го числа"],
    ["q9", "Що заважає тобі працювати швидше?", "Перешкоди в процесах, які можна прибрати.", "Довго чекаю погодження макетів"]]],
  ["Відповідальність і рішення", [["q10", "За які задачі відповідаєш ти, а в яких допомагаєш колегам?", "Хто головний, а хто допомагає.", "Відповідаю за пуші. Допомагаю з текстами"],
    ["q11", "З ким ти радишся перед рішенням, а кого лише ставиш до відома?", "Без цього половина чатів «а чому мені не сказали».", "Перед акцією раджусь з керівником, операційного ставлю до відома"],
    ["q12", "Що ти вирішуєш самостійно, а що погоджуєш і з ким?", "Межі рішень посади.", "Тексти пушів сам, бюджет погоджую з керівником"]]],
  ["З ким ти працюєш", [["q13", "Від кого ти отримуєш задачі або інформацію?", "Вхідні потоки між відділами.", "Задачі від керівника, цифри продажів від операційного"],
    ["q14", "Кому ти віддаєш результат своєї роботи?", "Вихідні потоки між відділами.", "Макети — дизайну, правила акцій — адміністраторам"],
    ["q15", "З ким поза офісом ти працюєш напряму: локації, підрядники, партнери, гості?", "Зовнішні контакти посади.", "Сервіси доставки, друкарня"],
    ["q16", "Хто тебе замінює у відпустці і що цій людині треба знати?", "Щоб робота не стояла, коли тебе немає.", "Колега з відділу. Їй треба знати, де лежить пуш-план і контакти партнерів"]]],
  ["Вміння", [["q17", "Які в тебе вміння, навички і таланти, зокрема поза посадою?", "Щоб знати, до кого звернутися з незвичною задачею.", "Фотографую, монтую відео, знаю польську"]]],
].map(([title, qs]) => ({ title, questions: qs.map(([key, text, why, example, kind]) => ({ key, text, why, example, ...(kind ? { kind } : {}) })) }));
function demoSurvey() {
  const sv = (demoCache && demoCache.survey) || { answers: {}, done_at: null };
  const filled = (k) => { const v = sv.answers[k]; return Array.isArray(v) ? v.length > 0 : typeof v === "string" && v.trim().length > 0; };
  const blocks = DEMO_SURVEY.map((b) => ({ title: b.title, total: b.questions.length, done: b.questions.filter((q) => filled(q.key)).length }));
  const total = blocks.reduce((a, b) => a + b.total, 0);
  return { blocks: DEMO_SURVEY, answers: sv.answers, done_at: sv.done_at, reviewed_at: null, review_note: "",
    progress: { answered: blocks.reduce((a, b) => a + b.done, 0), total, blocks, next: blocks.findIndex((b) => b.done < b.total) } };
}
let demoCache = null;
async function demoCall(action, extra) {
  await new Promise((r) => setTimeout(r, 150));
  demoCache = demoCache || demoData();
  const d = demoCache;
  const ro = () => { throw new Error("demo"); };
  switch (action) {
    case "boot": { const r = demoSurvey(); return { ...d.boot, survey: { ...r.progress, done_at: r.done_at } }; }
    case "day": return d.day;
    case "toggle": { const t = d.day.tasks.find((x) => x.id === extra.id); t.status = extra.done ? "done" : "open"; t.done_at = extra.done ? new Date().toISOString() : null; return d.day; }
    case "task": {
      const t = [...d.day.tasks, ...d.day.given, ...d.day.needs].find((x) => x.id === extra.id) || d.day.tasks[0];
      return { task: t, can: { work: t.mine && t.status !== "done", review: t.status === "review", reopen: t.status === "done", edit: true, drop: false },
        events: [{ id: 1, kind: "created", actor_name: t.creator_name, text: "", at: new Date(Date.now() - 864e5).toISOString() }, { id: 2, kind: "comment", actor_name: "Колега", text: "Два готові, третій після обіду", at: new Date(Date.now() - 3600e3).toISOString() }] };
    }
    case "team": return { me: 1, admin: true, people: d.boot.people.map((p) => ({ ...p, me: p.id === 1, role: "staff", head: p.id === 1 })), flows: [{ from: "Відділ 1", to: "Відділ 2", n: 4 }],
      depts: [{ id: 1, name: "Відділ 1", about: "Навіщо цей відділ, одним рядком", color: "t", head_id: 1, head_name: "Твоє імʼя", people: [{ id: 1, name: "Твоє імʼя" }, { id: 2, name: "Колега" }], in_work: 7, on_time: 88 }, { id: 2, name: "Відділ 2", about: "", color: "p", head_id: null, head_name: "", people: [{ id: 3, name: "Колега 2" }], in_work: 3, on_time: 74 }] };
    case "person": return { id: extra.id, name: extra.id === 1 ? "Твоє імʼя" : "Колега", position: "посада", me: extra.id === 1, username: null, dept: { id: 1, name: "Відділ 1" }, boss: null, reports: [], ask_me: ["ідеї для акцій", "тексти постів"], not_me: ["Макети → дизайн"], in_work: 6, from_me: 1, on_time: 92, survey: "started" };
    case "rules": case "rules_ok": return { rules: [["Кожна задача має одного головного.", "Двоє можуть робити, відповідає один."], ["Задача без дедлайну не задача.", "Ставиш іншому: вказуєш, до коли і що здати."]], ok_at: action === "rules_ok" ? new Date().toISOString() : null, mission: "", vision: "", values: "", can_edit: false, can_docs: [], fresh: [{ id: 1, title: "Як подати запит на макет", dept: "Відділ 2", updated_at: new Date().toISOString(), read: false }], docs: [{ id: 1, title: "Як подати запит на макет", dept: "Відділ 2", updated_at: new Date().toISOString(), read: false }], depts: [] };
    case "doc": case "doc_read": return { id: 1, title: "Як подати запит на макет", body: "1. Опиши, що треба.\n2. Дедлайн і розміри.", dept: "Відділ 2", updated_at: new Date().toISOString(), read_at: action === "doc_read" ? new Date().toISOString() : null, can_edit: false, who: null };
    case "me": {
      const wd = (new Date().getDay() + 6) % 7;
      const week = extra.period !== "month";
      const bars = week ? ["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Нд"].map((label, i) => ({ label, n: i <= wd ? [4, 5, 4, 3, 2, 0, 0][i] : 0, of: i <= wd ? [5, 5, 6, 4, 3, 0, 0][i] : 0, now: i === wd, future: i > wd })) : ["1–7", "8–14", "15–21", "22–28", "29–31"].map((label, i) => ({ label, n: [14, 16, 12, 9, 0][i], of: [18, 19, 15, 12, 0][i], now: i === 3, future: i > 3 }));
      const days = week ? 7 : 31;
      const from = week ? plusDays(-wd) : plusDays(1 - new Date().getDate());
      const cal = Array.from({ length: days }, (_, i) => { const dd = new Date(from + "T12:00:00"); dd.setDate(dd.getDate() + i); const s = iso(dd); return { day: s, state: s > plusDays(0) ? "future" : dd.getDay() % 6 === 0 ? "off" : i % 5 === 3 ? "no" : "yes" }; });
      return { name: "Твоє імʼя", position: "твоя посада", dept: "Відділ 1", period: week ? "week" : "month", from, to: cal[cal.length - 1].day, key: "demo", closed: bars.reduce((a, b) => a + b.n, 0), total: bars.reduce((a, b) => a + b.of, 0), on_time: 86, late: 1, carried: 2, gave: 3, reports: cal.filter((c) => c.state === "yes").length, work_days: cal.filter((c) => c.state === "yes" || c.state === "no").length, bars, calendar: cal, main: "",
        last_week: { from: plusDays(-wd - 7), to: plusDays(-wd - 1), key: "demo", closed: 22, total: 26, on_time: 85, carried: 2, late: [{ id: 1, title: "Звіт по пушах", deadline: new Date(Date.now() - 864e5).toISOString() }], open: [{ id: 4, title: "Фото нового кебабу", status: "waiting" }], by_day: [5, 4, 3, 5, 4, 1].map((n, i) => ({ label: ["Пн", "Вт", "Ср", "Чт", "Пт", "Сб"][i], n })), main: "" },
        survey: demoSurvey().progress, survey_done: demoSurvey().done_at };
    }
    case "survey": return demoSurvey();
    case "survey_save": {
      const sv = d.survey || (d.survey = { answers: {}, done_at: null });
      Object.assign(sv.answers, extra.answers || {});
      const r = demoSurvey();
      if (extra.done) { if (r.progress.answered < r.progress.total) throw new Error("survey_left"); sv.done_at = new Date().toISOString(); }
      d.boot.survey = { ...r.progress, done_at: sv.done_at };
      return demoSurvey();
    }
    case "ceo": return { period: "week", title: "Огляд компанії", on_time: 81, in_work: 64, people: 14, late: 9, decisions: [review], weeks: [78, 85, 81, 92, 96, 70].map((n, i) => ({ label: `${i * 7 + 1}.12`, n })), depts: [{ id: 1, name: "Відділ 1", color: "t", people: 4, on_time: 88, late: 2, review: 3 }, { id: 2, name: "Відділ 2", color: "p", people: 2, on_time: 74, late: 3, review: 1 }], load: [{ id: 2, name: "Колега", dept: "Відділ 1", n: 11 }, { id: 1, name: "Твоє імʼя", dept: "Відділ 1", n: 6 }, { id: 3, name: "Колега 2", dept: "Відділ 2", n: 4 }], burning: [{ ...d.day.tasks[0], days: 3 }] };
    case "admin_people": return { people: [{ tg_id: 1, name: "Твоє імʼя", position: "твоя посада", status: "active", is_admin: true, dept_id: 1, manager_id: null, role: "ceo", ask_me: "", not_me: "" }, { tg_id: 4, name: "Новий колега", position: "посада", status: "pending", is_admin: false, dept_id: null, manager_id: null, role: "staff", ask_me: "", not_me: "" }], depts: [{ id: 1, name: "Відділ 1", about: "", color: "t", head_id: 1 }] };
    default: return ro();
  }
}

// ---------- start ----------
theme();
(async () => {
  try { boot = await call("boot"); } catch (_) { boot = null; }
  go(location.hash.slice(1) || "den", false);
})();
