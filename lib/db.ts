import { DatabaseSync } from 'node:sqlite'
export const db = new DatabaseSync('data/app.db', { timeout: 5000 })
