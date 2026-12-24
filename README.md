# Saas-Software

An internal inventory and bookkeeping web app for a small distributor. Single admin user. UI in Indonesian.

## Features
- Items and stock, tracked separately per piece and per box
- Purchases, sales and expenses
- Cost of goods sold using a moving average
- Profit, receivables, payables and cash reports with charts
- Customer summary, backup and restore, password login

## Tech stack
Next.js, React, TypeScript, Tailwind CSS, SQLite (node:sqlite), Recharts

## Run locally
Requires Node.js 24.

    npm install
    node scripts/init-db.mjs
    node scripts/set-password.mjs
    npm run dev

## Notes
No business data is included. The company name has been replaced.
