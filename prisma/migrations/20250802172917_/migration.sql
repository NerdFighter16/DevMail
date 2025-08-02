/*
  Warnings:

  - A unique constraint covering the columns `[userId,emailAdress]` on the table `Account` will be added. If there are existing duplicate values, this will fail.

*/
-- DropIndex
DROP INDEX "Account_access_token_key";

-- CreateIndex
CREATE UNIQUE INDEX "Account_userId_emailAdress_key" ON "Account"("userId", "emailAdress");
