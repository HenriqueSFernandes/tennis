import "dotenv/config";

export const ENCRYPTION_KEY = process.env["ENCRYPTION_KEY"] ?? "";
export const PORT = parseInt(process.env["PORT"] ?? "3000", 10);
export const DATA_DIR = process.env["DATA_DIR"] ?? "data";

export const SESSION_TTL_MS = 90 * 60 * 1000;

export const BETTER_AUTH_URL =
  process.env["BETTER_AUTH_URL"] ?? "http://localhost:3000";
export const MCP_RESOURCE_URL = `${BETTER_AUTH_URL}/mcp`;
export const MCP_ENABLED = process.env["MCP_ENABLED"] !== "false";
export const FRONTEND_URL =
  process.env["FRONTEND_URL"] ??
  (BETTER_AUTH_URL.includes("localhost")
    ? "http://localhost:5173"
    : "https://tennis.henriquesf.me");

export const ALLOWED_ORIGINS = [
  "https://tennis.henriquesf.me",
  "https://api.tennis.henriquesf.me",
];

export function isOriginAllowed(origin: string | undefined): boolean {
  if (!origin) return true;
  if (ALLOWED_ORIGINS.includes(origin)) return true;
  if (origin.includes("localhost") || origin.startsWith("http://127.0.0.1"))
    return true;
  return false;
}
