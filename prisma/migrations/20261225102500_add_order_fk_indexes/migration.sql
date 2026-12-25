-- Add FK indexes on OrderItem.menuItemId and OrderCharge.chargeId
-- to avoid sequential scans on catalog _count queries and deletes.
CREATE INDEX "OrderItem_menuItemId_idx" ON "OrderItem"("menuItemId");
CREATE INDEX "OrderCharge_chargeId_idx" ON "OrderCharge"("chargeId");
