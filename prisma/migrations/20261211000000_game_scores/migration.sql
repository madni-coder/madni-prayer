-- CreateTable
CREATE TABLE "game_scores" (
    "id" SERIAL NOT NULL,
    "client_id" TEXT NOT NULL,
    "user_id" INTEGER NOT NULL,
    "game" TEXT NOT NULL,
    "score" INTEGER NOT NULL,
    "max" INTEGER,
    "stats" JSONB NOT NULL DEFAULT '[]',
    "played_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "game_scores_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "game_scores_client_id_key" ON "game_scores"("client_id");

-- CreateIndex
CREATE INDEX "game_scores_user_id_idx" ON "game_scores"("user_id");

-- AddForeignKey
ALTER TABLE "game_scores" ADD CONSTRAINT "game_scores_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

