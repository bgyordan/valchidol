# Сайт на СУ Вълчи дол — souvalchidol.com

**Astro** (папка `site/`) на **Cloudflare Workers**, Worker `souvalchidol-astro`. Базата е **D1** (`souvalchidol`), снимките и документите са в **R2** (`souvalchidol-files`).

- Публичните страници се сглобяват предварително в GitHub Actions от базата и се качват като готови файлове.
- Код при заявка има само за `/admin`, `/api/*` и `/files/*`.

## Пускане

`.github/workflows/astro.yml` пуска сайта при промяна в `site/` или `migrations/` в `main`. На 5 минути проверява дали има запис в админа
и сглобява наново само при промяна; веднъж на час сглобява винаги. С тайна `GH_DISPATCH_TOKEN` (GitHub token, Contents: write) тръгва веднага след запис.

Тайни в GitHub (Settings → Secrets and variables → Actions): `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID` и тайните от `.env.example`.

## Локално

```bash
cd site && npm ci
npm run dev      # нужна е локална база по migrations/
npm run build    # нужни са данните в site/data (scripts/fetch-data.mjs)
```

## Домейн

1. Cloudflare → *Add a domain* → `souvalchidol.com` → Free. Провери записите за пощата (MX и TXT на Google).
2. В host.bg смени nameserver-ите с двата от Cloudflare.
3. Когато домейнът е *Active*: Actions → **Domain** → `attach`.

## Админ панел (/admin)

Служителите влизат на `/admin` с имейл и парола (таблица `admin_users`, миграция `0003`).
**Главният админ** добавя и маха хора от *Хора*; **редакторите** пишат съдържание. Паролите се пазят само като PBKDF2 хеш;
след 5 грешни опита входът за този имейл спира за 15 минути.

Първи вход (еднократно):

1. GitHub → Settings → Secrets → Actions → нов секрет `ADMIN_SETUP_CODE` (дълга фраза по избор) → *Run workflow*.
2. Отвори `/admin` → „Първоначална настройка“ → въведи кода, своя имейл и парола. Това става само докато няма никой.
3. После добави останалите от *Хора*. Кодът може да се изтрие от GitHub.

## Къде какво е

- `site/src/app` — страниците и компонентите, `site/src/lib` — заявките към базата, `site/src/pages` — адресите.
- `site/src/islands` — интерактивните части и действията на админа; `site/src/shims` — заместители на `next/*` (страниците са пренесени от Next.js).
- `migrations/` — схемата на базата (нова промяна = нов файл).
- `scripts/`, `seed/` и останалите workflow-и — помощни (пренасяне на новини, снимки и документи от стария сайт, поправки в базата).
