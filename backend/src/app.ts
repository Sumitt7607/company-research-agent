import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { env } from './config/env.js';
import { connectDatabase, getDatabaseStatus } from './database/connection.js';
import { healthRouter } from './routes/healthRoutes.js';
import { settingsRouter } from './routes/settingsRoutes.js';
import { researchRouter } from './routes/researchRoutes.js';
import { evaluationRouter } from './routes/evaluationRoutes.js';
import { authRouter } from './routes/authRoutes.js';
import { optionalAuth } from './middleware/auth.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';

export function createApp() {
  const app = express();

  app.use(helmet());
  app.use(
    cors({
      origin: env.FRONTEND_URL,
      credentials: true,
    })
  );
  app.use(express.json({ limit: '2mb' }));

  let dbConnectPromise: Promise<boolean> | null = null;
  app.use(async (_req, _res, next) => {
    if (env.NODE_ENV !== 'test' && !getDatabaseStatus().connected && env.MONGODB_URI) {
      if (!dbConnectPromise) {
        dbConnectPromise = connectDatabase().finally(() => {
          dbConnectPromise = null;
        });
      }
      await dbConnectPromise;
    }
    next();
  });

  app.use('/api/health', healthRouter);
  app.use('/api/auth', authRouter);
  app.use('/api/settings', settingsRouter);
  app.use('/api/research', optionalAuth, researchRouter);
  app.use('/api/evaluation', evaluationRouter);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

const app = createApp();
export default app;
