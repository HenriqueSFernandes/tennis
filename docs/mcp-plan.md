# MCP server plan

Status: draft, not implemented. Decisions locked 2026-12-13:

- Remote Streamable HTTP only (no local stdio shim).
- Read-only tools for v1: check slots, read my bookings, list accounts/favorites.
- Authentication via OAuth 2.1 (see flow below), not API keys.
- Friends' bookings deferred to a later phase.

## How the OAuth flow works (for this app)

OAuth here has three actors. The MCP client is the AI assistant
(Claude Code, Claude desktop/web connectors, Cursor, ...). The MCP
server is a new endpoint on our API. The authorization server is
Better Auth, which already ships an `mcp` plugin purpose-built for
this: it publishes the discovery documents, the authorize/token/
register endpoints, JWKS keys for signing tokens, and a consent
endpoint. We do not hand-roll any crypto.

1. The assistant connects to `POST https://api.tennis.henriquesf.me/mcp`
   without a token. We answer `401` with
   `WWW-Authenticate: Bearer resource_metadata="https://api.tennis.henriquesf.me/.well-known/oauth-protected-resource"`.
   That header is how the client learns where the sign-in paperwork lives.
2. The client fetches that protected-resource metadata (RFC 9728):
   our resource identifier (`https://api.tennis.henriquesf.me/mcp`),
   the authorization server URL, supported scopes, and the JWKS URI.
3. The client fetches the authorization server metadata
   (`/.well-known/oauth-authorization-server`): authorize endpoint,
   token endpoint, registration endpoint.
4. The client registers itself (dynamic client registration,
   RFC 7591, via the plugin's register endpoint) and gets a `client_id`.
   No human action yet.
5. The client opens the user's browser at the authorize endpoint with
   PKCE (`code_challenge`), the requested scopes, and
   `resource=https://api.tennis.henriquesf.me/mcp` (RFC 8707 resource
   indicator, so tokens are minted for this server only).
6. Better Auth sees there is no session and redirects to our login page
   (`loginPage` option). After sign-in it shows a consent screen
   (the plugin's `/oauth2/consent` endpoint; we build a small page in
   the frontend that lists the client and scopes and posts accept).
7. On approval, the browser returns to the client with a one-time
   `code`. The client exchanges it at the token endpoint with the PKCE
   verifier and receives a short-lived access token (JWT signed by
   Better Auth, `aud` = our MCP resource, carrying the granted scopes
   and the user as subject) plus a refresh token.
8. The client calls `/mcp` with `Authorization: Bearer <access token>`.
   On every request we verify signature against the published JWKS,
   check `aud`, expiry, and scope, and derive `userId` from the token
   subject. Tools then run against the existing service layer
   (`getSchedule`, `getBookings`, ...) scoped to that user, exactly as
   if the session middleware had resolved them.
9. When the access token expires the client uses the refresh token
   grant. Revoking a client (deleting its OAuth application / tokens)
   kills access immediately, per client, without touching the user's
   password or other connections.

Why this over API keys: no long-lived secret gets copy-pasted into
config files, tokens are short-lived and audience-bound, each
assistant gets its own revocable grant, and remote connectors in
Claude/ChatGPT-style clients require this flow anyway (in their UI it
collapses to a "sign in" button).

Known wrinkle: newer MCP clients may prefer Client ID Metadata
Documents (CIMD) over dynamic registration. The Better Auth plugin
register endpoint covers DCR; CIMD support is a check during
implementation, not a design blocker.

## v1 tools (read-only)

All tools return `structuredContent` matching a zod output schema, and
dates are emitted in ISO format alongside the API's `DD-MM-YYYY`.

- `list_accounts` — linked riotinto.pt accounts (nicknames only; never
  credentials or session cookies). Backed by `listAccounts`.
- `get_schedule` — `weekOffset` 0 or 1 (this/next week, maybe
  `courtId` filter). Backed by `getSchedule`, so it rides the existing
  90s scrape cache.
- `find_free_slots` — the "is slot X free" tool: day and/or time
  window, duration in consecutive slots, returns matching free slots
  across both courts. Derived from `getSchedule`.
- `list_my_bookings` — upcoming bookings across linked accounts.
  Backed by `getBookings` / availability helpers.
- `list_favorites` — saved favorite slots. Backed by `listFavorites`.

Resources (cheap context snapshots): `rio-tinto://schedule/this-week`,
`rio-tinto://bookings/upcoming`.

Deferred: write tools (`book_slot`, `cancel_booking`, favorites
mutation, bulk book), friends' bookings, prompts.

## Endpoints

- `POST /mcp` — the MCP server (Streamable HTTP, stateless).
- `GET /.well-known/oauth-protected-resource` — RFC 9728 metadata,
  served by our API (or proxied to the plugin's), pointing at the
  Better Auth authorization server.
- Better Auth plugin endpoints under the auth base path:
  authorize, token, register, JWKS, authorization-server metadata,
  consent. No new route code; the plugin registers them.

## Implementation steps

1. **Auth**: add Better Auth's `mcp` plugin to `api/src/utils/auth.ts`
   with `loginPage: "https://tennis.henriquesf.me/login"` and
   `resource: "https://api.tennis.henriquesf.me/mcp"`, scopes
   `schedule:read bookings:read favorites:read` (plus `openid` as the
   plugin requires). Run the Prisma migration for the plugin's
   OAuth application / access token / consent tables.
2. **Deps**: add `@modelcontextprotocol/sdk` to `api/`. (JWT
   verification via `jose`, already in Better Auth's dependency tree;
   confirm direct dependency before use.)
3. **Server**: new `api/src/features/mcp/`:
   - `server.ts` builds an `McpServer`, registers the read tools from
     `tools.ts`, and mounts a stateless Streamable HTTP transport.
     Integration note: the SDK transport speaks Node `req`/`res`, so
     run a small Express app for `/mcp` alongside the Hono app in the
     API process; both share the Prisma client and services.
   - `auth.ts` is the token gate in front of the transport: missing or
     invalid token → 401 + `WWW-Authenticate` pointer; valid token →
     `userId` + scopes attached for tool handlers; out-of-scope tool
     call → MCP error response.
   - `tools.ts` handlers call the existing services in
     `features/accounts/service.ts` and favorites, mapping
     `ScheduleSlot` into compact assistant-friendly output with a
     plain status per slot (free / occupied / yours / favorite).
4. **Frontend**: a consent page route (e.g. `/consent`) that reads the
   pending authorization request, shows client + scopes, and posts to
   the plugin's consent endpoint. Minimal Campo styling; it is a
   pass-through screen most users see once per assistant.
5. **Wiring**: mount everything in `api/src/index.ts` behind an
   `MCP_ENABLED` env flag; the well-known metadata route must be
   reachable without a session.
6. **Docs**: README section "Connect your AI assistant" with the
   server URL and per-client instructions.

## Verification

There is no test suite in this repo, so verification is a smoke script
plus manual checks:

- Script (SDK `Client` + `StreamableHTTPClientTransport`) locally:
  unauthenticated call gets the 401 + metadata pointer; a token minted
  via the local authorize flow can `tools/list` and call
  `find_free_slots`; a token without `schedule:read` is refused.
- Manual: connect Claude Code (`claude mcp add --transport http`),
  complete the browser sign-in + consent, ask "is court 2 free
  tomorrow evening" and "read my bookings".
- Confirm the tools never leak riotinto.pt credentials or session
  cookies, and that revoking the OAuth application ends access.

## Later phases

- Write tools behind a `bookings:write` scope, with per-call
  confirmation and an audit table (`McpToolCall`).
- Friends' bookings under a `friends:read` scope.
- API keys as a developer/convenience fallback for clients that cannot
  do OAuth.
