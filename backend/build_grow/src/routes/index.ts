import { authRoutes } from './auth.ts';
import { shopRoutes } from './shop.ts';
import { startRoutes } from './start.ts';
import { growRoutes } from './grow.ts';
import { trustRoutes } from './trust.ts';
import { contentRoutes } from './content.ts';
import { notifyRoutes } from './notify.ts';
export const routes = [...authRoutes, ...shopRoutes, ...startRoutes, ...growRoutes, ...trustRoutes, ...contentRoutes, ...notifyRoutes];
