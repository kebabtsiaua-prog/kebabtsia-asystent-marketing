// «Оплати»: the bot inside the team's payments group chat.
// One request (an invoice PDF, or a card request with a card number) = one bot card, sent once as a reply and then
// only edited. One pinned list of what is unpaid, also only edited. A photo/screenshot sent as a reply to a request
// (or to its card) marks it paid. Mon–Fri at 12:00 one reminder about unpaid FOP invoices, yesterday's is deleted.
// Nothing happens until as_kv 'oplaty' has enabled=true and the chat id: until then the bot only notes the chat
// silently in as_kv 'oplaty_seen'. Business data (names, sums, requisites) lives only in the database, never in code.
import Anthropic from "npm:@anthropic-ai/sdk@0.133.0";
import { activeLocations, b64, db, esc, type Location } from "./common.ts";
import { tg, tgFile } from "./telegram.ts";
import { kyiv, kyivDay } from "./time.ts";

type Cfg = { chat_id: number; enabled: boolean; fop_tg?: number; delete?: number[]; refresh?: number[]; deleted?: Record<string, boolean | string>; pin_msg_id?: number; remind_msg_id?: number; remind_day?: string; tag?: string };
type Op = {
  id: number; chat_id: number; msg_id: number; card_msg_id: number | null; kind: "fop" | "card"; status: "open" | "paid" | "cancelled";
  author: string; file_name: string | null; sum: number | null; recipient: string | null; purpose: string | null; edrpou: string | null;
  location: string | null; paid_by: string | null; paid_at: string | null; proof: string | null; created_at: string;
};

async function kvGet<T>(key: string): Promise<T | null> {
  const { data } = await db.from("as_kv").select("value").eq("key", key).maybeSingle();
  return (data?.value as T) ?? null;
}
async function kvSet(key: string, value: unknown) {
  await db.from("as_kv").upsert({ key, value, updated_at: new Date().toISOString() });
}

const who = (u: { first_name?: string; last_name?: string; username?: string } | undefined) =>
  [u?.first_name, u?.last_name].filter(Boolean).join(" ") || u?.username || "хтось";
const money = (n: number | null) => n == null ? "сума ?" : `${n.toLocaleString("uk-UA", { maximumFractionDigits: 2 }).replace(/ /g, " ")} грн`;
const CARD_RE = /(?:\d[ -]?){15}\d/;

// t.me/c links work only in supergroups (ids that start with -100).
function link(chat: number, msg: number): string | null {
  const s = String(chat);
  return s.startsWith("-100") ? `https://t.me/c/${s.slice(4)}/${msg}` : null;
}

// The finance sheet's «Куди» list (as_kv 'oplaty_kudy', copied from the month's підрахунок tab), so a card's place
// is exactly what goes into the sheet. Without it, the active locations.
async function kudyList(): Promise<string[]> {
  const k = await kvGet<string[]>("oplaty_kudy");
  return k?.length ? k : (await activeLocations()).map((l) => l.name);
}

function findLocation(text: string, locs: Location[], kudy: string[] = []): string | null {
  const t = text.toLowerCase();
  for (const k of kudy) if (k.length > 3 && !/\(\d+\)|кабінет/.test(k) && t.includes(k.toLowerCase())) return k;
  for (const l of locs) {
    for (const a of [l.name, ...(l.aliases ?? [])]) if (a && a.length > 3 && t.includes(a.toLowerCase())) return l.name;
  }
  return null;
}

// Reads the invoice/act with Claude: sum, recipient, purpose, ЄДРПОУ/ІПН, document type. A hint only:
// the file itself stays in the chat for Соломія, the card says «за файлом» when unsure.
// deno-lint-ignore no-explicit-any
async function readFile(file: any): Promise<{ sum: number | null; recipient: string | null; purpose: string | null; edrpou: string | null; doc: string }> {
  const empty = { sum: null, recipient: null, purpose: null, edrpou: null, doc: "інше" };
  const apiKey = Deno.env.get("ANTHROPIC_API_KEY");
  if (!apiKey || (file.file_size ?? 0) > 15_000_000) return empty;
  try {
    const { bytes } = await tgFile(file.file_id);
    const isPdf = (file.mime_type ?? "").includes("pdf") || /\.pdf$/i.test(file.file_name ?? "");
    const source = { type: "base64", media_type: isPdf ? "application/pdf" : (file.mime_type ?? "image/jpeg"), data: b64(bytes) };
    const client = new Anthropic({ apiKey });
    // deno-lint-ignore no-explicit-any
    const res: any = await client.messages.create({
      model: "claude-haiku-5-5",
      max_tokens: 400,
      messages: [{
        role: "user",
        content: [
          // deno-lint-ignore no-explicit-any
          { type: isPdf ? "document" : "image", source } as any,
          {
            type: "text",
            text: "Це український платіжний документ. Відповідай ТІЛЬКИ JSON без пояснень: " +
              '{"doc":"рахунок|акт|видаткова|оплата|інше" (оплата = скрін/квитанція виконаного платежу з банку),"sum":число до сплати (для оплати: сума платежу без комісії) або null,"recipient":"постачальник (хто отримує гроші), коротко, напр. ФОП Іваненко І.І.","purpose":"за що, до 60 символів","edrpou":"ЄДРПОУ/ІПН постачальника або null"}',
          },
        ],
      }],
    });
    // deno-lint-ignore no-explicit-any
    const text = res.content.filter((b: any) => b.type === "text").map((b: any) => b.text).join("");
    const j = JSON.parse(text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1));
    const sum = typeof j.sum === "number" ? j.sum : Number(String(j.sum ?? "").replace(/[^\d.,]/g, "").replace(",", ".")) || null;
    return { sum, recipient: j.recipient || null, purpose: j.purpose || null, edrpou: j.edrpou ? String(j.edrpou).replace(/\D/g, "") || null : null, doc: j.doc || "інше" };
  } catch (e) {
    console.error("oplaty readFile", e);
    return empty;
  }
}

function cardText(o: Op): string {
  const head = o.kind === "fop" ? `🧾 <b>№${o.id} · ФОП</b>` : `💳 <b>№${o.id} · На картку</b>`;
  const lines = [head, `Сума: ${o.sum == null ? "за файлом" : money(o.sum)}`];
  if (o.recipient) lines.push(`Кому: ${esc(o.recipient)}`);
  if (o.purpose) lines.push(`За що: ${esc(o.purpose)}`);
  if (o.kind === "fop") lines.push(`Заклад: ${o.location ? esc(o.location) : "❔ не вказано"}`);
  lines.push("");
  if (o.status === "paid") lines.push(`✅ Оплачено${o.paid_by ? `, ${esc(o.paid_by)}` : ""}${o.proof ? "" : " (без скріна)"}`);
  else if (o.status === "cancelled") lines.push(`✖ Не потрібно${o.paid_by ? ` (${esc(o.paid_by)})` : ""}`);
  else lines.push(o.kind === "fop" ? "⏳ Чекає оплати. Скрін оплати надішли відповіддю на файл." : "⏳ Чекає оплати на картку.");
  return lines.join("\n");
}

function cardButtons(o: Op) {
  if (o.status !== "open") return [[{ text: "↩ Повернути в неоплачені", callback_data: `op:undo:${o.id}` }]];
  const row = [{ text: "✅ Оплачено", callback_data: `op:paid:${o.id}` }];
  const second = [{ text: "✖ Не треба", callback_data: `op:no:${o.id}` }];
  if (o.kind === "fop") second.unshift({ text: o.location ? "Змінити заклад" : "Вказати заклад", callback_data: `op:loc:${o.id}` });
  return [row, second];
}

async function editCard(o: Op) {
  if (!o.card_msg_id) return;
  await tg("editMessageText", {
    chat_id: o.chat_id, message_id: o.card_msg_id, text: cardText(o), parse_mode: "HTML",
    reply_markup: { inline_keyboard: cardButtons(o) }, link_preview_options: { is_disabled: true },
  });
}

async function openOps(chat: number): Promise<Op[]> {
  const { data } = await db.from("as_oplaty").select("*").eq("chat_id", chat).eq("status", "open").order("id");
  return (data ?? []) as Op[];
}

function line(o: Op): string {
  const url = link(o.chat_id, o.msg_id);
  const what = [o.sum == null ? null : money(o.sum), o.recipient, o.kind === "fop" ? (o.location ?? "заклад ❔") : null].filter(Boolean).map((s) => esc(String(s))).join(" · ");
  const n = url ? `<a href="${url}">№${o.id}</a>` : `№${o.id}`;
  return `• ${n} ${what || esc(o.file_name ?? "")}`;
}

// The one pinned list. Edited in place; created and pinned only when it is missing.
async function refreshPin(cfg: Cfg) {
  const ops = await openOps(cfg.chat_id);
  const fop = ops.filter((o) => o.kind === "fop");
  const card = ops.filter((o) => o.kind === "card");
  const sum = (xs: Op[]) => xs.reduce((s, o) => s + (o.sum ?? 0), 0);
  // Nothing tracked yet and no list pinned: pin nothing (an empty list would read as «all paid»).
  if (!ops.length && !cfg.pin_msg_id) return;
  // The bot knows only requests it has seen, so it never claims «усе оплачено».
  const parts = ["📌 <b>Неоплачене, яке бачить бот</b> (оновлюється сам)"];
  parts.push(fop.length ? `\n<b>ФОП (${fop.length}, ${money(sum(fop))})</b>\n${fop.map(line).join("\n")}` : "\n<b>ФОП</b>: нових запитів немає");
  parts.push(card.length ? `\n<b>На картку (${card.length}, ${money(sum(card))})</b>\n${card.map(line).join("\n")}` : "\n<b>На картку</b>: нових запитів немає");
  parts.push("\nСтарі рахунки, скинуті до 22.12, бот не бачить. Щоб додати такий, дай відповідь на нього словом «оплата».");
  const p = kyiv(new Date());
  parts.push(`\n<i>Оновлено ${String(p.h).padStart(2, "0")}:${String(p.mi).padStart(2, "0")}</i>`);
  const text = parts.join("\n").slice(0, 4000);
  if (cfg.pin_msg_id) {
    const r = await tg("editMessageText", { chat_id: cfg.chat_id, message_id: cfg.pin_msg_id, text, parse_mode: "HTML", link_preview_options: { is_disabled: true } });
    if (r.ok || String(r.description).includes("not modified")) return;
  }
  const sent = await tg("sendMessage", { chat_id: cfg.chat_id, text, parse_mode: "HTML", disable_notification: true, link_preview_options: { is_disabled: true } });
  const id = sent.result?.message_id;
  if (!id) return;
  await tg("pinChatMessage", { chat_id: cfg.chat_id, message_id: id, disable_notification: true });
  await kvSet("oplaty", { ...cfg, pin_msg_id: id });
}

async function create(cfg: Cfg, row: Partial<Op>, replyTo: number) {
  const { data } = await db.from("as_oplaty").insert(row).select().single();
  if (!data) return;
  const o = data as Op;
  const sent = await tg("sendMessage", {
    chat_id: cfg.chat_id, text: cardText(o), parse_mode: "HTML", disable_notification: true,
    reply_parameters: { message_id: replyTo, allow_sending_without_reply: true },
    reply_markup: { inline_keyboard: cardButtons(o) }, link_preview_options: { is_disabled: true },
  });
  if (sent.result?.message_id) await db.from("as_oplaty").update({ card_msg_id: sent.result.message_id }).eq("id", o.id);
  await refreshPin(cfg);
}

// Every message in a group or supergroup comes here. Returns quietly unless this is the enabled payments chat.
// deno-lint-ignore no-explicit-any
export async function onGroupMessage(msg: any) {
  const chat = msg.chat.id as number;
  const cfg = await kvGet<Cfg>("oplaty");
  if (!cfg?.enabled || cfg.chat_id !== chat) {
    const seen = (await kvGet<Record<string, string>>("oplaty_seen")) ?? {};
    if (!seen[String(chat)]) await kvSet("oplaty_seen", { ...seen, [String(chat)]: msg.chat.title ?? "" });
    return;
  }
  if (msg.from?.is_bot) return;
  // Remember who pays FOP invoices (Соломія), to tag her in reminders: from her own messages or a tag of her.
  if (!cfg.fop_tg) {
    // deno-lint-ignore no-explicit-any
    const ment = [...(msg.entities ?? []), ...(msg.caption_entities ?? [])].find((e: any) => e.type === "text_mention" && /solom|солом/i.test(e.user?.first_name ?? ""));
    const id = /solom|солом/i.test(who(msg.from)) ? msg.from.id : ment?.user?.id;
    if (id) {
      cfg.fop_tg = id;
      await kvSet("oplaty", { ...((await kvGet<Cfg>("oplaty")) ?? cfg), fop_tg: id });
    }
  }
  const raw: string = msg.text ?? msg.caption ?? "";
  // The text without the tags themselves («Соломія Кебабця», @Solomiia), so a tag never ends up in «За що».
  const text: string = withoutMentions(raw, [...(msg.entities ?? []), ...(msg.caption_entities ?? [])]).trim();
  // Who pays: a request that says «ФОП» or tags Соломія is paid by her (FOP), even if it carries a card number.
  const forFop = /фоп/i.test(raw) || mentionsSolomiia(msg);
  const author = who(msg.from);
  const photo = msg.photo?.length ? msg.photo[msg.photo.length - 1] : null;
  const imageDoc = msg.document && String(msg.document.mime_type ?? "").startsWith("image/") ? msg.document : null;

  // A screenshot sent as a reply to the request or to its card = paid.
  const reply = msg.reply_to_message?.message_id as number | undefined;

  // «оплата» / «#оплата» / a tag, written as a reply to a file or request the bot does not track yet (e.g. sent before
  // the bot was on, or forwarded then answered «Оплата за сайт Листопад @Solomiia») = make that message a request.
  // deno-lint-ignore no-explicit-any
  const tagged0 = [...(msg.entities ?? []), ...(msg.caption_entities ?? [])].some((e: any) => e.type === "mention" || e.type === "text_mention");
  const target = msg.reply_to_message;
  if (reply && target && !target.from?.is_bot && !(photo || imageDoc) && (/оплат|рахун|сплат/i.test(text) || tagged0) && !/^оплачено/i.test(text)) {
    const { count } = await db.from("as_oplaty").select("id", { count: "exact", head: true }).eq("chat_id", chat).or(`msg_id.eq.${reply},card_msg_id.eq.${reply}`);
    if (!count) {
      const locs0 = await activeLocations();
      const kudy0 = await kudyList();
      const ttext: string = (target.text ?? target.caption ?? "").trim();
      const tfile = target.document ?? (target.photo?.length ? target.photo[target.photo.length - 1] : null);
      const r = tfile ? await readFile(tfile) : { sum: null, recipient: null, purpose: null, edrpou: null, doc: "інше" };
      const both = `${text} ${ttext} ${target.document?.file_name ?? ""}`;
      const isCard = CARD_RE.test(ttext) && !/фоп/i.test(ttext) && !forFop;
      await create(cfg, {
        chat_id: chat, msg_id: reply, kind: isCard ? "card" : "fop", status: "open", author: who(target.from) || author, file_name: target.document?.file_name ?? null,
        sum: r.sum ?? sumOf(ttext) ?? sumOf(text), recipient: r.recipient, purpose: purposeOf(text.replace(/#?оплата/i, "")) ?? r.purpose ?? purposeOf(ttext),
        edrpou: r.edrpou, location: findLocation(both, locs0, kudy0),
      }, reply);
      return;
    }
  }
  if (reply && (photo || imageDoc)) {
    const { data } = await db.from("as_oplaty").select("*").eq("chat_id", chat).or(`msg_id.eq.${reply},card_msg_id.eq.${reply}`).maybeSingle();
    if (data && (data as Op).status === "open") {
      const { data: upd } = await db.from("as_oplaty").update({ status: "paid", paid_by: author, paid_at: new Date().toISOString(), proof: String(msg.message_id) })
        .eq("id", (data as Op).id).select().single();
      if (upd) await editCard(upd as Op);
      await refreshPin(cfg);
      return;
    }
  }

  // A payment screenshot that is NOT a reply: matched to the one open request with the same sum (bank fee allowed);
  // with no such request it is a payment without a request (e.g. «Шептицький» under a card transfer) and goes in as paid.
  // deno-lint-ignore no-explicit-any
  const tagged = [...(msg.entities ?? []), ...(msg.caption_entities ?? [])].some((e: any) => e.type === "mention" || e.type === "text_mention");
  const asksWords = /оплат|рахун|сплат/i.test(text) && !/^оплачено/i.test(text);
  if (!reply && (photo || imageDoc) && !asksWords) {
    const r = await readFile(imageDoc ?? photo);
    if (r.doc !== "оплата" || r.sum == null) {
      // A photo of an invoice with only a tag («@Solomiia») is still a request.
      if (tagged && r.doc !== "інше") {
        await create(cfg, {
          chat_id: chat, msg_id: msg.message_id, kind: "fop", status: "open", author, sum: r.sum, recipient: r.recipient,
          purpose: r.purpose ?? purposeOf(text), edrpou: r.edrpou, location: findLocation(text, await activeLocations(), await kudyList()),
        }, msg.message_id);
      }
      return;
    }
    const open = (await openOps(chat)).filter((o) => o.sum != null && Math.abs(o.sum - r.sum!) <= Math.max(10, o.sum * 0.02));
    const now = new Date().toISOString();
    if (open.length === 1) {
      const { data: upd } = await db.from("as_oplaty").update({ status: "paid", paid_by: author, paid_at: now, proof: String(msg.message_id) }).eq("id", open[0].id).select().single();
      if (upd) await editCard(upd as Op);
    } else {
      const fop = /solom|солом/i.test(author);
      const { data: row } = await db.from("as_oplaty").insert({
        chat_id: chat, msg_id: msg.message_id, kind: fop ? "fop" : "card", status: "paid", author, sum: r.sum, recipient: r.recipient,
        purpose: purposeOf(text) ?? r.purpose, location: findLocation(text, await activeLocations(), await kudyList()), paid_by: author, paid_at: now, proof: String(msg.message_id),
      }).select().single();
      if (row && open.length > 1) {
        // Two requests with the same sum: ask on the screenshot which one, instead of guessing.
        await tg("sendMessage", {
          chat_id: chat, text: `Цей скрін на ${money(r.sum)} підходить до кількох запитів. Натисни «Оплачено» на потрібній картці.`, disable_notification: true,
          reply_parameters: { message_id: msg.message_id, allow_sending_without_reply: true },
        });
        await db.from("as_oplaty").delete().eq("id", (row as Op).id);
      }
    }
    await refreshPin(cfg);
    return;
  }

  // Changes about FOPs written in the chat: saved quietly for Claude, who keeps the «заклад → ФОП» list.
  if (text && /фоп/i.test(text) && !msg.document && !CARD_RE.test(text)) {
    const owner = (await db.from("as_people").select("tg_id").eq("role", "owner").maybeSingle()).data?.tg_id;
    if (owner) await db.from("as_inbox").insert({ tg_id: owner, kind: "fop", text: `${author}: ${text}`.slice(0, 2000) });
  }

  const locs = await activeLocations();
  const kudy = await kudyList();

  // An invoice/act file (PDF) = a FOP request. Acts from a supplier already in the list are closing documents, not new payments.
  const isPdf = msg.document && ((msg.document.mime_type ?? "").includes("pdf") || /\.pdf$/i.test(msg.document.file_name ?? ""));
  if (isPdf && !reply) {
    const r = await readFile(msg.document);
    if (r.doc === "акт" || r.doc === "видаткова") {
      if (r.edrpou) {
        const since = new Date(Date.now() - 60 * 24 * 3600_000).toISOString();
        const { count } = await db.from("as_oplaty").select("id", { count: "exact", head: true }).eq("chat_id", chat).eq("edrpou", r.edrpou).gte("created_at", since);
        if (count) return;
      }
    }
    await create(cfg, {
      chat_id: chat, msg_id: msg.message_id, kind: "fop", status: "open", author, file_name: msg.document.file_name ?? null,
      sum: r.sum, recipient: r.recipient, purpose: r.purpose, edrpou: r.edrpou, location: findLocation(`${text} ${msg.document.file_name ?? ""}`, locs, kudy),
    }, msg.message_id);
    return;
  }

  // A card request: text with a card number («локація / за що / сума / номер картки»).
  if (text && CARD_RE.test(text) && !reply) {
    await create(cfg, {
      chat_id: chat, msg_id: msg.message_id, kind: forFop ? "fop" : "card", status: "open", author,
      sum: sumOf(text), recipient: null, purpose: purposeOf(text), location: findLocation(text, locs, kudy),
    }, msg.message_id);
    return;
  }

  // Text (or a photo of an invoice) with a sum that tags someone or says «оплат…/рахун…» = a FOP request without a PDF.
  const asks = tagged || asksWords;
  if (!reply && asks && (photo || imageDoc)) {
    const r = await readFile(imageDoc ?? photo);
    await create(cfg, {
      chat_id: chat, msg_id: msg.message_id, kind: "fop", status: "open", author,
      sum: r.sum ?? sumOf(text), recipient: r.recipient, purpose: r.purpose ?? purposeOf(text), edrpou: r.edrpou, location: findLocation(text, locs, kudy),
    }, msg.message_id);
    return;
  }
  if (!reply && asks && text && sumOf(text) != null && !msg.document) {
    await create(cfg, {
      chat_id: chat, msg_id: msg.message_id, kind: "fop", status: "open", author,
      sum: sumOf(text), recipient: null, purpose: purposeOf(text), location: findLocation(text, locs, kudy),
    }, msg.message_id);
    return;
  }

  // A text reply to a request («Оплата за сайт Листопад @Solomiia», «Шептицький»): fills what the card is missing.
  if (reply && text.length >= 3 && !photo && !imageDoc) {
    const { data } = await db.from("as_oplaty").select("*").eq("chat_id", chat).or(`msg_id.eq.${reply},card_msg_id.eq.${reply}`).maybeSingle();
    const o = data as Op | null;
    if (o && o.status === "open") {
      const patch: Partial<Op> = {};
      const loc = findLocation(text, locs, kudy);
      if (loc && !o.location) patch.location = loc;
      if (!o.purpose) patch.purpose = purposeOf(text);
      if (o.sum == null && sumOf(text) != null) patch.sum = sumOf(text);
      if (Object.keys(patch).length) {
        const { data: upd } = await db.from("as_oplaty").update(patch).eq("id", o.id).select().single();
        if (upd) await editCard(upd as Op);
        await refreshPin(cfg);
      }
    }
  }
}

// Removes the text of tags (mention / text_mention) by their offsets; Telegram counts offsets in UTF-16, as JS does.
// deno-lint-ignore no-explicit-any
function withoutMentions(text: string, ents: any[]): string {
  const ms = ents.filter((e) => e.type === "mention" || e.type === "text_mention").sort((a, b) => b.offset - a.offset);
  let t = text;
  for (const e of ms) t = t.slice(0, e.offset) + " " + t.slice(e.offset + e.length);
  return t.replace(/[ \t]{2,}/g, " ");
}
// deno-lint-ignore no-explicit-any
function mentionsSolomiia(msg: any): boolean {
  const raw: string = msg.text ?? msg.caption ?? "";
  // deno-lint-ignore no-explicit-any
  return [...(msg.entities ?? []), ...(msg.caption_entities ?? [])].some((e: any) =>
    (e.type === "text_mention" && /solom|солом/i.test(`${e.user?.first_name ?? ""} ${e.user?.username ?? ""}`)) ||
    (e.type === "mention" && /solom|солом/i.test(raw.slice(e.offset, e.offset + e.length))));
}

// The largest amount in a text, ignoring card numbers, dates and times.
function sumOf(text: string): number | null {
  const clean = text.replace(CARD_RE, " ").replace(/\d{1,2}[.:]\d{2}(?:[.:]\d{2,4})?/g, " ").replace(/@\S+/g, " ");
  const sums = [...clean.matchAll(/(\d[\d\s]{0,9}(?:[.,]\d{1,2})?)\s*(?:грн|₴|uah)?/gi)]
    .map((m) => Number(m[1].replace(/\s/g, "").replace(",", "."))).filter((n) => n >= 10 && n < 10_000_000);
  return sums.length ? Math.max(...sums) : null;
}
function purposeOf(text: string): string | null {
  const p = text.replace(CARD_RE, "").replace(/@\S+/g, "").split(/\n|\//).map((s) => s.trim())
    .filter((s) => s && !/^\d[\d\s.,]*(грн|₴)?$/i.test(s)).join(" · ").slice(0, 80);
  return p || null;
}

// Buttons on the cards. Anyone in the payments chat may press them; returns false for other chats.
// deno-lint-ignore no-explicit-any
export async function onGroupCallback(cb: any): Promise<boolean> {
  const data = String(cb.data ?? "");
  if (!data.startsWith("op:")) return false;
  const cfg = await kvGet<Cfg>("oplaty");
  const chat = cb.message?.chat?.id;
  const done = (text?: string) => tg("answerCallbackQuery", { callback_query_id: cb.id, ...(text ? { text } : {}) });
  if (!cfg?.enabled || cfg.chat_id !== chat) {
    await done();
    return true;
  }
  const [, action, idS, arg] = data.split(":");
  const { data: row } = await db.from("as_oplaty").select("*").eq("id", +idS).eq("chat_id", chat).maybeSingle();
  if (!row) {
    await done("Не знайшов цю оплату");
    return true;
  }
  let o = row as Op;
  const save = async (patch: Partial<Op>) => {
    const { data: u } = await db.from("as_oplaty").update(patch).eq("id", o.id).select().single();
    if (u) o = u as Op;
  };
  const by = who(cb.from);

  if (action === "loc") {
    const kudy = await kudyList();
    const rows: { text: string; callback_data: string }[][] = [];
    kudy.forEach((k, i) => {
      const b = { text: k.slice(0, 30), callback_data: `op:set:${o.id}:${i}` };
      if (i % 2 === 0) rows.push([b]);
      else rows[rows.length - 1].push(b);
    });
    rows.push([{ text: "← Назад", callback_data: `op:back:${o.id}` }]);
    await tg("editMessageReplyMarkup", { chat_id: chat, message_id: o.card_msg_id, reply_markup: { inline_keyboard: rows } });
    await done("Який заклад?");
    return true;
  }
  if (action === "set") {
    const k = (await kudyList())[+arg];
    if (k) await save({ location: k });
    await done(k ? `Куди: ${k}` : undefined);
  } else if (action === "paid") {
    await save({ status: "paid", paid_by: by, paid_at: new Date().toISOString() });
    await done("Позначено як оплачене");
  } else if (action === "no") {
    await save({ status: "cancelled", paid_by: by, paid_at: new Date().toISOString() });
    await done("Прибрано зі списку");
  } else if (action === "undo") {
    await save({ status: "open", paid_by: null, paid_at: null, proof: null });
    await done("Повернуто в неоплачені");
  } else {
    await done();
  }
  await editCard(o);
  await refreshPin(cfg);
  return true;
}

// From the every-minute tick: Mon–Fri at 12:00 one reminder about unpaid FOP invoices; yesterday's is deleted.
export async function oplatyTick(now: number): Promise<string> {
  let cfg = await kvGet<Cfg>("oplaty");
  if (!cfg?.enabled) return "off";
  // Claude can remove the bot's own messages in the chat: ids put in cfg.delete are deleted on the next tick,
  // the result is kept in cfg.deleted (true = gone) so Claude can confirm it.
  if (cfg.delete?.length) {
    const deleted: Record<string, boolean | string> = {};
    for (const id of cfg.delete) {
      const r = await tg("deleteMessage", { chat_id: cfg.chat_id, message_id: id });
      deleted[String(id)] = r.ok ? true : String(r.description ?? "error");
    }
    const next: Cfg = { ...cfg, deleted };
    delete next.delete;
    if (next.pin_msg_id && cfg.delete.includes(next.pin_msg_id)) delete next.pin_msg_id;
    await kvSet("oplaty", next);
    cfg = next;
  }
  // Claude can correct a request in the table and ask the bot to redraw its card and the list: ids in cfg.refresh.
  if (cfg.refresh?.length) {
    const { data } = await db.from("as_oplaty").select("*").in("id", cfg.refresh);
    for (const o of (data ?? []) as Op[]) await editCard(o);
    const next: Cfg = { ...cfg };
    delete next.refresh;
    await kvSet("oplaty", next);
    cfg = next;
    await refreshPin(cfg);
  }
  const p = kyiv(new Date(now));
  const today = kyivDay(new Date(now));
  if (p.wd === 0 || p.wd === 6 || p.h < 12 || cfg.remind_day === today) return "not now";
  const fop = (await openOps(cfg.chat_id)).filter((o) => o.kind === "fop");
  const next: Cfg = { ...cfg, remind_day: today };
  if (cfg.remind_msg_id) await tg("deleteMessage", { chat_id: cfg.chat_id, message_id: cfg.remind_msg_id });
  delete next.remind_msg_id;
  const card = (await openOps(cfg.chat_id)).filter((o) => o.kind === "card");
  if (fop.length || card.length) {
    // Tags the person who pays: Соломія for FOP, the owner for card requests. Lists the requests themselves.
    const owner = (await db.from("as_people").select("tg_id,name").eq("role", "owner").maybeSingle()).data;
    const mention = (id: number | undefined, name: string) => id ? `<a href="tg://user?id=${id}">${esc(name)}</a>` : esc(name);
    const total = (xs: Op[]) => xs.reduce((s, o) => s + (o.sum ?? 0), 0);
    const parts = ["🕛 <b>Неоплачені запити, які бачить бот</b>"];
    if (fop.length) parts.push(`\n${mention(cfg.fop_tg, "Соломія")}, ФОП ${fop.length} на ${money(total(fop))}:\n${fop.map(line).join("\n")}`);
    if (card.length) parts.push(`\n${mention(owner?.tg_id, owner?.name ?? "власник")}, на картку ${card.length} на ${money(total(card))}:\n${card.map(line).join("\n")}`);
    parts.push("\nСкрін оплати надсилай відповіддю на рахунок.");
    const sent = await tg("sendMessage", { chat_id: cfg.chat_id, text: parts.join("\n").slice(0, 4000), parse_mode: "HTML", link_preview_options: { is_disabled: true } });
    if (sent.result?.message_id) next.remind_msg_id = sent.result.message_id;
  }
  await kvSet("oplaty", next);
  await refreshPin(next);
  return fop.length || card.length ? `reminded ${fop.length}+${card.length}` : "nothing unpaid";
}
