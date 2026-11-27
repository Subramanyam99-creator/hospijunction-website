declare module 'virtual:backend' {
  export const api: import('./lib/types').Api;
  export const manage: import('./lib/manageTypes').ManageApi;
}
