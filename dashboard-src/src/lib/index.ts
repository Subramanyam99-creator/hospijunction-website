// `virtual:backend` points to backend.real.ts normally and to backend.demo.ts only
// in demo mode (see vite.config.ts), so sample data can never ship in the real build.
import { api as backendApi, manage as backendManage } from 'virtual:backend';
import type { Api } from './types';
import type { ManageApi } from './manageTypes';

/** True only for `npm run dev:demo` / `npm run build:demo`. */
export const IS_DEMO = import.meta.env.MODE === 'demo';

export const api: Api = backendApi;
export const manage: ManageApi = backendManage;
