-- CreateTable
CREATE TABLE "neki_entries" (
    "id" SERIAL NOT NULL,
    "client_id" TEXT NOT NULL,
    "user_id" INTEGER NOT NULL,
    "activity" TEXT NOT NULL,
    "value" TEXT NOT NULL DEFAULT '',
    "done_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "neki_entries_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "neki_entries_client_id_key" ON "neki_entries"("client_id");

-- CreateIndex
CREATE INDEX "neki_entries_user_id_idx" ON "neki_entries"("user_id");

-- AddForeignKey
ALTER TABLE "neki_entries" ADD CONSTRAINT "neki_entries_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

