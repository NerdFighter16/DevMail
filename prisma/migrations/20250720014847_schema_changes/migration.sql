-- AlterTable
ALTER TABLE "Account" ADD COLUMN     "refresh_token" TEXT,
ADD COLUMN     "token_expiry" TIMESTAMP(3);
