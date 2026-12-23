const SITE = 'https://souvalchidol.com';

export const metadata = {
  metadataBase: new URL(SITE),
  title: {
    default: 'СУ „Васил Левски“ – гр. Вълчи дол',
    template: '%s',
  },
  description:
    'Средно училище „Васил Левски“ – гр. Вълчи дол. Училище с традиции – училище с бъдеще. Новини, прием, документи и информация за родители и ученици.',
  icons: { icon: '/logo.png', apple: '/logo.png', shortcut: '/logo.png' },
  openGraph: {
    title: 'СУ „Васил Левски“ – гр. Вълчи дол',
    description: 'Училище с традиции – училище с бъдеще.',
    url: SITE,
    siteName: 'СУ „Васил Левски“ – Вълчи дол',
    locale: 'bg_BG',
    type: 'website',
  },
};
