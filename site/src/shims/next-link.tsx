import type { AnchorHTMLAttributes } from 'react';
type P = AnchorHTMLAttributes<HTMLAnchorElement> & { href: string; prefetch?: boolean; scroll?: boolean; replace?: boolean };
export default function Link({ prefetch, scroll, replace, ...p }: P) {
  return <a {...p} />;
}
