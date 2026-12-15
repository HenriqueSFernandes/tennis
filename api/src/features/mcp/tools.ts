import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import type { ScheduleSlot } from "../../types/index.js";
import {
  addFavorite,
  book,
  cancel,
  getBookings,
  getSchedule,
  listAccounts,
  listFavorites,
  removeFavorite,
} from "../accounts/service.js";
import {
  onBookingCancelled,
  onBookingSuccess,
} from "../booking-cache/index.js";
import { recordToolCall } from "./audit.js";
import type { McpAuthContext } from "./auth.js";
import { hasScope } from "./auth.js";

// ── Tool helpers ────────────────────────────────────────────────────────────

const DAY_NAMES = [
  "Segunda",
  "Terça",
  "Quarta",
  "Quinta",
  "Sexta",
  "Sábado",
  "Domingo",
];

function isoDate(ddMmYyyy: string): string {
  const [dd, mm, yyyy] = ddMmYyyy.split("-");
  return `${yyyy}-${mm}-${dd}`;
}

function scopeError(scope: string) {
  return {
    isError: true,
    content: [
      {
        type: "text" as const,
        text: `Missing scope: ${scope}. Ask the user to reconnect and grant it.`,
      },
    ],
  };
}

function textResult(text: string) {
  return { content: [{ type: "text" as const, text }] };
}

const weekOffsetSchema = z
  .enum(["this", "next"])
  .default("this")
  .describe("this = current week, next = next week");

const courtIdSchema = z
  .number()
  .int()
  .min(1)
  .max(2)
  .optional()
  .describe("Court number, omit for both courts");

const timeSchema = z
  .string()
  .regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Expected HH:MM")
  .describe("Time as HH:MM");

// ── Write helpers ───────────────────────────────────────────────────────────

type ResolvedAccount =
  | { accountId: string; displayName: string }
  | { error: string };

async function resolveAccountId(
  userId: string,
  accountId?: string,
): Promise<ResolvedAccount> {
  const accounts = await listAccounts(userId);
  if (accounts.length === 0) {
    return { error: "No riotinto.pt accounts configured for this user." };
  }
  if (accountId) {
    const found = accounts.find((a) => a.id === accountId);
    if (!found) {
      return {
        error: `Account not found. Linked accounts: ${accounts
          .map((a) => `${a.displayName} (${a.id})`)
          .join(", ")}`,
      };
    }
    return { accountId: found.id, displayName: found.displayName };
  }
  const first = accounts[0]!;
  return { accountId: first.id, displayName: first.displayName };
}

type ResolvedSlot =
  | { slot: ScheduleSlot; weekOffset: number; courtName: string }
  | { error: string };

async function resolveSlot(
  userId: string,
  courtId: number,
  dateISO: string,
  time: string,
): Promise<ResolvedSlot> {
  for (const weekOffset of [0, 1]) {
    const schedule = await getSchedule(userId, weekOffset);
    if (!schedule) {
      return { error: "No riotinto.pt accounts configured for this user." };
    }
    const court = schedule.courts.find((c) => c.courtId === courtId);
    const slot = court?.slots.find(
      (s) => isoDate(s.date) === dateISO && s.time === time,
    );
    if (slot && court) return { slot, weekOffset, courtName: court.courtName };
  }
  return {
    error: `No slot on Court ${courtId} at ${dateISO} ${time} in this or next week.`,
  };
}

const requiredCourtIdSchema = z
  .number()
  .int()
  .min(1)
  .max(2)
  .describe("Court number: 1 or 2");

const confirmSchema = z
  .literal(true)
  .describe(
    "Must be true. Slides: only pass true after the user explicitly confirmed the action in conversation.",
  );

// ── Server factory ──────────────────────────────────────────────────────────
// Stateless: a fresh server is built per request with the caller's auth
// context, so tools close over userId/scopes instead of session state.

export function createMcpServer(auth: McpAuthContext): McpServer {
  const server = new McpServer({
    name: "rio-tinto",
    version: "0.1.0",
  });

  server.registerTool(
    "list_accounts",
    {
      description:
        "List the riotinto.pt accounts linked to the signed-in user. Use this to know which accounts bookings belong to.",
      inputSchema: {},
      outputSchema: {
        accounts: z.array(
          z.object({
            id: z.string(),
            username: z.string(),
            displayName: z.string(),
          }),
        ),
      },
    },
    async () => {
      const accounts = await listAccounts(auth.userId);
      const mapped = accounts.map((a) => ({
        id: a.id,
        username: a.username,
        displayName: a.displayName,
      }));
      return {
        ...textResult(
          mapped.length
            ? mapped.map((a) => `${a.displayName} (${a.username})`).join("\n")
            : "No riotinto.pt accounts linked.",
        ),
        structuredContent: { accounts: mapped },
      };
    },
  );

  server.registerTool(
    "get_schedule",
    {
      description:
        "Get the weekly schedule for both Rio Tinto courts. Each slot has a status: free, occupied, or yours. Dates are ISO (YYYY-MM-DD).",
      inputSchema: { weekOffset: weekOffsetSchema, courtId: courtIdSchema },
      outputSchema: {
        weekOffset: z.number(),
        courts: z.array(
          z.object({
            courtId: z.number(),
            courtName: z.string(),
            weekDates: z.array(z.string()),
            slots: z.array(
              z.object({
                date: z.string(),
                dayName: z.string(),
                time: z.string(),
                status: z.enum(["free", "occupied", "yours"]),
                bookedByName: z.string().nullable(),
              }),
            ),
          }),
        ),
      },
    },
    async ({ weekOffset, courtId }) => {
      if (!hasScope(auth, "schedule:read")) return scopeError("schedule:read");
      const offset = weekOffset === "next" ? 1 : 0;
      const schedule = await getSchedule(auth.userId, offset);
      if (!schedule) {
        return {
          isError: true,
          content: [
            {
              type: "text" as const,
              text: "No riotinto.pt accounts configured for this user.",
            },
          ],
        };
      }
      const courts = schedule.courts
        .filter((c) => courtId === undefined || c.courtId === courtId)
        .map((c) => ({
          courtId: c.courtId,
          courtName: c.courtName,
          weekDates: c.weekDates.map(isoDate),
          slots: c.slots.map((s) => ({
            date: isoDate(s.date),
            dayName: DAY_NAMES[s.dayIndex] ?? "",
            time: s.time,
            status: s.isOurs
              ? ("yours" as const)
              : s.bookedBy
                ? ("occupied" as const)
                : ("free" as const),
            bookedByName: s.bookedByName,
          })),
        }));
      return {
        ...textResult(
          courts
            .map(
              (c) =>
                `${c.courtName}: ${c.slots.filter((s) => s.status === "free").length} free slots this week`,
            )
            .join("\n"),
        ),
        structuredContent: { weekOffset: offset, courts },
      };
    },
  );

  server.registerTool(
    "find_free_slots",
    {
      description:
        "Find free slots matching constraints: a specific ISO date or weekday, an optional time window, and a number of consecutive slots. Answers 'is court X free at time Y' and 'when is there a free hour'.",
      inputSchema: {
        weekOffset: weekOffsetSchema,
        courtId: courtIdSchema,
        date: z
          .string()
          .regex(/^\d{4}-\d{2}-\d{2}$/, "Expected YYYY-MM-DD")
          .optional()
          .describe("ISO date (YYYY-MM-DD) inside the requested week"),
        dayIndex: z
          .number()
          .int()
          .min(0)
          .max(6)
          .optional()
          .describe("Weekday: 0 = Monday .. 6 = Sunday"),
        fromTime: timeSchema.optional().describe("Earliest slot start, HH:MM"),
        toTime: timeSchema.optional().describe("Latest slot start, HH:MM"),
        durationSlots: z
          .number()
          .int()
          .min(1)
          .max(4)
          .default(1)
          .describe("Consecutive free slots required (1 = one hour)"),
      },
      outputSchema: {
        weekOffset: z.number(),
        matches: z.array(
          z.object({
            courtId: z.number(),
            courtName: z.string(),
            date: z.string(),
            dayName: z.string(),
            startTime: z.string(),
            times: z.array(z.string()),
          }),
        ),
      },
    },
    async ({
      weekOffset,
      courtId,
      date,
      dayIndex,
      fromTime,
      toTime,
      durationSlots,
    }) => {
      if (!hasScope(auth, "schedule:read")) return scopeError("schedule:read");
      const offset = weekOffset === "next" ? 1 : 0;
      const schedule = await getSchedule(auth.userId, offset);
      if (!schedule) {
        return {
          isError: true,
          content: [
            {
              type: "text" as const,
              text: "No riotinto.pt accounts configured for this user.",
            },
          ],
        };
      }

      const matches: {
        courtId: number;
        courtName: string;
        date: string;
        dayName: string;
        startTime: string;
        times: string[];
      }[] = [];

      for (const court of schedule.courts) {
        if (courtId !== undefined && court.courtId !== courtId) continue;
        const byDate = new Map<string, typeof court.slots>();
        for (const slot of court.slots) {
          const list = byDate.get(slot.date) ?? [];
          list.push(slot);
          byDate.set(slot.date, list);
        }
        for (const [slotDate, slots] of byDate) {
          const sorted = [...slots].sort(
            (a, b) => a.turno - b.turno || a.hora - b.hora,
          );
          const dayIdx = sorted[0]?.dayIndex;
          if (dayIdx === undefined) continue;
          if (date !== undefined && isoDate(slotDate) !== date) continue;
          if (dayIndex !== undefined && dayIdx !== dayIndex) continue;
          for (let i = 0; i + durationSlots <= sorted.length; i++) {
            const window = sorted.slice(i, i + durationSlots);
            if (window.some((s) => s.bookedBy !== null || s.isOurs)) continue;
            const times = window.map((s) => s.time);
            if (fromTime && times[0]! < fromTime) continue;
            if (toTime && times[times.length - 1]! > toTime) continue;
            matches.push({
              courtId: court.courtId,
              courtName: court.courtName,
              date: isoDate(slotDate),
              dayName: DAY_NAMES[dayIdx] ?? "",
              startTime: times[0]!,
              times,
            });
            if (matches.length >= 25) break;
          }
          if (matches.length >= 25) break;
        }
        if (matches.length >= 25) break;
      }

      const weekRange = schedule.courts[0]
        ? `${isoDate(schedule.courts[0].weekDates[0]!)} .. ${isoDate(schedule.courts[0].weekDates[6]!)}`
        : "";
      return {
        ...textResult(
          matches.length
            ? matches
                .map(
                  (m) =>
                    `${m.courtName} ${m.dayName} ${m.date} ${m.startTime} (${m.times.join(", ")})`,
                )
                .join("\n")
            : `No free slots match. Week range: ${weekRange}.`,
        ),
        structuredContent: { weekOffset: offset, matches },
      };
    },
  );

  server.registerTool(
    "list_my_bookings",
    {
      description:
        "List the signed-in user's current riotinto.pt bookings across all linked accounts.",
      inputSchema: {},
      outputSchema: {
        bookings: z.array(
          z.object({
            accountId: z.string(),
            displayName: z.string(),
            courtId: z.number(),
            date: z.string(),
            time: z.string(),
          }),
        ),
      },
    },
    async () => {
      if (!hasScope(auth, "bookings:read")) return scopeError("bookings:read");
      const rows = (await getBookings(auth.userId)) as {
        accountId: string;
        displayName: string;
        courtId: number;
        booking: { date: string; time: string };
      }[];
      const bookings = rows.map((r) => ({
        accountId: r.accountId,
        displayName: r.displayName,
        courtId: r.courtId,
        date: r.booking.date,
        time: r.booking.time,
      }));
      return {
        ...textResult(
          bookings.length
            ? bookings
                .map(
                  (b) =>
                    `${b.displayName} — Court ${b.courtId} ${b.date} ${b.time}`,
                )
                .join("\n")
            : "No current bookings.",
        ),
        structuredContent: { bookings },
      };
    },
  );

  server.registerTool(
    "list_favorites",
    {
      description:
        "List the signed-in user's favourite recurring slots (court, weekday, time).",
      inputSchema: {},
      outputSchema: {
        favorites: z.array(
          z.object({
            id: z.string(),
            name: z.string().nullable(),
            accountId: z.string(),
            courtId: z.number(),
            dayName: z.string(),
            time: z.string(),
          }),
        ),
      },
    },
    async () => {
      if (!hasScope(auth, "favorites:read"))
        return scopeError("favorites:read");
      const rows = await listFavorites(auth.userId);
      const favorites = rows.map((f) => ({
        id: f.id,
        name: f.name,
        accountId: f.accountId,
        courtId: f.courtId,
        dayName: DAY_NAMES[f.dayOfWeek] ?? "",
        time: f.time,
      }));
      return {
        ...textResult(
          favorites.length
            ? favorites
                .map(
                  (f) =>
                    `${f.name ?? "Favourite"} — Court ${f.courtId} ${f.dayName} ${f.time}`,
                )
                .join("\n")
            : "No favourites saved.",
        ),
        structuredContent: { favorites },
      };
    },
  );

  // ── Write tools (bookings:write / favorites:write, audited) ─────────────

  server.registerTool(
    "book_slot",
    {
      description:
        "Book a free slot for the user. ALWAYS confirm with the user first: summarise court, date, time and account, wait for a yes, then call with confirm=true. If accountId is omitted, the first linked account is used — name it in your confirmation summary.",
      inputSchema: {
        courtId: requiredCourtIdSchema,
        date: z
          .string()
          .regex(/^\d{4}-\d{2}-\d{2}$/, "Expected YYYY-MM-DD")
          .describe("ISO date YYYY-MM-DD, this or next week"),
        time: timeSchema.describe("Slot start time HH:MM"),
        accountId: z
          .string()
          .optional()
          .describe(
            "Linked account id from list_accounts; omit to use the first linked account",
          ),
        confirm: confirmSchema,
      },
      outputSchema: {
        status: z.enum(["booked", "already_booked"]),
        courtId: z.number(),
        courtName: z.string(),
        date: z.string(),
        dayName: z.string(),
        time: z.string(),
        accountId: z.string(),
        displayName: z.string(),
      },
    },
    async ({ courtId, date, time, accountId, confirm: _confirm }) => {
      const args = { courtId, date, time, accountId: accountId ?? null };
      if (!hasScope(auth, "bookings:write")) {
        await recordToolCall(
          auth,
          "book_slot",
          args,
          false,
          "Missing scope: bookings:write",
        );
        return scopeError("bookings:write");
      }
      const fail = async (msg: string) => {
        await recordToolCall(auth, "book_slot", args, false, msg);
        return {
          isError: true,
          content: [{ type: "text" as const, text: msg }],
        };
      };
      const resolved = await resolveAccountId(auth.userId, accountId);
      if ("error" in resolved) return fail(resolved.error);
      const slotRes = await resolveSlot(auth.userId, courtId, date, time);
      if ("error" in slotRes) return fail(slotRes.error);
      const { slot, weekOffset, courtName } = slotRes;
      const dayName = DAY_NAMES[slot.dayIndex] ?? "";
      if (slot.isOurs && slot.ourAccountId === resolved.accountId) {
        await recordToolCall(auth, "book_slot", args, true);
        return {
          ...textResult(
            `Already booked: Court ${courtId} ${dayName} ${date} ${time} (${resolved.displayName}).`,
          ),
          structuredContent: {
            status: "already_booked" as const,
            courtId,
            courtName,
            date,
            dayName,
            time,
            accountId: resolved.accountId,
            displayName: resolved.displayName,
          },
        };
      }
      if (slot.bookedBy) {
        return fail(
          `That slot is now occupied${slot.bookedByName ? ` by ${slot.bookedByName}` : ""}.`,
        );
      }
      const result = await book(
        auth.userId,
        resolved.accountId,
        courtId,
        slot.date,
        slot.dayIndex,
        slot.turno,
        slot.hora,
        weekOffset,
      );
      if (!result.success) return fail(result.error ?? "Booking failed");
      await onBookingSuccess(
        resolved.accountId,
        courtId,
        slot.date,
        slot.dayIndex,
        String(slot.turno),
        String(slot.hora),
        time,
        weekOffset,
      );
      await recordToolCall(auth, "book_slot", args, true);
      return {
        ...textResult(
          `Booked Court ${courtId} (${courtName}) on ${dayName} ${date} at ${time} for ${resolved.displayName}.`,
        ),
        structuredContent: {
          status: "booked" as const,
          courtId,
          courtName,
          date,
          dayName,
          time,
          accountId: resolved.accountId,
          displayName: resolved.displayName,
        },
      };
    },
  );

  server.registerTool(
    "cancel_booking",
    {
      description:
        "Cancel one of the user's bookings. ALWAYS confirm with the user first: summarise court, date, time and account, wait for a yes, then call with confirm=true.",
      inputSchema: {
        courtId: requiredCourtIdSchema,
        date: z
          .string()
          .regex(/^\d{4}-\d{2}-\d{2}$/, "Expected YYYY-MM-DD")
          .describe("ISO date YYYY-MM-DD, this or next week"),
        time: timeSchema.describe("Slot start time HH:MM"),
        accountId: z
          .string()
          .optional()
          .describe(
            "Linked account id from list_accounts; omit to use whichever account holds the booking",
          ),
        confirm: confirmSchema,
      },
      outputSchema: {
        status: z.literal("cancelled"),
        courtId: z.number(),
        courtName: z.string(),
        date: z.string(),
        dayName: z.string(),
        time: z.string(),
        accountId: z.string(),
        displayName: z.string(),
      },
    },
    async ({ courtId, date, time, accountId, confirm: _confirm }) => {
      const args = { courtId, date, time, accountId: accountId ?? null };
      if (!hasScope(auth, "bookings:write")) {
        await recordToolCall(
          auth,
          "cancel_booking",
          args,
          false,
          "Missing scope: bookings:write",
        );
        return scopeError("bookings:write");
      }
      const fail = async (msg: string) => {
        await recordToolCall(auth, "cancel_booking", args, false, msg);
        return {
          isError: true,
          content: [{ type: "text" as const, text: msg }],
        };
      };
      const slotRes = await resolveSlot(auth.userId, courtId, date, time);
      if ("error" in slotRes) return fail(slotRes.error);
      const { slot, weekOffset, courtName } = slotRes;
      const dayName = DAY_NAMES[slot.dayIndex] ?? "";
      if (!slot.isOurs) {
        return fail(
          `You have no booking on Court ${courtId} ${dayName} ${date} ${time}.`,
        );
      }
      if (accountId && slot.ourAccountId && accountId !== slot.ourAccountId) {
        return fail(
          "That slot is booked by a different linked account than the one specified.",
        );
      }
      let accountIdToUse = slot.ourAccountId ?? accountId;
      let displayName = slot.bookedByName ?? "";
      if (!accountIdToUse) {
        const resolved = await resolveAccountId(auth.userId, accountId);
        if ("error" in resolved) return fail(resolved.error);
        accountIdToUse = resolved.accountId;
        displayName = resolved.displayName;
      } else if (!displayName) {
        const accounts = await listAccounts(auth.userId);
        displayName =
          accounts.find((a) => a.id === accountIdToUse)?.displayName ?? "";
      }
      const result = await cancel(
        auth.userId,
        accountIdToUse,
        courtId,
        slot.date,
        slot.dayIndex,
        slot.turno,
        slot.hora,
        weekOffset,
      );
      if (!result.success) return fail(result.error ?? "Cancel failed");
      await onBookingCancelled(
        accountIdToUse,
        courtId,
        slot.date,
        String(slot.hora),
      );
      await recordToolCall(auth, "cancel_booking", args, true);
      return {
        ...textResult(
          `Cancelled Court ${courtId} (${courtName}) on ${dayName} ${date} at ${time}${displayName ? ` (${displayName})` : ""}.`,
        ),
        structuredContent: {
          status: "cancelled" as const,
          courtId,
          courtName,
          date,
          dayName,
          time,
          accountId: accountIdToUse,
          displayName,
        },
      };
    },
  );

  server.registerTool(
    "add_favorite",
    {
      description:
        "Save a recurring weekly slot as a favourite for the user. Confirm with the user first if unsure; pass confirm=true once they agree.",
      inputSchema: {
        courtId: requiredCourtIdSchema,
        dayIndex: z
          .number()
          .int()
          .min(0)
          .max(6)
          .describe("Weekday: 0 = Monday .. 6 = Sunday"),
        time: timeSchema.describe("Slot start time HH:MM"),
        accountId: z
          .string()
          .optional()
          .describe(
            "Linked account id from list_accounts; omit to use the first linked account",
          ),
        name: z
          .string()
          .optional()
          .describe("Optional label, e.g. 'Tuesday padel crew'"),
        confirm: confirmSchema,
      },
      outputSchema: {
        id: z.string(),
        name: z.string().nullable(),
        courtId: z.number(),
        dayName: z.string(),
        time: z.string(),
        accountId: z.string(),
      },
    },
    async ({ courtId, dayIndex, time, accountId, name, confirm: _confirm }) => {
      const args = {
        courtId,
        dayIndex,
        time,
        accountId: accountId ?? null,
        name: name ?? null,
      };
      if (!hasScope(auth, "favorites:write")) {
        await recordToolCall(
          auth,
          "add_favorite",
          args,
          false,
          "Missing scope: favorites:write",
        );
        return scopeError("favorites:write");
      }
      const fail = async (msg: string) => {
        await recordToolCall(auth, "add_favorite", args, false, msg);
        return {
          isError: true,
          content: [{ type: "text" as const, text: msg }],
        };
      };
      const resolved = await resolveAccountId(auth.userId, accountId);
      if ("error" in resolved) return fail(resolved.error);
      const result = await addFavorite(
        auth.userId,
        resolved.accountId,
        courtId,
        dayIndex,
        time,
        name,
      );
      if (!("favorite" in result)) return fail(result.error);
      const favorite = result.favorite;
      if (!favorite) return fail("Failed to save favourite.");
      await recordToolCall(auth, "add_favorite", args, true);
      const dayName = DAY_NAMES[dayIndex] ?? "";
      return {
        ...textResult(
          `Favourite saved: Court ${courtId} ${dayName} ${time}${name ? ` (${name})` : ""}.`,
        ),
        structuredContent: {
          id: favorite.id,
          name: favorite.name,
          courtId: favorite.courtId,
          dayName,
          time: favorite.time,
          accountId: resolved.accountId,
        },
      };
    },
  );

  server.registerTool(
    "remove_favorite",
    {
      description:
        "Remove a saved favourite by id (from list_favorites). ALWAYS confirm with the user first, then call with confirm=true.",
      inputSchema: {
        id: z.string().describe("Favourite id from list_favorites"),
        confirm: confirmSchema,
      },
      outputSchema: {
        removedId: z.string(),
        name: z.string().nullable(),
        courtId: z.number(),
        dayName: z.string(),
        time: z.string(),
      },
    },
    async ({ id, confirm: _confirm }) => {
      const args = { id };
      if (!hasScope(auth, "favorites:write")) {
        await recordToolCall(
          auth,
          "remove_favorite",
          args,
          false,
          "Missing scope: favorites:write",
        );
        return scopeError("favorites:write");
      }
      const fail = async (msg: string) => {
        await recordToolCall(auth, "remove_favorite", args, false, msg);
        return {
          isError: true,
          content: [{ type: "text" as const, text: msg }],
        };
      };
      const favorites = await listFavorites(auth.userId);
      const favorite = favorites.find((f) => f.id === id);
      if (!favorite) return fail(`Favourite ${id} not found.`);
      await removeFavorite(auth.userId, id);
      await recordToolCall(auth, "remove_favorite", args, true);
      const dayName = DAY_NAMES[favorite.dayOfWeek] ?? "";
      return {
        ...textResult(
          `Favourite removed: Court ${favorite.courtId} ${dayName} ${favorite.time}.`,
        ),
        structuredContent: {
          removedId: id,
          name: favorite.name,
          courtId: favorite.courtId,
          dayName,
          time: favorite.time,
        },
      };
    },
  );

  return server;
}
