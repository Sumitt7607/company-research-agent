import { env } from './config/env.js';
import { connectDatabase } from './database/connection.js';
import { createApp } from './app.js';

const app = createApp();

if (!process.env.VERCEL) {
  connectDatabase()
    .then(() => {
      app.listen(env.PORT, () => {
        console.log(
          `[Backend] Company Research Agent API listening on http://localhost:${env.PORT}`
        );
      });
    })
    .catch((err) => {
      console.error('[Backend] Fatal startup error:', err);
      process.exit(1);
    });
}

export default app;
