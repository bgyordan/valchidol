// /robots.txt — разрешава индексиране на целия сайт и посочва картата на сайта.
export const GET = () => new Response(`User-Agent: *\nAllow: /\nDisallow: /admin\n\nHost: https://souvalchidol.com\nSitemap: https://souvalchidol.com/sitemap.xml\n`, { headers: { 'content-type': 'text/plain; charset=utf-8' } });
