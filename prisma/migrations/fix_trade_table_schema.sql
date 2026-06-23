-- Run this against your Railway production database.
--
-- BACKGROUND: the Trade table that existed previously used an older column
-- naming scheme (tokenIn, tokenOut, wallet, timestamp) that does not match
-- what /api/trades (GET) and /api/trades/record (POST) actually query/insert
-- (tokenInSymbol, tokenOutSymbol, walletAddress, valueUsd, txHash,
-- routeVersion, createdAt). This mismatch is part of why Live Trades never
-- populated — the table itself was never compatible with the code reading
-- and writing it.
--
-- IMPORTANT: Check your row count first. If you have real trade history you
-- want to keep, do NOT run the DROP TABLE line — instead manually migrate
-- existing rows to the new column names before dropping the old table.
-- If the table is empty (most likely, since trades were never successfully
-- recording), it's safe to drop and recreate directly.

-- Step 1: check existing data first
-- SELECT COUNT(*) FROM Trade;

-- Step 2: if empty, drop and recreate with the correct schema
DROP TABLE IF EXISTS Trade;

CREATE TABLE Trade (
  id TEXT PRIMARY KEY,
  walletAddress TEXT NOT NULL,
  tokenInSymbol TEXT NOT NULL,
  tokenOutSymbol TEXT NOT NULL,
  tokenInAddr TEXT,
  tokenOutAddr TEXT,
  amountIn TEXT NOT NULL,
  amountOut TEXT NOT NULL,
  valueUsd TEXT DEFAULT '0',
  txHash TEXT UNIQUE NOT NULL,
  routeVersion TEXT DEFAULT 'V2',
  createdAt TEXT DEFAULT CURRENT_TIMESTAMP
);

-- Verify after running:
-- PRAGMA table_info(Trade);
