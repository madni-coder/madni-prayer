-- Phone OTP + Google/Apple login + password reset
ALTER TABLE "users" ALTER COLUMN "email" DROP NOT NULL,
ALTER COLUMN "password" DROP NOT NULL,
ADD COLUMN "passwordHash" TEXT,
ADD COLUMN "phone" TEXT;

CREATE UNIQUE INDEX "users_phone_key" ON "users"("phone");

CREATE TABLE "auth_codes" (
    "id" SERIAL NOT NULL,
    "kind" TEXT NOT NULL,
    "target" TEXT NOT NULL,
    "code_hash" TEXT,
    "payload" JSONB,
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "ip" TEXT,
    "expires_at" TIMESTAMP(3) NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "auth_codes_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "auth_codes_kind_target_created_at_idx" ON "auth_codes"("kind", "target", "created_at");
CREATE INDEX "auth_codes_ip_created_at_idx" ON "auth_codes"("ip", "created_at");

-- Not readable through Supabase's public REST API with the anon key (Prisma's role bypasses RLS).
ALTER TABLE "auth_codes" ENABLE ROW LEVEL SECURITY;
