import type { ReactNode } from 'react';
import Header from './components/Header';
import TopBar from './components/TopBar';
import Footer from './components/Footer';
import SiteNotice from './components/SiteNotice';
import ScrollTop from './components/ScrollTop';
import AccessibilityWidget from './components/AccessibilityWidget';
import CookieBanner from './components/CookieBanner';
import DocPreview from './components/DocPreview';
import Doodles from './components/Doodles';
import ChatBot from './components/ChatBot';
import type { MenuGroup } from '../lib/menu';

// Тялото на всяка страница (от app/layout.tsx на Next.js): лента, меню, съдържание, футър и плаващите бутони.
export default function Shell({ lang, nav, children }: { lang: 'bg' | 'en'; nav: MenuGroup[]; path: string; children: ReactNode }) {
  return (
    <>
      {lang === 'bg' && <SiteNotice />}
      <TopBar lang={lang} />
      <Header nav={nav} lang={lang} />
      <main id="main"><Doodles />{children}</main>
      <Footer lang={lang} />
      <ScrollTop />
      <AccessibilityWidget />
      <CookieBanner />
      <DocPreview />
      <ChatBot />
    </>
  );
}
