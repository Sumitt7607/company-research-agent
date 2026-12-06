import { env } from './config/env.js';
import { connectDatabase } from './database/connection.js';
import { createApp } from './app.js';

async function bootstrap() {
  await connectDatabase();

  const app = createApp();
  app.listen(env.PORT, () => {
    console.log(`[Backend] Company Research Agent API listening on http://localhost:${env.PORT}`);
  });
}

bootstrap().catch((err) => {
  console.error('[Backend] Fatal startup error:', err);
  process.exit(1);
});
