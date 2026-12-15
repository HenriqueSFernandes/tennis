import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import {
  getBookings,
  getSchedule,
  listAccounts,
  listFavorites,
} from "../accounts/service.js";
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

  return server;
}
