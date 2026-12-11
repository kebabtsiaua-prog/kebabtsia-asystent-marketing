// Telegram webhook for the personal assistant bot (stage 1: conversation, reminders, memory).
// GET ?setup=1 (deploy workflow) points the webhook at this function; GET ?tick=1 (pg_cron, every minute) sends what is due.
import Anthropic from "npm:@anthropic-ai/sdk@0.133.0";
import { activeLocations, b64, db, esc } from "../_shared/common.ts";
import { openReminders, type Reminder, reminderLine, scheduleNext } from "../_shared/reminders.ts";
import { send, sendDocument, tg, tgFile, token, webhookSecret } from "../_shared/telegram.ts";
import { FALLBACK_PROMPT } from "./prompt.ts";
import { DAYS, fmt, fromKyiv, kyiv, kyivDay, parseWhen, two } from "../_shared/time.ts";
import { dueNag, markSent, movePush, nextDay, pullSheet, type Push } from "../_shared/push.ts";
import { serviceAccount } from "../_shared/sheets.ts";
import { type Trello, trelloSummary } from "../_shared/trello.ts";
import { vidgukySummary } from "../_shared/vidguky.ts";
import { oplatyTick, onGroupCallback, onGroupMessage } from "../_shared/oplaty.ts";
import { getPdr, markSentNote, pdrDue, savePdr, type Step, STEPS, tickStep } from "../_shared/pdr.ts";

const HOUR = 3600_000;
// Not an env secret: the «Відгуки» bot on the same server already has its own APP_URL, and secrets are shared there.
const APP_URL = "https://kebabtsiaua-prog.github.io/kebabtsia-asystent-marketing/";
const openApp = [{ text: "Відкрити апку", web_app: { url: APP_URL } }];
const MAX_NAGS = 3;
const HISTORY = 16;

// ---------- Data ----------

type Person = { tg_id: number; name: string; role: string };

async function person(id: number): Promise<Person | null> {
  const { data } = await db.from("as_people").select("*").eq("tg_id", id).maybeSingle();
  return data as Person | null;
}

// The very first person to press /start owns the bot; nobody else gets in at stage 1.
// deno-lint-ignore no-explicit-any
async function claimOwner(from: any): Promise<Person | null> {
  const { count } = await db.from("as_people").select("tg_id", { count: "exact", head: true });
  if (count !== 0) return null;
  const name = [from.first_name, from.last_name].filter(Boolean).join(" ") || from.username || "Власник";
  const { data } = await db.from("as_people").insert({ tg_id: from.id, name, role: "owner" }).select().single();
  return data as Person | null;
}

async function kvGet<T>(key: string): Promise<T | null> {
  const { data } = await db.from("as_kv").select("value").eq("key", key).maybeSingle();
  return (data?.value as T) ?? null;
}
async function kvSet(key: string, value: unknown) {
  await db.from("as_kv").upsert({ key, value, updated_at: new Date().toISOString() });
}




// ---------- The brain ----------

async function system(tgId: number) {
  const locs = await activeLocations();
  const { data: mem } = await db.from("as_memory").select("topic,fact").order("topic");
  const now = new Date();
  const p = kyiv(now);
  const open = await openReminders(tgId);
  const month = `${p.y}-${two(p.m)}-01`;
  const { data: closed } = await db.from("as_reminders").select("status").eq("tg_id", tgId).gte("closed_at", fromKyiv(p.y, p.m, 1, 0, 0).toISOString());
  const done = (closed ?? []).filter((r) => r.status === "done").length;
  const missed = (closed ?? []).filter((r) => r.status === "missed").length;
  const { data: missedRows } = await db.from("as_reminders").select("id,text,due_at").eq("tg_id", tgId).eq("status", "missed")
    .gte("closed_at", new Date(now.getTime() - 3 * 24 * HOUR).toISOString()).order("due_at");
  const { data: tasksRow } = await db.from("as_kv").select("value,updated_at").eq("key", "tasks").maybeSingle();
  const tasks = (tasksRow?.value as string | undefined) ?? "";
  const tasksAt = tasksRow ? `оновлено ${fmt(new Date(tasksRow.updated_at))}` : "немає";
  const { data: trelloRow } = await db.from("as_kv").select("value,updated_at").eq("key", "trello").maybeSingle();
  const missedLately = (missedRows ?? []) as Pick<Reminder, "id" | "text" | "due_at">[];
  const data = [
    `Зараз у Києві: ${DAYS[p.wd]}, ${two(p.d)}.${two(p.m)}.${p.y} ${two(p.h)}:${two(p.mi)}.`,
    `Відкриті нагадування (${open.length}):`,
    ...open.map((r) => `- [${r.id}] ${fmt(new Date(r.due_at))} ${r.text}${r.repeat ? ` (${r.repeat})` : ""}${r.status === "sent" ? " — надіслано, чекає «Зроблено»" : ""}`),
    `Пропущені за 3 дні: ${missedLately.map((r) => `[${r.id}] ${fmt(new Date(r.due_at))} ${r.text}`).join("; ") || "немає"}.`,
    `Цього місяця (з ${month}, бот): зроблено ${done}, пропущено ${missed}.`,
    "",
    `Задачі й проєкти (список з проєкту Claude, ${tasksAt}):`,
    tasks || "(ще не надіслані)",
    "",
    trelloSummary((trelloRow?.value as Trello | undefined) ?? null, trelloRow ? `оновлено ${fmt(new Date(trelloRow.updated_at))}` : ""),
    "",
    "Бот «Відгуки» (та сама база, лише читаю; змінювати там нічого не можу):",
    await vidgukySummary(locs),
  ].join("\n");
  // The prompt, locations and memory change rarely and are cached; the data block (time, reminders) goes after them.
  const prompt = (await kvGet<string>("prompt")) ?? FALLBACK_PROMPT;
  const { data: skills } = await db.from("as_kv").select("key,value").like("key", "skill:%").order("key");
  const [stable] = prompt
    .replace("{{ЛОКАЦІЇ}}", locs.map((l) => `- ${l.name}${l.aliases?.length ? ` (також: ${l.aliases.join(", ")})` : ""}`).join("\n") || "(ще не завантажені)")
    .replace("{{СКІЛИ}}", (skills ?? []).map((k) => `--- ${k.key.slice(6)} ---\n${k.value}`).join("\n\n") || "(поки немає)")
    .replace("{{ПАМʼЯТЬ}}", (mem ?? []).map((m) => `- ${m.topic}: ${m.fact}`).join("\n") || "(поки порожньо)")
    .split("{{ДАНІ}}");
  return [
    { type: "text", text: stable, cache_control: { type: "ephemeral" } },
    { type: "text", text: data },
  ];
}

type Content = { type: "text"; text: string } | { type: "image"; source: { type: "base64"; media_type: string; data: string } };

async function think(tgId: number, content: Content[]): Promise<string> {
  const apiKey = Deno.env.get("ANTHROPIC_API_KEY");
  if (!apiKey) return "Мозок ще не підключений: немає ключа ANTHROPIC_API_KEY у Supabase → Edge Functions → Secrets.";
  const { data: past } = await db.from("as_messages").select("role,content").eq("tg_id", tgId).order("id", { ascending: false }).limit(HISTORY);
  // deno-lint-ignore no-explicit-any
  const messages: any[] = (past ?? []).reverse().map((m) => ({ role: m.role, content: m.content }));
  while (messages.length && messages[0].role !== "user") messages.shift();
  messages.push({ role: "user", content });
  try {
    const client = new Anthropic({ apiKey });
    // deno-lint-ignore no-explicit-any
    const params: any = {
      model: "claude-opus-5-5",
      max_tokens: 3000,
      system: await system(tgId),
      messages,
      output_config: { effort: "low" },
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
    };
    const res = await client.beta.messages.create(params);
    if (res.stop_reason === "refusal") return "Не можу з цим допомогти. Спробуй сформулювати інакше.";
    // deno-lint-ignore no-explicit-any
    return res.content.filter((b: any) => b.type === "text").map((b: any) => b.text).join("\n").trim();
  } catch (e) {
    console.error("anthropic", e);
    return "Не вдалося отримати відповідь від мозку (Claude API). Спробуй ще раз за хвилину.";
  }
}

// Service lines at the end of the answer (#нагадати, #запамʼятати, #кнопки) are carried out and hidden.
async function carryOut(tgId: number, answer: string): Promise<{ text: string; keyboard: unknown[][] }> {
  const keep: string[] = [];
  const notes: string[] = [];
  const keyboard: unknown[][] = [];
  for (const line of answer.split("\n")) {
    const m = line.trim().match(/^#(нагадати|закрити|запа[мʼ'’]?ятати|кнопки|crm|нова_тема)\s*:\s*(.*)$/i);
    if (!m) {
      keep.push(line);
      continue;
    }
    const [cmd, args] = [m[1].toLowerCase(), m[2]];
    const parts = args.split("|").map((s) => s.trim());
    if (cmd === "нагадати") {
      const when = parseWhen(parts[0] ?? "");
      const text = parts.slice(2).join(" | ") || parts[1] || "";
      if (!when || !text) {
        notes.push(`Не зрозумів час нагадування «${esc(parts[0] ?? "")}». Напиши, наприклад, «29.10 о 18:00».`);
        continue;
      }
      const { data } = await db.from("as_reminders").insert({ tg_id: tgId, text, due_at: when.due.toISOString(), repeat: when.repeat }).select().single();
      notes.push(`Поставив нагадування: <b>${fmt(when.due)}</b> ${esc(text)}${when.repeat ? ` (${esc(when.repeat)})` : ""}`);
      if (data) keyboard.push([{ text: `✖ Скасувати «${text.slice(0, 24)}»`, callback_data: `x:${data.id}` }]);
    } else if (cmd === "закрити") {
      // «#закрити: 12 | зроблено» or «… | скасувати»: the owner said it in words instead of pressing the button.
      const id = Number(parts[0]);
      const status = /скас/i.test(parts[1] ?? "") ? "cancelled" : "done";
      const { data } = await db.from("as_reminders").update({ status, closed_at: new Date().toISOString() })
        .eq("id", id).eq("tg_id", tgId).in("status", ["pending", "sent", "missed"]).select().maybeSingle();
      const r = data as Reminder | null;
      if (!r) {
        notes.push("Не знайшов такого відкритого нагадування.");
        continue;
      }
      if (r.msg_id) await tg("editMessageReplyMarkup", { chat_id: tgId, message_id: r.msg_id, reply_markup: { inline_keyboard: [] } });
      if (status === "done") await scheduleNext(r);
      notes.push(`${status === "done" ? "✓ Позначив зроблено" : "Скасував"}: ${esc(r.text)}`);
    } else if (cmd.startsWith("запа")) {
      const [topic, ...fact] = parts;
      if (topic && fact.length) {
        await db.from("as_memory").upsert({ topic, fact: fact.join(" | "), updated_at: new Date().toISOString() });
        notes.push(`Запамʼятав: ${esc(topic)}`);
      }
    } else if (cmd === "кнопки") {
      const options = parts.filter(Boolean).slice(0, 6);
      await kvSet(`buttons:${tgId}`, options);
      options.forEach((o, i) => keyboard.unshift([{ text: o.slice(0, 60), callback_data: `b:${i}` }]));
    }
    // #crm and #нова_тема: stage 2. The prompt tells the model not to write them; if it does, they are dropped.
  }
  const text = [keep.join("\n").trim(), notes.join("\n")].filter(Boolean).join("\n\n");
  return { text: text || "Готово.", keyboard };
}

async function converse(chat: number, tgId: number, content: Content[], logText: string) {
  await tg("sendChatAction", { chat_id: chat, action: "typing" });
  const answer = await think(tgId, content);
  const { text, keyboard } = await carryOut(tgId, answer);
  await db.from("as_messages").insert([
    { tg_id: tgId, role: "user", content: logText },
    { tg_id: tgId, role: "assistant", content: answer },
  ]);
  await send(chat, text, keyboard);
}

// ---------- Messages ----------

const HELP = "Пиши мені звичайними словами: «нагадай завтра о 18:00 відправити пуш групі 211», «що в мене на четвер?», «запамʼятай: …».\n\n" +
  "Кнопка «Апка» внизу: план, нагадування і памʼять на одному екрані.\n/plan — усі нагадування\n/pamyat — що я памʼятаю\n\nНалаштування надсилай .txt файлами: промт, список задач (у назві zadachi), памʼять (<code>тема | факт</code>) і скіли (у назві файлу слово skill або скіл).";

// deno-lint-ignore no-explicit-any
async function onMessage(msg: any) {
  // Groups: only the payments chat, and only once it is switched on (see _shared/oplaty.ts). The assistant itself stays private.
  if (msg.chat?.type === "group" || msg.chat?.type === "supergroup") return await onGroupMessage(msg);
  if (msg.chat?.type !== "private") return;
  const chat = msg.chat.id;
  const text: string = (msg.text ?? msg.caption ?? "").trim();
  let me = await person(msg.from.id);
  if (!me && text.startsWith("/start")) me = await claimOwner(msg.from);
  if (!me) {
    await send(chat, "Це особистий асистент. Доступ лише для власника бота.");
    return;
  }
  if (text.startsWith("/start")) {
    await send(chat, `Привіт, ${esc(me.name)}! Я Кебабця Маркетинг Асистент. Нагадую про пуші й задачі і не відпускаю, поки не натиснеш «Зроблено». А ще допомагаю з ідеями, аналізом і стратегією.\n\n${HELP}`, [openApp]);
    return;
  }
  if (text.startsWith("/plan")) {
    const open = await openReminders(me.tg_id);
    await send(chat, open.length ? `<b>Нагадування (${open.length})</b>\n${open.map(reminderLine).join("\n")}\n\n✱ надіслано, чекає «Зроблено» · ○ ще попереду` : "Нагадувань немає.");
    return;
  }
  if (text.startsWith("/pamyat")) {
    const { data } = await db.from("as_memory").select("topic,fact").order("topic");
    const lines = (data ?? []).map((m) => `<b>${esc(m.topic)}</b>: ${esc(m.fact)}`);
    await send(chat, lines.length ? `<b>Памʼять (${lines.length})</b>\n${lines.join("\n").slice(0, 3500)}` : "Памʼять порожня.");
    return;
  }
  if (msg.document) {
    await onDocument(chat, me, msg.document, text);
    return;
  }
  if (msg.voice || msg.audio || msg.video_note) {
    await send(chat, "Голосові поки не розбираю. Натисни на голосове → «Розшифрувати» в Телеграмі й перешли текст або напиши коротко.");
    return;
  }
  if (msg.photo?.length) {
    const { bytes, path } = await tgFile(msg.photo[msg.photo.length - 1].file_id);
    const mime = path.endsWith(".png") ? "image/png" : "image/jpeg";
    await converse(chat, me.tg_id, [
      { type: "image", source: { type: "base64", media_type: mime, data: b64(bytes) } },
      { type: "text", text: text || "Ось скриншот. Що з ним зробити?" },
    ], `[скриншот] ${text}`);
    return;
  }
  if (text) await converse(chat, me.tg_id, [{ type: "text", text }], text);
}

// A .txt file becomes, after «Так»: the system prompt (name or caption says promt/промт), a skill (skill/скіл),
// the project's task list (zadachi/задачі, replaced whole), or memory (anything else: «тема | факт»). Business data lives here, not in the repository.
type Pending =
  | { kind: "prompt"; text: string }
  | { kind: "skill"; name: string; text: string }
  | { kind: "tasks"; text: string }
  | { kind: "memory"; rows: { topic: string; fact: string }[] };

// deno-lint-ignore no-explicit-any
async function onDocument(chat: number, me: Person, doc: any, caption: string) {
  if (!/\.(txt|md)$/i.test(doc.file_name ?? "")) {
    await send(chat, "Поки читаю тільки .txt файли: промт, задачі, памʼять або скіл.");
    return;
  }
  const { bytes } = await tgFile(doc.file_id);
  const text = new TextDecoder().decode(bytes).replace(/\r/g, "").trim();
  const label = `${doc.file_name} ${caption}`.toLowerCase();
  const rows = text.split("\n").map((l) => l.split("|").map((s) => s.trim()));
  let pending: Pending;
  let preview: string;
  if (/promt|prompt|промт/.test(label)) {
    pending = { kind: "prompt", text };
    preview = `Новий промт: ${text.length} символів.${text.includes("{{ДАНІ}}") ? "" : "\nУвага: у ньому немає {{ДАНІ}}, тоді я не бачитиму час і нагадування."}\n\n<i>${esc(text.slice(0, 300))}…</i>`;
  } else if (/skill|скіл/.test(label)) {
    const name = String(doc.file_name).replace(/\.(txt|md)$/i, "").replace(/^(skill|скіл)[-_ ]*/i, "") || "скіл";
    pending = { kind: "skill", name, text };
    preview = `Новий скіл «${esc(name)}»: ${text.length} символів. Якщо скіл з такою назвою вже є, заміню.\n\n<i>${esc(text.slice(0, 300))}…</i>`;
  } else if (/zadach|задач/.test(label)) {
    pending = { kind: "tasks", text };
    preview = `Список задач і проєктів: ${text.split("\n").filter((l) => /^\|\s*\d+/.test(l)).length || "?"} задач. Старий список заміню цим.`;
  } else if (/lokats|lokac|точк|локац/.test(label)) {
    // The locations table belongs to the «Відгуки» bot on the same server; this bot only reads it.
    await send(chat, "Точки я беру з бота «Відгуки», вони в нас спільні. Міняти їх треба там, тому цей файл не зберігаю.");
    return;
  } else {
    const mem = rows.filter((p) => p.length >= 2 && p[0] && p.slice(1).join(" | "))
      .map((p) => ({ topic: p[0].slice(0, 120), fact: p.slice(1).join(" | ") }));
    pending = { kind: "memory", rows: mem };
    preview = `Знайшов ${mem.length} записів для памʼяті. Теми, що вже є, оновлю.\n\n${mem.slice(0, 8).map((r) => `• <b>${esc(r.topic)}</b>: ${esc(r.fact.slice(0, 120))}`).join("\n")}${mem.length > 8 ? `\n… і ще ${mem.length - 8}` : ""}`;
  }
  if (pending.kind === "memory" && !pending.rows.length) {
    await send(chat, "У файлі немає рядків з «|». Для памʼяті пиши так: «тема | факт».");
    return;
  }
  await kvSet(`import:${me.tg_id}`, pending);
  await send(chat, `${preview}\n\nЗберегти?`, [
    [{ text: "✓ Так", callback_data: "mi:yes" }, { text: "✖ Скасувати", callback_data: "mi:no" }],
  ]);
}

// deno-lint-ignore no-explicit-any
async function onCallback(cb: any) {
  if (await onGroupCallback(cb)) return;
  const me = await person(cb.from.id);
  const chat = cb.message?.chat?.id;
  const msgId = cb.message?.message_id;
  if (!me || !chat) {
    await tg("answerCallbackQuery", { callback_query_id: cb.id });
    return;
  }
  const [kind, arg] = String(cb.data).split(":");
  const edit = (text: string) => tg("editMessageText", { chat_id: chat, message_id: msgId, text, parse_mode: "HTML" });

  if (kind === "pdr") {
    const [day, step] = String(arg ?? "").split(".");
    const { pdr } = await getPdr();
    const ok = !!pdr && tickStep(pdr, day, step as Step, true);
    if (ok) await savePdr(pdr!);
    const d = pdr?.days.find((x) => x.d === day);
    const left = (cb.message?.reply_markup?.inline_keyboard?.[0] ?? []).map((b: { callback_data?: string }) => String(b.callback_data ?? "").split(".")[1])
      .filter((s: string) => s && d && !d[s as Step]) as Step[];
    await tg("editMessageReplyMarkup", { chat_id: chat, message_id: msgId, reply_markup: { inline_keyboard: left.length ? pdrButtons(day, left) : [] } });
    await tg("answerCallbackQuery", { callback_query_id: cb.id, text: ok ? `Позначено: ${STEPS.find(([k]) => k === step)?.[1] ?? ""}` : "Цього дня немає в плані" });
    return;
  }
  if (kind === "b") {
    const options = (await kvGet<string[]>(`buttons:${me.tg_id}`)) ?? [];
    await tg("answerCallbackQuery", { callback_query_id: cb.id });
    const choice = options[+arg];
    if (choice) {
      await tg("editMessageReplyMarkup", { chat_id: chat, message_id: msgId, reply_markup: { inline_keyboard: [] } });
      await send(chat, `<i>Обрано: ${esc(choice)}</i>`);
      await converse(chat, me.tg_id, [{ type: "text", text: choice }], choice);
    }
    return;
  }
  if (kind === "mi") {
    const p = await kvGet<Pending>(`import:${me.tg_id}`);
    if (arg === "yes" && p) {
      const now = new Date().toISOString();
      if (p.kind === "prompt") {
        await kvSet("prompt", p.text);
        await edit("✓ Новий промт збережено. Діє з наступного повідомлення.");
      } else if (p.kind === "tasks") {
        await kvSet("tasks", p.text);
        await edit("✓ Список задач збережено. Тепер я знаю, над чим ми працюємо.");
      } else if (p.kind === "skill") {
        await kvSet(`skill:${p.name}`, p.text);
        await edit(`✓ Скіл «${esc(p.name)}» збережено. Діє з наступного повідомлення.`);
      } else {
        await db.from("as_memory").upsert(p.rows.map((r) => ({ ...r, updated_at: now })));
        await edit(`✓ Зберіг у памʼять ${p.rows.length} записів.`);
      }
    } else await edit("Скасовано, нічого не змінено.");
    await db.from("as_kv").delete().eq("key", `import:${me.tg_id}`);
    await tg("answerCallbackQuery", { callback_query_id: cb.id });
    return;
  }

  if (kind === "pd" || kind === "pm") {
    const { data: p } = await db.from("as_push").select("*").eq("num", +arg).maybeSingle();
    if (!p || p.status !== "plan") {
      await tg("answerCallbackQuery", { callback_query_id: cb.id, text: "Цей пуш уже закрито." });
      return;
    }
    if (kind === "pd") {
      await markSent(+arg, null);
      await edit(`✓ <b>Пуш №${arg} надіслано</b>: ${esc(p.title)}\nСкільки людей отримали, внеси в апці, розділ «Пуш».`);
    } else {
      const due = nextDay(p.due_at);
      await movePush(+arg, due);
      await edit(`○ Пуш №${arg} перенесено на ${fmt(due)}: ${esc(p.title)}`);
    }
    await tg("answerCallbackQuery", { callback_query_id: cb.id });
    return;
  }

  const { data } = await db.from("as_reminders").select("*").eq("id", +arg).eq("tg_id", me.tg_id).maybeSingle();
  const r = data as Reminder | null;
  if (!r || !["pending", "sent"].includes(r.status)) {
    await tg("answerCallbackQuery", { callback_query_id: cb.id, text: "Це нагадування вже закрите." });
    return;
  }
  const now = new Date();
  if (kind === "d") {
    await db.from("as_reminders").update({ status: "done", closed_at: now.toISOString() }).eq("id", r.id);
    await scheduleNext(r);
    await edit(`✓ <b>Зроблено</b> о ${fmt(now).slice(6)}: ${esc(r.text)}`);
  } else if (kind === "s") {
    const due = new Date(now.getTime() + HOUR);
    await db.from("as_reminders").update({ status: "pending", due_at: due.toISOString(), nags: 0 }).eq("id", r.id);
    await edit(`○ Нагадаю о ${fmt(due).slice(6)}: ${esc(r.text)}`);
  } else if (kind === "t") {
    const p = kyiv(new Date(r.due_at));
    const t = kyiv(new Date(now.getTime() + 24 * HOUR));
    const due = fromKyiv(t.y, t.m, t.d, p.h, p.mi);
    await db.from("as_reminders").update({ status: "pending", due_at: due.toISOString(), nags: 0 }).eq("id", r.id);
    await edit(`○ Перенесено на ${fmt(due)}: ${esc(r.text)}`);
  } else if (kind === "x") {
    await db.from("as_reminders").update({ status: "cancelled", closed_at: now.toISOString() }).eq("id", r.id);
    await tg("editMessageReplyMarkup", { chat_id: chat, message_id: msgId, reply_markup: { inline_keyboard: [] } });
    await send(chat, `Скасував нагадування: ${esc(r.text)}`);
  }
  await tg("answerCallbackQuery", { callback_query_id: cb.id });
}

// ---------- Every minute ----------

const reminderButtons = (id: number) => [
  [{ text: "✓ Зроблено", callback_data: `d:${id}` }],
  [{ text: "+1 година", callback_data: `s:${id}` }, { text: "Завтра", callback_data: `t:${id}` }],
];

async function tick() {
  if (!token()) return { ok: false, reason: "ASYSTENT_BOT_TOKEN is not set" };
  const now = Date.now();
  let sent = 0, nagged = 0, missed = 0;

  const { data: due } = await db.from("as_reminders").select("*").eq("status", "pending").lte("due_at", new Date(now).toISOString()).limit(30);
  for (const r of (due ?? []) as Reminder[]) {
    const id = await send(r.tg_id, `<b>Нагадування</b>\n${esc(r.text)}`, reminderButtons(r.id));
    await db.from("as_reminders").update({ status: "sent", nags: 0, msg_id: id ?? null, due_at: new Date(now).toISOString() }).eq("id", r.id);
    sent++;
  }

  // Not pressed «Зроблено»: again every hour, then it counts as missed.
  const { data: waiting } = await db.from("as_reminders").select("*").eq("status", "sent").limit(100);
  for (const r of (waiting ?? []) as Reminder[]) {
    if (new Date(r.due_at).getTime() + (r.nags + 1) * HOUR > now) continue;
    if (r.msg_id) await tg("editMessageReplyMarkup", { chat_id: r.tg_id, message_id: r.msg_id, reply_markup: { inline_keyboard: [] } });
    if (r.nags >= MAX_NAGS) {
      await db.from("as_reminders").update({ status: "missed", closed_at: new Date(now).toISOString() }).eq("id", r.id);
      await send(r.tg_id, `Позначив як пропущене: ${esc(r.text)}\nЯкщо все ж зроблено, напиши, і я виправлю.`);
      await scheduleNext(r);
      missed++;
      continue;
    }
    const id = await send(r.tg_id, `<b>Ще не позначено «Зроблено»</b> (${r.nags + 1}/${MAX_NAGS})\n${esc(r.text)}`, reminderButtons(r.id));
    await db.from("as_reminders").update({ nags: r.nags + 1, msg_id: id ?? null }).eq("id", r.id);
    nagged++;
  }

  return { ok: true, sent, nagged, missed, sheet: await sheetTick(now), pushes: await pushNags(now), pdr: await pdrTick(now), files: await outbox(now), digest: await morning(), oplaty: await oplatyTick(now) };
}

// Pushes from the plan: reminders keep coming (evening before, an hour before, then after the time) until «Надіслав».
const pushButtons = (num: number) => [
  [{ text: "✓ Надіслав", callback_data: `pd:${num}` }, { text: "На завтра", callback_data: `pm:${num}` }],
  [{ text: "Відкрити в апці", web_app: { url: `${APP_URL}#push` } }],
];
// Every 10 minutes the push plan sheet is read again, so a change there shows up in the app and the reminders.
async function sheetTick(now: number) {
  const last = Number(await kvGet<number>("push_sheet_try")) || 0;
  if (now - last < 10 * 60_000) return "not now";
  await kvSet("push_sheet_try", now);
  try {
    const r = await pullSheet();
    if (r.ok) await kvSet("push_sheet_pulled", now);
    return r;
  } catch (e) {
    console.error("push sheet", e);
    return { ok: false, reason: String(e) };
  }
}

async function pushNags(now: number): Promise<number> {
  const { data } = await db.from("as_push").select("*").eq("status", "plan")
    .gte("due_at", new Date(now - 4 * 24 * HOUR).toISOString()).lte("due_at", new Date(now + 2 * 24 * HOUR).toISOString());
  const { data: people } = await db.from("as_people").select("tg_id");
  let n = 0;
  for (const p of (data ?? []) as Push[]) {
    const due = dueNag(p, now);
    if (!due) continue;
    const at = fmt(new Date(p.due_at));
    const head = {
      eve: `<b>Завтра пуш №${p.num}</b> о ${at.slice(6)}`,
      soon: `<b>За годину пуш №${p.num}</b>, о ${at.slice(6)}`,
      late: `<b>Пуш №${p.num} мав піти о ${at.slice(6)}</b>. Надіслав?`,
      morning: `<b>Пуш №${p.num} досі не позначено</b> (план був ${at}). Надіслав чи переносимо?`,
    }[due.nag.kind];
    const text = `${head}\n${esc(p.segment)}\n\n<b>${esc(p.title)}</b>\n${esc(p.body)}`;
    for (const { tg_id } of people ?? []) {
      if (p.msg_id) await tg("editMessageReplyMarkup", { chat_id: tg_id, message_id: p.msg_id, reply_markup: { inline_keyboard: [] } });
      const id = await send(tg_id, text, pushButtons(p.num));
      await db.from("as_push").update({ nags: due.index + 1, msg_id: id ?? null }).eq("num", p.num);
    }
    n++;
  }
  return n;
}

// «ПДР»: when to study, by the plan in as_kv 'pdr'. Each reminder once a day; buttons tick the steps right in the chat.
const pdrButtons = (day: string, steps: Step[]) => [
  steps.map((s) => ({ text: `✓ ${STEPS.find(([k]) => k === s)![1]}`, callback_data: `pdr:${day}.${s}` })),
  [{ text: "Відкрити ПДР в апці", web_app: { url: `${APP_URL}#pdr` } }],
];
async function pdrTick(now: number): Promise<number> {
  const { pdr } = await getPdr();
  if (!pdr) return 0;
  const due = pdrDue(pdr, now);
  if (!due.length) return 0;
  const { data: people } = await db.from("as_people").select("tg_id");
  for (const n of due) {
    for (const { tg_id } of people ?? []) await send(tg_id, n.text, pdrButtons(n.day.d, n.buttons.filter((s) => !n.day[s])));
    markSentNote(pdr, n.day.d, n.kind);
  }
  await savePdr(pdr);
  return due.length;
}

// Files Claude queued for a set time (the weekly report on Monday morning).
async function outbox(now: number): Promise<number> {
  const { data: due } = await db.from("as_outbox").select("id,tg_id,file_name,file_b64,caption").is("sent_at", null)
    .not("file_b64", "is", null).lte("send_after", new Date(now).toISOString()).limit(5);
  let n = 0;
  for (const f of due ?? []) {
    const bytes = Uint8Array.from(atob(f.file_b64 ?? ""), (c) => c.charCodeAt(0));
    if (!(await sendDocument(f.tg_id, f.file_name, bytes, f.caption))) {
      await db.from("as_outbox").update({ send_after: new Date(now + HOUR).toISOString() }).eq("id", f.id); // try again in an hour
      continue;
    }
    await db.from("as_outbox").update({ sent_at: new Date(now).toISOString() }).eq("id", f.id);
    n++;
  }
  return n;
}

// At 9:00 Kyiv: today's plan, and on the 1st the last month's done/missed. Once a day.
async function morning(): Promise<string> {
  const now = new Date();
  const p = kyiv(now);
  const today = kyivDay(now);
  if (p.h < 9 || (await kvGet<string>("digest")) === today) return "not now";
  await kvSet("digest", today);
  const { data: people } = await db.from("as_people").select("tg_id");
  const end = fromKyiv(p.y, p.m, p.d, 23, 59);
  for (const { tg_id } of people ?? []) {
    const open = (await openReminders(tg_id)).filter((r) => new Date(r.due_at) <= end);
    const lines = [`<b>Доброго ранку! ${DAYS[p.wd]}, ${two(p.d)}.${two(p.m)}</b>`];
    lines.push(open.length ? `Сьогодні:\n${open.map(reminderLine).join("\n")}` : "На сьогодні нагадувань немає.");
    if (p.d === 1) {
      const from = fromKyiv(p.m === 1 ? p.y - 1 : p.y, p.m === 1 ? 12 : p.m - 1, 1, 0, 0);
      const { data: closed } = await db.from("as_reminders").select("status").eq("tg_id", tg_id)
        .gte("closed_at", from.toISOString()).lt("closed_at", fromKyiv(p.y, p.m, 1, 0, 0).toISOString());
      const done = (closed ?? []).filter((r) => r.status === "done").length;
      const miss = (closed ?? []).filter((r) => r.status === "missed").length;
      lines.push(`\n<b>Минулий місяць:</b> зроблено ${done}, пропущено ${miss}.`);
    }
    await send(tg_id, lines.join("\n"));
  }
  return "sent";
}

// ---------- Setup ----------

async function setup() {
  if (!token()) return Response.json({ ok: false, reason: "Додайте ASYSTENT_BOT_TOKEN у Supabase → Edge Functions → Secrets" }, { status: 500 });
  const url = `${Deno.env.get("SUPABASE_URL")}/functions/v1/asystent`;
  const hook = await tg("setWebhook", { url, secret_token: await webhookSecret(), allowed_updates: ["message", "callback_query"] });
  await tg("setMyCommands", { commands: [
    { command: "plan", description: "Усі нагадування" },
    { command: "pamyat", description: "Що я памʼятаю" },
    { command: "start", description: "Як зі мною працювати" },
  ] });
  await tg("setChatMenuButton", { menu_button: { type: "web_app", text: "Апка", web_app: { url: APP_URL } } });
  const me = await tg("getMe", {});
  // The email to share the push plan sheet with (not a secret: it is only an address).
  const sheets = serviceAccount()?.client_email ?? "немає GOOGLE_SERVICE_ACCOUNT";
  return Response.json({ ok: !!hook.ok, bot: me.result?.username ?? null, webhook: hook.description ?? null, sheets });
}

Deno.serve(async (req) => {
  try {
    if (req.method === "GET") {
      const q = new URL(req.url).searchParams;
      if (q.has("tick")) return Response.json(await tick());
      return await setup();
    }
    if (!token() || req.headers.get("x-telegram-bot-api-secret-token") !== await webhookSecret()) {
      return new Response("forbidden", { status: 403 });
    }
    const update = await req.json();
    if (update.message) await onMessage(update.message);
    else if (update.callback_query) await onCallback(update.callback_query);
  } catch (e) {
    console.error(e);
  }
  return new Response("ok");
});
