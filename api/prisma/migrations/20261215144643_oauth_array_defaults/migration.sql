-- AlterTable
ALTER TABLE "oauth_client" ALTER COLUMN "scopes" SET DEFAULT ARRAY[]::TEXT[],
ALTER COLUMN "contacts" SET DEFAULT ARRAY[]::TEXT[],
ALTER COLUMN "redirectUris" SET DEFAULT ARRAY[]::TEXT[],
ALTER COLUMN "postLogoutRedirectUris" SET DEFAULT ARRAY[]::TEXT[],
ALTER COLUMN "grantTypes" SET DEFAULT ARRAY[]::TEXT[],
ALTER COLUMN "responseTypes" SET DEFAULT ARRAY[]::TEXT[];

-- AlterTable
ALTER TABLE "oauth_resource" ALTER COLUMN "allowedScopes" SET DEFAULT ARRAY[]::TEXT[];

-- AlterTable
ALTER TABLE "oauth_refresh_token" ALTER COLUMN "resources" SET DEFAULT ARRAY[]::TEXT[],
ALTER COLUMN "requestedUserInfoClaims" SET DEFAULT ARRAY[]::TEXT[],
ALTER COLUMN "scopes" SET DEFAULT ARRAY[]::TEXT[];

-- AlterTable
ALTER TABLE "oauth_access_token" ALTER COLUMN "resources" SET DEFAULT ARRAY[]::TEXT[],
ALTER COLUMN "requestedUserInfoClaims" SET DEFAULT ARRAY[]::TEXT[],
ALTER COLUMN "scopes" SET DEFAULT ARRAY[]::TEXT[];

-- AlterTable
ALTER TABLE "oauth_consent" ALTER COLUMN "resources" SET DEFAULT ARRAY[]::TEXT[],
ALTER COLUMN "requestedUserInfoClaims" SET DEFAULT ARRAY[]::TEXT[],
ALTER COLUMN "scopes" SET DEFAULT ARRAY[]::TEXT[];

