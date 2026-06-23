-- Run this against your Railway production database to GUARANTEE the 5
-- token metadata columns exist. Safe to run even if they already exist —
-- SQLite will simply error harmlessly on a duplicate column, which you can
-- ignore (run each line individually if your DB client stops on first error).
--
-- This does NOT touch any existing data — it only adds columns if missing.

ALTER TABLE Token ADD COLUMN websiteUrl TEXT;
ALTER TABLE Token ADD COLUMN whitepaperUrl TEXT;
ALTER TABLE Token ADD COLUMN twitterUrl TEXT;
ALTER TABLE Token ADD COLUMN telegramUrl TEXT;
ALTER TABLE Token ADD COLUMN geckoTerminalUrl TEXT;

-- Verify after running:
-- PRAGMA table_info(Token);
-- You should see all 5 columns listed alongside name, symbol, contractAddress, etc.
