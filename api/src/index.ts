import { createServer } from "node:http";
import { getRequestListener } from "@hono/node-server";
import { Hono } from "hono";
import { cors } from "hono/cors";
import "dotenv/config";

import { PORT } from "./config/index";

import {
  handleAddAccount,
  handleDeleteAccount,
  handleListAccounts,
  handleUpdateAccount,
} from "./features/accounts/routes";
import { authMiddleware } from "./features/auth/middleware";
import {
  handleBook,
  handleCancel,
  handleGetBookings,
} from "./features/bookings/routes";
import { handleBulkBook } from "./features/bulk-book/routes";
import {
  handleAddFavorite,
  handleDeleteFavorite,
  handleListFavorites,
  handleUpdateFavorite,
} from "./features/favorites/routes";
import {
  handleAcceptRequest,
  handleGetAllFriendsBookings,
  handleGetFriendBookings,
  handleGetMyProfile,
  handleIncomingRequests,
  handleListFriends,
  handleOutgoingRequests,
  handleRejectRequest,
  handleRemoveFriend,
  handleSearchUsers,
  handleSendRequest,
  handleUpdatePrivacy,
  handleUpdateUsername,
} from "./features/friends/index";
import { handleExportBookings } from "./features/ics-export/routes";
import {
  handleMcpRequest,
  handleOAuthServerMetadata,
  handleProtectedResourceMetadata,
} from "./features/mcp/index.js";
import {
  handleListMcpActivity,
  handleListMcpConnections,
  handleRevokeMcpConnection,
} from "./features/mcp/routes.js";
import { handleGetSchedule } from "./features/schedule/routes";
import { auth } from "./utils/auth";

// ── App setup ────────────────────────────────────────────────────────────────

const app = new Hono();

app.use(
  "*",
  cors({
    origin: (origin) => {
      if (!origin) return undefined;
      if (
        origin === "https://tennis.henriquesf.me" ||
        origin === "https://api.tennis.henriquesf.me"
      )
        return origin;
      if (origin.includes("localhost") || origin.startsWith("http://127.0.0.1"))
        return origin;
      return null;
    },
    allowHeaders: [
      "Content-Type",
      "Authorization",
      "x-request-id",
      "x-correlation-id",
      "x-idempotency-key",
      "x-visitor-id",
    ],
    allowMethods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    credentials: true,
    maxAge: 86400,
  }),
);

// ── Better Auth ──────────────────────────────────────────────────────────────

// Mount Better Auth handler for all auth routes
// The 1.7 OAuth provider answers authorize requests with a JSON
// {redirect: true, url} body (SPA-style). MCP clients open the
// authorize URL as a top-level browser navigation, which would strand
// the user on raw JSON — convert those responses to real redirects.
app.get("/api/auth/oauth2/authorize", async (c) => {
  const res = await auth.handler(c.req.raw);
  const contentType = res.headers.get("content-type") ?? "";
  if (contentType.includes("application/json")) {
    try {
      const data = (await res.clone().json()) as {
        redirect?: boolean;
        url?: string;
      };
      if (data.redirect && typeof data.url === "string") {
        return c.redirect(data.url);
      }
    } catch {
      // Not a redirect payload; fall through to the original response.
    }
  }
  return res;
});
app.on(["POST", "GET"], "/api/auth/*", (c) => auth.handler(c.req.raw));

// ── Protected Routes ─────────────────────────────────────────────────────────

app.use("/api/riotinto-accounts/*", authMiddleware);
app.use("/api/bookings/*", authMiddleware);
app.use("/api/book/*", authMiddleware);
app.use("/api/schedule", authMiddleware);
app.use("/api/favorites/*", authMiddleware);
app.use("/api/bulk-book", authMiddleware);
app.use("/api/friends/*", authMiddleware);
app.use("/api/mcp/*", authMiddleware);

// ── Riotinto Accounts ────────────────────────────────────────────────────────

app.get("/api/riotinto-accounts", handleListAccounts);
app.post("/api/riotinto-accounts", handleAddAccount);
app.delete("/api/riotinto-accounts/:id", handleDeleteAccount);
app.put("/api/riotinto-accounts/:id", handleUpdateAccount);

// ── Bookings ─────────────────────────────────────────────────────────────────

app.get("/api/bookings", handleGetBookings);
app.post("/api/book", handleBook);
app.delete("/api/book", handleCancel);
app.get("/api/bookings/export", handleExportBookings);

// ── Schedule ─────────────────────────────────────────────────────────────────

app.get("/api/schedule", handleGetSchedule);

// ── Favorites ─────────────────────────────────────────────────────────────────

app.get("/api/favorites", handleListFavorites);
app.post("/api/favorites", handleAddFavorite);
app.put("/api/favorites/:id", handleUpdateFavorite);
app.delete("/api/favorites/:id", handleDeleteFavorite);

// ── Bulk Book ─────────────────────────────────────────────────────────────────

app.post("/api/bulk-book", handleBulkBook);

// ── Friends ──────────────────────────────────────────────────────────────────

app.get("/api/friends", handleListFriends);
app.get("/api/friends/search", handleSearchUsers);
app.post("/api/friends/request", handleSendRequest);
app.post("/api/friends/request/:id/accept", handleAcceptRequest);
app.post("/api/friends/request/:id/reject", handleRejectRequest);
app.get("/api/friends/requests/incoming", handleIncomingRequests);
app.get("/api/friends/requests/outgoing", handleOutgoingRequests);
app.delete("/api/friends/:friendId", handleRemoveFriend);
app.get("/api/friends/:friendId/bookings", handleGetFriendBookings);
app.put("/api/friends/privacy", handleUpdatePrivacy);
app.put("/api/friends/username", handleUpdateUsername);
app.get("/api/friends/me", handleGetMyProfile);
app.get("/api/friends/bookings", handleGetAllFriendsBookings);

// ── MCP server (OAuth discovery) ────────────────────────────────────────────
// The /mcp endpoint itself is handled before Hono (see server bootstrap
// below); these well-known documents live at the origin root where MCP
// clients look for them.

app.get(
  "/.well-known/oauth-protected-resource",
  handleProtectedResourceMetadata,
);
app.get(
  "/.well-known/oauth-protected-resource/mcp",
  handleProtectedResourceMetadata,
);
app.get("/.well-known/oauth-authorization-server", handleOAuthServerMetadata);
app.get("/api/mcp/activity", handleListMcpActivity);
app.get("/api/mcp/connections", handleListMcpConnections);
app.delete("/api/mcp/connections/:clientId", handleRevokeMcpConnection);

// ── Health check ─────────────────────────────────────────────────────────────

app.get("/", (c) => c.json({ status: "ok", service: "rio-tinto-api" }));

// ── Start server ─────────────────────────────────────────────────────────────

// The MCP transport speaks Node req/res, so /mcp is branched ahead of
// the Hono listener; everything else goes to Hono as before.
const honoListener = getRequestListener(app.fetch);
const server = createServer((req, res) => {
  const pathname = new URL(req.url ?? "/", "http://localhost").pathname;
  if (pathname === "/mcp") {
    void handleMcpRequest(req, res);
    return;
  }
  honoListener(req, res);
});
server.listen(PORT, () => {
  console.log(`API listening on port ${PORT}`);
});
