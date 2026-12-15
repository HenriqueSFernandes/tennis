import { dash } from "@better-auth/infra";
import { mcp } from "@better-auth/mcp";
import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { jwt } from "better-auth/plugins";
import { FRONTEND_URL, MCP_RESOURCE_URL } from "../config/index.js";
import { generateUsername } from "./generateUsername.js";
import { prisma } from "./prisma.js";

export const auth = betterAuth({
  baseURL: process.env["BETTER_AUTH_URL"],
  database: prismaAdapter(prisma, {
    provider: "postgresql",
  }),
  emailAndPassword: {
    enabled: true,
  },
  socialProviders: {
    google: {
      clientId: process.env["GOOGLE_CLIENT_ID"] as string,
      clientSecret: process.env["GOOGLE_CLIENT_SECRET"] as string,
    },
  },
  user: {
    deleteUser: {
      enabled: true,
    },
  },
  plugins: [
    dash(),
    jwt(),
    mcp({
      loginPage: `${FRONTEND_URL}/login`,
      consentPage: `${FRONTEND_URL}/consent`,
      resource: MCP_RESOURCE_URL,
      resources: [
        {
          identifier: MCP_RESOURCE_URL,
          name: "Rio Tinto",
          allowedScopes: [
            "schedule:read",
            "bookings:read",
            "favorites:read",
            "bookings:write",
            "favorites:write",
          ],
        },
      ],
      scopes: [
        "openid",
        "profile",
        "email",
        "offline_access",
        "schedule:read",
        "bookings:read",
        "favorites:read",
        "bookings:write",
        "favorites:write",
      ],
      // MCP clients self-register (no pre-provisioned clients in this app).
      allowDynamicClientRegistration: true,
      allowUnauthenticatedClientRegistration: true,
    }),
  ],
  trustedOrigins: [
    "http://localhost:5173",
    "http://localhost:3000",
    "https://tennis.henriquesf.me",
    "https://api.tennis.henriquesf.me",
  ],
  databaseHooks: {
    user: {
      create: {
        after: async (user) => {
          await prisma.userProfile.create({
            data: {
              userId: user.id,
              username: generateUsername(user.id, user.name),
            },
          });
        },
      },
    },
  },
});
