import { Fragment, createContext, createElement, isValidElement, useContext, type ComponentType, type ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

// „Острови“: интерактивните части (менюто, чатботът, галерията…) се сглобяват в HTML като всичко друго,
// а в браузъра React ги „съживява“ поотделно (islands/client.ts). Останалата страница е чист HTML без JS.
// Готово съдържание, подадено на остров (напр. текстът на статия в ArticleMedia), се праща като HTML
// в <astro-slot> и в браузъра се вмъква както е.
const Inside = createContext(false);
const SLOT = { display: 'contents' } as const;

function slots(v: unknown, html: boolean): unknown {
  // списък с елементи (напр. children с няколко полета) → едно общо парче HTML
  if (Array.isArray(v) && v.some((x) => isValidElement(x))) v = createElement(Fragment, null, ...(v as ReactNode[]));
  if (isValidElement(v)) {
    const el = createElement(Inside.Provider, { value: false }, v as ReactNode);
    return html ? { __slot: renderToStaticMarkup(el) } : createElement('astro-slot', { style: SLOT }, el);
  }
  if (Array.isArray(v)) return v.map((x) => slots(x, html));
  if (v && typeof v === 'object' && Object.getPrototypeOf(v) === Object.prototype) {
    return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, slots(x, html)]));
  }
  if (typeof v === 'function') return html ? ((v as any).$$id ? { __action: (v as any).$$id } : undefined) : v;
  return v;
}

export function island<P extends object>(id: string, C: ComponentType<P>): ComponentType<P> {
  const W = (props: P) => {
    // вложен остров (интерактивна част в друга интерактивна част) се съживява заедно с външния
    if (useContext(Inside)) return createElement(C, props);
    let json = '{}';
    try { json = JSON.stringify(slots(props, true)); } catch (e) { console.error('[island]', id, e); }
    return createElement(
      'astro-isl',
      { 'data-c': id, 'data-p': json, style: SLOT },
      createElement(Inside.Provider, { value: true }, createElement(C, slots(props, false) as P)),
    );
  };
  W.displayName = `Island(${id})`;
  return W;
}
