import { sentinelClient } from "@better-auth/infra/client";
import { createAuthClient } from "better-auth/react";

export const API_BASE_URL =
  import.meta.env.VITE_API_URL ?? "https://api.riotinto.henriquesf.me";

export const authClient = createAuthClient({
  baseURL: API_BASE_URL,
  plugins: [sentinelClient()],
});
