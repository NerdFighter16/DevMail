/*
  Warnings:

  - A unique constraint covering the columns `[subscriptionId]` on the table `StripeSubscription` will be added. If there are existing duplicate values, this will fail.

*/
-- CreateIndex
CREATE UNIQUE INDEX "StripeSubscription_subscriptionId_key" ON "public"."StripeSubscription"("subscriptionId");
