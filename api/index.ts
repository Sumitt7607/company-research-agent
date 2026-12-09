import type { IncomingMessage, ServerResponse } from 'node:http';
import { createApp } from '../backend/src/app.js';
import { connectDatabase } from '../backend/src/database/connection.js';

const app = createApp();
let dbReadyPromise: Promise<boolean> | null = null;

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  if (!dbReadyPromise) {
    dbReadyPromise = connectDatabase().catch(() => false);
  }
  await dbReadyPromise;
  return app(req as never, res as never);
}
