import { Router } from 'express';
import { healthRouter } from './modules/health/health.routes';

export const routes = Router();

routes.use('/health', healthRouter);

// Versioned API. Mount feature routers here, e.g. v1.use('/auth', authRouter).
const v1 = Router();
routes.use('/v1', v1);
