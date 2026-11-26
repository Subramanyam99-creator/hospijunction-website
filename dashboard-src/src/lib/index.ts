import { realApi } from './api';
import { demoApi } from './demoApi';
import type { Api } from './types';

/** True only for `npm run dev:demo` / `npm run build:demo`. The real build never uses sample data. */
export const IS_DEMO = import.meta.env.MODE === 'demo';

export const api: Api = IS_DEMO ? demoApi : realApi;
