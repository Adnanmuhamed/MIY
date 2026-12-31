import { Router } from 'express';
import { adminRouter } from './modules/admin/admin.routes';
import { areasRouter } from './modules/areas/areas.routes';
import { authRouter } from './modules/auth/auth.routes';
import { healthRouter } from './modules/health/health.routes';
import { meRouter } from './modules/me/me.routes';
import { plansRouter } from './modules/plans/plans.routes';
import { pricesRouter } from './modules/prices/prices.routes';
import { sessionRouter } from './modules/session/session.routes';

export const routes = Router();

routes.use('/health', healthRouter);

// Versioned API. Mount feature routers here.
const v1 = Router();
v1.use('/session', sessionRouter);
v1.use('/auth', authRouter);
v1.use('/areas', areasRouter);
v1.use('/me', meRouter);
v1.use('/plans', plansRouter);
v1.use('/prices', pricesRouter);
v1.use('/admin', adminRouter);
routes.use('/v1', v1);
