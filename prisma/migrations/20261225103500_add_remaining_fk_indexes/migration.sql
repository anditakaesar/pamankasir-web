-- Add remaining FK indexes on Order.createdById, Session.userId, and Account.userId.
CREATE INDEX "Order_createdById_idx" ON "Order"("createdById");
CREATE INDEX "Session_userId_idx" ON "Session"("userId");
CREATE INDEX "Account_userId_idx" ON "Account"("userId");
