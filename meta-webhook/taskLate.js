// «Zadacha kechikdi — vazifalar foizi tushdi» (2026-12-04, the owner: «nega
// vazifalar pastga tushganini aniq ko'rib turaylik … bu sababdan vazifalar
// foizi tushdi deb bot xabar ham bersin manga va managerga o'sha zahoti»).
//
// Every minute it looks for a task that has just become late:
//   open      — 30 minutes past its time and still open;
//   moved     — put off to a later day once its day had come (`missed`);
//   late_done — done after its time (when no message went out before).
// The seller gets the task, the month's task % before → after, whether the
// collect bonus is locked and how many on-time tasks bring it back (with the
// reminder buttons of leadTaskBot.js); the owner (admins) gets a line with
// the same %. Each task once (`late_alerted`), 08:00–21:00, events of the
// last 20 minutes only — a restart never sends old ones.
// TASK_LATE_ALERTS=off turns it off (leadTaskBot's own «muddati o'tdi» comes
// back then).
const BT = require("./botTasks");

const TZ = 5 * 3600e3;
const MIN = 60e3;
const LATE_AFTER = 30 * MIN;
const WINDOW = 20 * MIN;
const GRACE = 60e3;
const OPEN_FROM = 8;
const OPEN_TO = 21;
const SITE = process.env.SITE_URL || "https://printvodiy.uz";

const dayOf = (ms) => new Date(ms + TZ).toISOString().slice(0, 10);
const hmOf = (ms) => new Date(ms + TZ).toISOString().slice(11, 16);
const hasTime = (t) => /^\d{2}:\d{2}$/.test(String(t.due_time || ""));
const dueAt = (t) => Date.parse(`${t.due_date}T${hasTime(t) ? t.due_time : "23:59"}:00+05:00`);
const key = (e) => String(e || "").trim().toLowerCase();
const closedByLead = (t) => /^(Lid yo'qotildi|Bekor)/.test(String(t.result || ""));
const on = () => process.env.TASK_LATE_ALERTS !== "off";

// The tasks that turned late in the last 20 minutes and were not announced.
function lateEvents({ open = [], done = [], moved = [] }, now) {
  const fresh = (ms) => Number.isFinite(ms) && ms <= now && now - ms <= WINDOW;
  const seen = new Set();
  const out = [];
  const add = (task, kind, at) => {
    if (seen.has(task.id)) return;
    seen.add(task.id);
    out.push({ task, kind, at });
  };
  const ok = (t) => t && t.assigned_to_email && t.due_date && !t.cancelled && !t.late_alerted;
  for (const t of moved) if (ok(t) && t.missed) { const at = Date.parse(t.missed_at || ""); if (fresh(at)) add(t, "moved", at); }
  for (const t of open) if (ok(t) && t.status === "open" && hasTime(t)) { const at = dueAt(t) + LATE_AFTER; if (fresh(at)) add(t, "open", at); }
  for (const t of done) {
    if (!ok(t) || t.status !== "done" || t.missed || closedByLead(t)) continue;
    const c = Date.parse(t.completed_at || "");
    if (fresh(c) && c > dueAt(t) + GRACE) add(t, "late_done", c);
  }
  return out;
}

const round1 = (x) => Math.round(x * 10) / 10;
const pctText = (x) => (x === null || x === undefined ? "—" : `${String(round1(x)).replace(".", ",")}%`);

// The month's task % before this task counted and after; how many on-time
// tasks in a row bring it back to the threshold.
function impact(stats, threshold) {
  const due = Number(stats && stats.due) || 0;
  const on = Number(stats && stats.on_time) || 0;
  const after = due ? (on / due) * 100 : null;
  const before = due > 1 ? (on / (due - 1)) * 100 : null;
  const need = after !== null && after < threshold ? Math.ceil((threshold * due - 100 * on) / (100 - threshold)) : 0;
  return { before, after, need, late: Number(stats && stats.late) || 0 };
}

const spanText = (min) => (min < 60 ? `${min} daq` : min < 24 * 60 ? `${Math.floor(min / 60)} soat${min % 60 ? ` ${min % 60} daq` : ""}` : `${Math.floor(min / 1440)} kun`);
const money = (n) => Math.round(Number(n) || 0).toLocaleString("ru-RU").replace(/ /g, " ");

// What happened to the task, in one line.
function whatLine(ev, now, label) {
  const t = ev.task;
  const dueDay = t.due_date === dayOf(now) ? "bugun" : t.due_date;
  if (ev.kind === "moved") return `${label} — kuni kelgach ${t.due_date}${hasTime(t) ? ` ${t.due_time}` : ""} ga surildi`;
  if (ev.kind === "late_done") return `${label} — muddat ${dueDay} ${t.due_time}, ${hmOf(ev.at)} da bajarildi (${spanText(Math.round((ev.at - dueAt(t)) / MIN))} kech)`;
  return `${label} — muddat ${dueDay} ${t.due_time}, ${spanText(Math.round((now - dueAt(t)) / MIN))} o'tdi`;
}

// The seller's message and the owner's line. `bonus` null = unknown.
function texts(ev, { lead, label, im, threshold, bonus, free, todayLate, name }, now) {
  const leadLine = lead ? [lead.lead_number, lead.brand || lead.full_name ? `«${lead.brand || lead.full_name}»` : ""].filter(Boolean).join(" ") : "Lid";
  const link = `🔗 ${SITE}/leads/${ev.task.lead_id}`;
  const crossed = im.before !== null && im.before >= threshold && im.after < threshold;
  const pctLine = im.after === null ? "" : `📉 Vazifalar: ${im.before === null ? "" : `${pctText(im.before)} → `}${pctText(im.after)} (chegara ${threshold}%)`;
  const seller = free
    ? [`🔴 Zadacha kechikdi`, leadLine, whatLine(ev, now, label), `ℹ️ Bu oy vazifalar sharti istisno — bonusga ta'sir qilmaydi`, link]
    : [
        im.after !== null && im.after < threshold ? `🔴 Zadacha kechikdi — vazifalar foizi tushdi` : `🔴 Zadacha kechikdi`,
        leadLine,
        whatLine(ev, now, label),
        "",
        pctLine,
        im.after !== null && im.after < threshold && bonus ? (crossed ? `🔒 Kirim bonusi ${money(bonus)} so'm qulflandi` : `🔒 Kirim bonusi ${money(bonus)} so'm hozircha qulf`) : "",
        im.need > 0 ? `🎯 ${threshold}% ga qaytish uchun: keyingi ${im.need} ta zadachani vaqtida bajaring` : "",
        link,
      ];
  const owner = [
    `🔴 ${name} — zadacha kechikdi`,
    `${leadLine} · ${whatLine(ev, now, label)}`,
    free ? `ℹ️ Bu oy vazifalar sharti istisno` : im.after === null ? "" : `📉 Vazifalar: ${im.before === null ? "" : `${pctText(im.before)} → `}${pctText(im.after)}${crossed ? ` — ${threshold}% dan pastga tushdi` : ` (chegara ${threshold}%)`}`,
    `Bu oy kechikkan: ${im.late} ta (bugun ${todayLate} ta)`,
    link,
  ];
  return { seller: seller.filter((x, i) => x !== "" || i === 3).join("\n").replace(/\n\n\n+/g, "\n\n"), owner: owner.filter(Boolean).join("\n") };
}

const create = (db, { telegram = null } = {}) => {
  const active = (s) => s && s.active !== false && s.is_active !== false;

  // The seller's month in numbers (the same rules as the KPI card).
  const sellerStats = async (email, month, now) => {
    const { computeErpTasks } = require("./erpTasks");
    const tasks = (await db.collection("lead_tasks").where("assigned_to_email", "==", email).get()).docs.map((d) => ({ id: d.id, ...d.data() }));
    const ids = [...new Set(tasks.map((t) => String(t.lead_id || "")).filter(Boolean))];
    const leads = [];
    for (let i = 0; i < ids.length; i += 300) {
      const docs = await db.getAll(...ids.slice(i, i + 300).map((id) => db.collection("leads").doc(id)));
      for (const d of docs) if (d.exists) leads.push({ id: d.id, ...d.data() });
    }
    return computeErpTasks(month, { tasks, leads, now }).get(email) || null;
  };

  // Settings for the bonus line: threshold, the month's exemption, the
  // collect bonus the seller would lose.
  const kpiFor = async (s, month) => {
    const set = (await db.collection("kpi_settings").doc("sales").get()).data() || {};
    const threshold = Number(set.threshold) || 80;
    const free = (Array.isArray(set.task_free_months) ? set.task_free_months : ["2026-11"]).includes(month);
    let bonus = null;
    const mid = s && s.report_manager_id;
    if (mid) {
      const [sales, mgr, mon] = await Promise.all([
        db.collection("kpi_sales").doc(`${month}_${mid}`).get(),
        db.collection("managers").doc(mid).get(),
        db.collection("kpi_months").doc(`${month}_${mid}`).get(),
      ]);
      const pick = (...v) => v.map(Number).find((x) => Number.isFinite(x) && x > 0);
      const rate = pick(mon.exists && mon.data().collect_rate, mgr.exists && mgr.data().collect_rate, set.collect_rate) || 2;
      const collected = sales.exists ? Number(sales.data().collected) || 0 : 0;
      bonus = Math.round((collected * rate) / 100);
    }
    return { threshold, free, bonus };
  };

  const tick = async (now = Date.now()) => {
    if (!on() || !telegram) return 0;
    const h = new Date(now + TZ).getUTCHours();
    if (h < OPEN_FROM || h >= OPEN_TO) return 0;
    const since = new Date(now - WINDOW).toISOString();
    const [open, done, moved] = await Promise.all([
      // Only today's open tasks: a task turns late 30 minutes after its time.
      db.collection("lead_tasks").where("due_date", "==", dayOf(now)).where("status", "==", "open").get(),
      db.collection("lead_tasks").where("completed_at", ">=", since).get(),
      db.collection("lead_tasks").where("missed_at", ">=", since).get(),
    ]);
    const rows = (snap) => snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    const events = lateEvents({ open: rows(open), done: rows(done), moved: rows(moved) }, now);
    if (!events.length) return 0;
    const staff = new Map((await db.collection("staff").get()).docs.map((d) => [key(d.id), { email: key(d.id), ...d.data() }]));
    const admins = [...staff.values()].filter((s) => s.role === "admin" && !s.report_manager_id && s.telegram_chat_id && active(s));
    const { typeInfo, buttons } = require("./leadTaskBot");
    let sent = 0;
    for (const ev of events) {
      const t = ev.task;
      const email = key(t.assigned_to_email);
      // Marked first: a failure or restart never repeats it.
      await db.collection("lead_tasks").doc(t.id).update({ late_alerted: new Date(now).toISOString(), late_kind: ev.kind });
      const lead = (await db.collection("leads").doc(String(t.lead_id)).get()).data() || null;
      if (lead && lead.status === "lost") continue;
      const s = staff.get(email);
      const month = t.missed || String(t.due_date).slice(0, 7);
      const stats = await sellerStats(email, month, now);
      const kpi = await kpiFor(s, month);
      const im = impact(stats, kpi.threshold);
      const today = dayOf(now);
      const todayLate = (stats && stats.late_list ? stats.late_list : []).filter((r) => dayOf(Date.parse(r.at)) === today).length;
      const [icon, name] = typeInfo(t.type);
      const msg = texts(ev, { lead, label: `${icon} ${name}`, im, threshold: kpi.threshold, bonus: kpi.bonus, free: kpi.free, todayLate, name: (s && s.full_name) || email }, now);
      const leadUrl = `${SITE}/leads/${t.lead_id}`;
      if (s && active(s) && s.telegram_chat_id && (BT.wants(s, "tasks") || BT.wants(s, "amo"))) {
        const kb = ev.kind === "open" ? { inline_keyboard: [...buttons(t.id).inline_keyboard, [{ text: "Lidni ochish", url: leadUrl }]] } : { inline_keyboard: [[{ text: "Lidni ochish", url: leadUrl }]] };
        await telegram("sendMessage", { chat_id: Number(s.telegram_chat_id), text: msg.seller, reply_markup: kb, link_preview_options: { is_disabled: true } }).catch((e) => console.error("late alert (seller) failed", e.message));
      }
      for (const a of admins) {
        if (a.email === email) continue;
        await telegram("sendMessage", { chat_id: Number(a.telegram_chat_id), text: msg.owner, reply_markup: { inline_keyboard: [[{ text: "Lidni ochish", url: leadUrl }, { text: "KPI'ni ochish", url: `${SITE}/kpi` }]] }, link_preview_options: { is_disabled: true } }).catch((e) => console.error("late alert (owner) failed", e.message));
      }
      sent++;
    }
    return sent;
  };

  let timer = null;
  const start = () => {
    if (timer || !telegram) return;
    timer = setInterval(() => tick().catch((e) => console.error("Late alerts failed:", e.message)), 60e3);
  };
  return { tick, start };
};

module.exports = { create, lateEvents, impact, texts, whatLine, on };
