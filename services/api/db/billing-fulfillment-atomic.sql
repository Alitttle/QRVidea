-- Read-only preflight for the atomic billing change. No new column or historical order rewrite is required.
-- Check the configured cuplayer and primary database names, grants and host/port before release.
-- The order connection must reach both databases on the same MySQL server.
SELECT TABLE_SCHEMA, TABLE_NAME, ENGINE
FROM information_schema.TABLES
WHERE TABLE_NAME IN ('billing_payment_order', 'user', 'available_traffic')
ORDER BY TABLE_SCHEMA, TABLE_NAME;

-- All three participating tables must use InnoDB. Do not switch engines automatically.
-- ORM transaction: lock PaymentOrder -> lock User -> update User and AvailableTraffic -> mark order paid -> COMMIT.
-- On any failure, ROLLBACK all three changes. Same-account orders serialize on the User row.
-- Do not auto-replay historic paid orders: old fulfillment cannot be inferred safely from the paid flag alone.
