# business.tofun.app

ToFun Business mobil tətbiqinin (`tofun_business`) veb versiyası. Eyni backend
(`tofun_business_backend`, `https://b2b-api.tofun.app`), eyni endpoint-lər,
eyni mətnlər (ARB) və eyni rəng sistemi.

**Stack:** Next.js 16 (App Router) · React 19 · TypeScript · Tailwind CSS 4 ·
TanStack Query · Zustand

## Quraşdırma

```bash
npm install
cp .env.example .env.local
npm run dev            # http://localhost:3000
npm run build && npm start
```

| Dəyişən | Mənası |
|---|---|
| `TOFUN_API_ROOT` | backend-in kök domeni, `/api/v1`-siz (lokal: `http://127.0.0.1:8000`) |
| `NEXT_PUBLIC_APP_VERSION` | `X-App-Version` başlığı |
| `TOFUN_MESSENGER_ROOT` | mesajlaşma servisi (defolt `https://messenger.tofun.app`) |
| `NEXT_PUBLIC_GOOGLE_CLIENT_ID` | Google ilə giriş (Web OAuth client). Boşdursa düymə görünmür |
| `NEXT_PUBLIC_APPLE_SERVICE_ID`, `NEXT_PUBLIC_APPLE_REDIRECT_URI` | Apple ilə giriş. Boşdursa düymə görünmür |

## Docker

Port **4817** (standart 3000/8080 portlarına toxunmur). İçəridə Next.js `standalone` rejimində
işləyir — image-də yalnız `server.js` və lazım olan modullar var.

```bash
docker compose up -d --build          # http://SERVER:4817
APP_PORT=5123 docker compose up -d    # xarici portu dəyişmək üçün
```

Ayrıca image:

```bash
docker build -t tofun_business_web .
docker run -d --name tofun_business_web -p 4817:4817 \
  -e TOFUN_API_ROOT=https://b2b-api.tofun.app \
  -e TOFUN_MESSENGER_ROOT=https://messenger.tofun.app \
  tofun_business_web
```

- `TOFUN_API_ROOT`, `TOFUN_MESSENGER_ROOT` — işləmə vaxtı dəyişənlərdir, yenidən build lazım deyil.
- `NEXT_PUBLIC_*` (Google/Apple girişi, versiya) — **build arqumentləridir**, JS-ə build zamanı yazılır:
  `docker compose build` əvvəl onları mühitdə və ya `.env` faylında (compose-un yanında) verin.
- Sağlamlıq yoxlaması: `GET /api/health`.
- Cookie-lər `X-Forwarded-Proto: https` gələndə `secure` olur — Cloudflare/nginx arxasında
  proxy bu başlığı ötürməlidir.

## Arxitektura

- **Sessiya yalnız httpOnly cookie-lərdədir.** Brauzer tokeni heç vaxt görmür:
  bütün sorğular `/api/proxy/*`-dan keçir (`src/app/api/proxy/[...path]/route.ts`),
  token orada qoşulur, vaxtı bitəndə refresh edilir (eyni anda gələn 401-lər
  bir refresh-i gözləyir — refresh token birdəfəlikdir). CORS problemi də yoxdur.
- Mesajlar `/api/messenger/*` ilə eyni sessiyadan keçir (`src/lib/server/proxy.ts` — hər iki
  proksinin ortaq kodu). Brauzer soketə `Authorization` başlığı qoya bilmədiyi üçün söhbətlər
  qısa aralıqla yenidən oxunur (siyahı 10 s, açıq söhbət 4 s).
- `src/proxy.ts` — sessiya yoxdursa `/login`-ə yönləndirir (`/legal/*` hamıya açıqdır).
- Mobildə bağlı olanlar vebdə də yoxdur: Plan və ödəniş (`BillingUi.enabled = false`),
  müştəri dəvəti (`/c/`), pul kisəsindən abunə ödənişi. Ləğv və gəlməmə (v2) mübahisə kartı
  yalnız server `appointment.policy.dispute` göndərəndə görünür.
- `src/lib/api/endpoints.ts` — mobil `services/**` qatının qarşılığı, bütün yollar bir yerdə.
- `src/lib/types.ts` — API modelləri.
- `src/lib/hooks/venue.ts` — aktiv məkan, icazələr (`owner` / `staff` + permissions), query açarları.
- `src/messages/*.json` — mobil ARB-lardan yaradılır, **əl ilə redaktə etmə**:
  `npm run i18n -- ../../Developer/tofun_business/lib/l10n`.
  Yalnız vebə aid mətnlər — `src/messages/web/*.json` (`scripts/web-strings.py`).
- `src/app/globals.css` — rəng tokenləri mobil `ColorsApp` ilə birəbir (light + dark).

## Qaydalar (mobil tətbiqlə eyni)

- Həftə günü backend nömrələməsidir: `0 = Bazar … 6 = Şənbə`.
- Günün vaxtı gecəyarısından dəqiqədir (`540` = 09:00).
- Randevu vaxtları salonun divar saatıdır, ofsetsiz gəlir və ofsetsiz göndərilir.
- Media iki addımdır: `/storage/upload` → qayıdan **açar** (URL yox) sahibi olan endpoint-ə.
- Oxunmayan məlumat heç vaxt "boş" və ya "default" kimi göstərilmir — xəta + "Yenidən cəhd et".
