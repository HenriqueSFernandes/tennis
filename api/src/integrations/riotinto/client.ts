/**
 * Proxy client for www.riotinto.pt com_agenda booking system.
 *
 * All API calls on the site use JSONP. We handle this by:
 * 1. Sending a fixed callback name ("cb")
 * 2. Receiving a text response like: cb({...})
 * 3. Stripping the wrapper and parsing the inner JSON
 */

import { clearSession, getCachedSession, saveSession } from "../../core/db";
import type {
  CachedSession,
  CourtSchedule,
  ScheduleSlot,
} from "../../types/index";

const BASE_URL = "https://www.riotinto.pt";
const CALLBACK = "cb";

// ── JSONP response parser ─────────────────────────────────────────────────────

function parseJsonp(text: string): unknown {
  const firstParen = text.indexOf("(");
  const lastParen = text.lastIndexOf(")");

  if (firstParen === -1) {
    throw new Error(
      `No parenthesis found in JSONP response: ${text.slice(0, 100)}`,
    );
  }

  if (lastParen === -1 || lastParen < firstParen) {
    throw new Error(
      `Truncated JSONP response (length=${text.length}, startsWithParen=${text.startsWith("(")}): ${text.slice(0, 200)}`,
    );
  }

  const jsonStr = text.slice(firstParen + 1, lastParen);
  return JSON.parse(jsonStr);
}

// ── Cookie helpers ────────────────────────────────────────────────────────────

function extractCookies(headers: Headers): string {
  const setCookieHeaders =
    (headers as unknown as { getSetCookie?(): string[] }).getSetCookie?.() ??
    (headers.get("set-cookie") ? [headers.get("set-cookie")!] : []);

  return setCookieHeaders
    .map((h) => h.split(";")[0]?.trim() ?? "")
    .filter(Boolean)
    .join("; ");
}

function mergeCookies(existing: string, incoming: string): string {
  const map = new Map<string, string>();
  for (const pair of existing.split(";")) {
    const [k, v] = pair.trim().split("=");
    if (k) map.set(k.trim(), v?.trim() ?? "");
  }
  for (const pair of incoming.split(";")) {
    const [k, v] = pair.trim().split("=");
    if (k) map.set(k.trim(), v?.trim() ?? "");
  }
  return Array.from(map.entries())
    .map(([k, v]) => `${k}=${v}`)
    .join("; ");
}

// ── Login ─────────────────────────────────────────────────────────────────────

async function login(
  username: string,
  password: string,
): Promise<CachedSession> {
  const getResp = await fetch(`${BASE_URL}/area-reservada`, {
    headers: {
      "User-Agent": "Mozilla/5.0 (compatible; RioTintoApp/1.0)",
      Accept: "text/html",
    },
    redirect: "follow",
  });

  const html = await getResp.text();
  let cookies = extractCookies(getResp.headers);

  const csrfMatch = html.match(/"csrf\.token"\s*:\s*"([a-f0-9]+)"/);
  if (!csrfMatch?.[1]) {
    throw new Error("Could not extract CSRF token from login page");
  }
  const csrfToken = csrfMatch[1];

  const body = new URLSearchParams({
    username,
    password,
    remember: "yes",
    return: "",
    [csrfToken]: "1",
  });

  const postResp = await fetch(`${BASE_URL}/area-reservada?task=user.login`, {
    method: "POST",
    headers: {
      "User-Agent": "Mozilla/5.0 (compatible; RioTintoApp/1.0)",
      "Content-Type": "application/x-www-form-urlencoded",
      Cookie: cookies,
      Referer: `${BASE_URL}/area-reservada`,
    },
    body: body.toString(),
    redirect: "manual",
  });

  const newCookies = extractCookies(postResp.headers);
  cookies = mergeCookies(cookies, newCookies);

  if (!cookies.includes("joomla_user_state=logged_in")) {
    throw new Error("Login failed: joomla_user_state not set to logged_in");
  }

  const bookingResp = await fetch(`${BASE_URL}/reservas-campos`, {
    headers: {
      "User-Agent": "Mozilla/5.0 (compatible; RioTintoApp/1.0)",
      Cookie: cookies,
    },
    redirect: "follow",
  });

  const bookingHtml = await bookingResp.text();
  const bookingCsrfMatch = bookingHtml.match(
    /"csrf\.token"\s*:\s*"([a-f0-9]+)"/,
  );
  const bookingCsrf = bookingCsrfMatch?.[1] ?? csrfToken;

  const useridMatch = bookingHtml.match(/var\s+userid\s*=\s*(\d+)/);
  const userId = useridMatch?.[1] ?? "0";

  const freshCookies = extractCookies(bookingResp.headers);
  if (freshCookies) cookies = mergeCookies(cookies, freshCookies);

  return { cookies, csrfToken: bookingCsrf, userId, cachedAt: Date.now() };
}

// ── Credential verification ──────────────────────────────────────────────────

export async function verifyCredentials(
  username: string,
  password: string,
): Promise<boolean> {
  try {
    await login(username, password);
    return true;
  } catch {
    return false;
  }
}

// ── Session management ──────────────────────────────────────────────────────

export async function getSession(
  accountId: string,
  username: string,
  password: string,
): Promise<CachedSession> {
  const cached = await getCachedSession(accountId);
  if (cached) return cached;

  const session = await login(username, password);
  await saveSession(accountId, session);
  return session;
}

export function invalidateSession(accountId: string): void {
  clearSession(accountId);
}

// ── JSONP POST helper ─────────────────────────────────────────────────────────

async function jsonpPost(
  urlPath: string,
  session: CachedSession,
  params: Record<string, string>,
): Promise<unknown> {
  const body = new URLSearchParams({ token: session.csrfToken, ...params });
  const url = `${BASE_URL}${urlPath}&callback=${CALLBACK}`;

  const resp = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
      Cookie: session.cookies,
      "User-Agent": "Mozilla/5.0 (compatible; RioTintoApp/1.0)",
      "X-Requested-With": "XMLHttpRequest",
      Referer: `${BASE_URL}/reservas-campos`,
    },
    body: body.toString(),
  });

  const text = await resp.text();

  if (!resp.ok) {
    throw new Error(
      `Riotinto request failed: ${resp.status} ${resp.statusText}`,
    );
  }

  if (text.length < 10) {
    throw new Error(
      `Riotinto returned empty/too short response (${text.length} bytes)`,
    );
  }

  return parseJsonp(text);
}

// ── getDadosLocal types ───────────────────────────────────────────────────────

interface DadosLocalResponse {
  idlocal: number;
  local: {
    id: string;
    nome: string;
    horario: unknown[];
    segunda: string;
    terca: string;
    quarta: string;
    quinta: string;
    sexta: string;
    sabado: string;
    domingo: string;
  };
  reserva_actual: null | {
    user: string;
    obs: string;
    nome: string;
    telefone: string;
    datareserva: string;
    turnoreserva: string;
    ordemreserva: string;
  };
}

const DAY_KEYS = [
  "segunda",
  "terca",
  "quarta",
  "quinta",
  "sexta",
  "sabado",
  "domingo",
] as const;

interface DaySchedule {
  horainicio: string[];
  quantreservas: string[];
  duracao: string[];
}

function parseDaySchedule(raw: string): DaySchedule {
  return JSON.parse(raw) as DaySchedule;
}

function buildDaySlots(
  daySchedule: DaySchedule,
): { time: string; turno: number; hora: number }[] {
  const slots: { time: string; turno: number; hora: number }[] = [];
  daySchedule.horainicio.forEach((startTime, turnoIdx) => {
    const count = parseInt(daySchedule.quantreservas[turnoIdx] ?? "0", 10);
    const duration = parseInt(daySchedule.duracao[turnoIdx] ?? "60", 10);
    const [hh, mm] = startTime.split(":").map(Number);
    for (let i = 0; i < count; i++) {
      const totalMins = (hh ?? 0) * 60 + (mm ?? 0) + i * duration;
      const slotH = Math.floor(totalMins / 60)
        .toString()
        .padStart(2, "0");
      const slotM = (totalMins % 60).toString().padStart(2, "0");
      slots.push({ time: `${slotH}:${slotM}`, turno: turnoIdx, hora: i });
    }
  });
  return slots;
}

type RawReservasResponse =
  | false
  | {
      reservas: Array<{
        data: string;
        reservas: Array<{
          turnoreserva: string;
          ordemreserva: string;
          user: string;
          username: string;
          nome: string;
          telefone: string;
          obs: string;
          compareceu: string;
        }>;
      }>;
    };

// ── Public API ───────────────────────────────────────────────────────────────

export async function getCourtSchedule(
  accountId: string,
  username: string,
  password: string,
  courtId: number,
  weekOffset: number,
  ourUsers: Map<string, string>,
): Promise<CourtSchedule> {
  const session = await getSession(accountId, username, password);

  const targetDate = new Date();
  targetDate.setDate(targetDate.getDate() + weekOffset * 7);

  const queryDow = targetDate.getDay();
  const queryMondayOffset = queryDow === 0 ? -6 : 1 - queryDow;
  const queryMonday = new Date(targetDate);
  queryMonday.setDate(targetDate.getDate() + queryMondayOffset);
  const queryMondayYear = queryMonday.getFullYear();
  const queryMondayMonth = queryMonday.getMonth() + 1;
  const queryMondayDay = queryMonday.getDate();
  const isoDate = `${queryMondayYear}-${String(queryMondayMonth).padStart(2, "0")}-${String(queryMondayDay).padStart(2, "0")}`;

  const dadosRaw = (await jsonpPost(
    "/index.php?option=com_agenda&task=ajax.getDadosLocal&format=json",
    session,
    { idlocal: courtId.toString(), source: "sitefe" },
  )) as DadosLocalResponse;

  const reservasRaw = (await jsonpPost(
    "/index.php?option=com_agenda&task=ajax.getReservasLocal&format=json",
    session,
    { idlocal: courtId.toString(), day: isoDate },
  )) as RawReservasResponse;

  const bookedMap = new Map<
    string,
    { user: string; username: string; nome: string }
  >();

  if (reservasRaw !== false && reservasRaw.reservas) {
    reservasRaw.reservas.forEach((day) => {
      for (const r of day.reservas) {
        const key = `${day.data}-${r.turnoreserva}-${r.ordemreserva}`;
        bookedMap.set(key, {
          user: r.user,
          username: r.username,
          nome: r.nome,
        });
      }
    });
  }

  const weekDates: string[] = [];
  const dow = targetDate.getDay();
  const mondayOffset = dow === 0 ? -6 : 1 - dow;
  for (let i = 0; i < 7; i++) {
    const d = new Date(targetDate);
    d.setDate(targetDate.getDate() + mondayOffset + i);
    const dd = d.getDate().toString().padStart(2, "0");
    const mm = (d.getMonth() + 1).toString().padStart(2, "0");
    weekDates.push(`${dd}-${mm}-${d.getFullYear()}`);
  }

  const slots: ScheduleSlot[] = [];
  DAY_KEYS.forEach((dayKey, dayIndex) => {
    const rawDay = dadosRaw.local[dayKey];
    if (!rawDay) return;
    const daySchedule = parseDaySchedule(rawDay);
    const daySlots = buildDaySlots(daySchedule);
    const slotDate = weekDates[dayIndex] ?? "";
    const [dd, mm, yyyy] = slotDate.split("-");
    const isoDateForMap = dd && mm && yyyy ? `${yyyy}-${mm}-${dd}` : "";
    for (const s of daySlots) {
      const key = `${isoDateForMap}-${s.turno}-${s.hora}`;
      const booking = bookedMap.get(key) ?? null;
      slots.push({
        time: s.time,
        turno: s.turno,
        hora: s.hora,
        date: slotDate,
        dayIndex,
        bookedBy: booking?.username ?? null,
        bookedByName: booking?.nome ?? null,
        isOurs: booking !== null && ourUsers.has(booking.user),
        ourAccountId:
          booking !== null ? (ourUsers.get(booking.user) ?? null) : null,
      });
    }
  });

  // riotinto.pt labels its venues "Court de Ténis N" — display them as
  // "Court N".
  const courtName = dadosRaw.local.nome
    .replace(/\s+de\s+T[ée]nis\s+/gi, " ")
    .trim();

  return { courtId, courtName, weekDates, slots };
}

// Convert "DD-MM-YYYY" → "YYYY-MM-DD" for the changeReserva data parameter
function toIsoDate(ddmmyyyy: string): string {
  const [dd, mm, yyyy] = ddmmyyyy.split("-");
  return dd && mm && yyyy ? `${yyyy}-${mm}-${dd}` : ddmmyyyy;
}

export async function makeBooking(
  accountId: string,
  username: string,
  password: string,
  displayName: string,
  phone: string,
  courtId: number,
  date: string,
  dayIndex: number,
  turno: number,
  hora: number,
  semana: number,
): Promise<{ success: boolean; message?: string }> {
  const session = await getSession(accountId, username, password);

  const raw = (await jsonpPost(
    "/index.php?option=com_agenda&task=ajax.changeReserva&format=json",
    session,
    {
      idlocal: courtId.toString(),
      data: toIsoDate(date),
      semana: semana.toString(),
      dia: dayIndex.toString(),
      turno: turno.toString(),
      hora: hora.toString(),
      nome: displayName,
      telefone: phone,
      obs: "",
      reservar: "1",
    },
  )) as { success: boolean; message?: string };

  if (!raw.success && raw.message?.toLowerCase().includes("sessão")) {
    invalidateSession(accountId);
  }

  return raw;
}

export async function cancelBooking(
  accountId: string,
  username: string,
  password: string,
  displayName: string,
  phone: string,
  courtId: number,
  date: string,
  dayIndex: number,
  turno: number,
  hora: number,
  semana: number,
): Promise<{ success: boolean; message?: string }> {
  const session = await getSession(accountId, username, password);

  const raw = (await jsonpPost(
    "/index.php?option=com_agenda&task=ajax.changeReserva&format=json",
    session,
    {
      idlocal: courtId.toString(),
      data: toIsoDate(date),
      semana: semana.toString(),
      dia: dayIndex.toString(),
      turno: turno.toString(),
      hora: hora.toString(),
      nome: displayName,
      telefone: phone,
      obs: "",
      reservar: "0",
    },
  )) as { success: boolean; message?: string };

  if (!raw.success && raw.message?.toLowerCase().includes("sessão")) {
    invalidateSession(accountId);
  }

  return raw;
}

export interface ResolvedBooking {
  nome: string;
  date: string;
  time: string;
}

export async function getCurrentBooking(
  accountId: string,
  username: string,
  password: string,
  courtId: number,
): Promise<ResolvedBooking | null> {
  const session = await getSession(accountId, username, password);

  const dados = (await jsonpPost(
    "/index.php?option=com_agenda&task=ajax.getDadosLocal&format=json",
    session,
    { idlocal: courtId.toString(), source: "sitefe" },
  )) as DadosLocalResponse;

  const raw = dados.reserva_actual;
  if (!raw) return null;

  const [y, m, d] = raw.datareserva.split("-");
  const date = y && m && d ? `${d}-${m}-${y}` : "";

  const turnoIdx = parseInt(raw.turnoreserva, 10);
  // ordemreserva is already the 0-based sub-slot index (same as the
  // hora used when booking); subtracting 1 reports the previous hour.
  const horaIdx = parseInt(raw.ordemreserva, 10);
  let time = "";
  for (const dayKey of DAY_KEYS) {
    const rawDay = dados.local[dayKey];
    if (!rawDay) continue;
    const daySchedule = parseDaySchedule(rawDay);
    const slots = buildDaySlots(daySchedule);
    const match = slots.find((s) => s.turno === turnoIdx && s.hora === horaIdx);
    if (match) {
      time = match.time;
      break;
    }
  }

  return {
    nome: raw.nome,
    date,
    time,
  };
}
