// Състоянието на текущото сглобяване на страница (адрес и език) и връзките към Cloudflare при заявка.
// Страниците се сглобяват една по една, затова един общ обект е достатъчен.
type State = { path: string; lang: 'bg' | 'en'; env: Record<string, any> | null };
const g = globalThis as unknown as { __siteState?: State };
export const state: State = (g.__siteState ??= { path: '/', lang: 'bg', env: null });
