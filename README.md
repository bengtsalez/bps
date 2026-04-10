# BPS Projekthantering

**MVP-projekthanteringssystem för byggföretag** – multi-tenant per organisation.

> ⚠️ **INGEN BOKFÖRING:** Systemet skapar inte bokföring, ingen kontoplan, inga verifikat, ingen momsrapport och inget huvudbokssystem. Systemet hanterar enbart projektdokumentation, tidrapportering, leverantörsfakturor (attestflöde) och kundfakturor (PDF-generering och e-postutskick).

---

## Funktioner (MVP)

| Funktion | Beskrivning |
|---|---|
| **Projektnummer** | Unika etiketter per org (t.ex. `ABC-2026-0001`) – atomärt genererade |
| **Tidstämpling** | Stämpla in/ut + manuella tidposter per projekt |
| **Dokumentuppladdning** | PDF/bild-upload till Supabase Storage med metadata |
| **OCR-inläsning** | Leverantörsfakturor läses av med extern OCR-provider |
| **Attestflöde** | Granska OCR-resultat → attestera eller avvisa |
| **Kundfakturor** | Skapa fakturadraft → lägg till rader → generera PDF → skicka via e-post |
| **Multi-tenant** | Varje organisation är isolerad via RLS och `org_id` |

---

## Teknikstack

- **Frontend:** Nuxt 3 + Vue 3 + TypeScript (strict)
- **Datalagring:** Supabase (Postgres, Auth, Storage)
- **Backend-logik:** Supabase Edge Functions (TypeScript/Deno)
- **Validering:** Zod
- **Datum/tid:** date-fns
- **PDF-generering:** pdf-lib
- **Pakethanterare:** pnpm
- **Tester:** Vitest (unit) + Playwright (e2e)
- **CI/CD:** GitHub Actions

---

## Setup lokalt

### Förutsättningar

- Node.js 20+
- pnpm 9+
- [Supabase CLI](https://supabase.com/docs/guides/cli)
- Docker (för lokal Supabase)

### 1. Installera beroenden

```bash
pnpm install
```

### 2. Starta lokal Supabase

```bash
pnpm supabase:start
# Supabase Studio körs på http://localhost:54323
# API körs på http://localhost:54321
```

### 3. Kör migrationer

```bash
pnpm supabase:reset
# Kör alla migrationer i supabase/migrations/ i ordning
```

### 4. Konfigurera miljövariabler

```bash
cp .env.example .env
# Redigera .env och fyll i värden från Supabase-output ovan
```

### 5. Starta dev-servern

```bash
pnpm dev
# Applikationen körs på http://localhost:3000
```

---

## Kommandon

```bash
# Utveckling
pnpm dev           # Starta dev-server
pnpm build         # Bygg för produktion
pnpm preview       # Förhandsgranska byggd app

# Kodkvalitet
pnpm lint          # Kör ESLint
pnpm typecheck     # Kör TypeScript-kontroll

# Tester
pnpm test          # Kör unit-tester (Vitest)
pnpm test:watch    # Kör tester i watch-läge
pnpm test:coverage # Kör tester med coverage-rapport
pnpm e2e           # Kör E2E-tester (Playwright)
pnpm e2e:ui        # Öppna Playwright UI

# Supabase
pnpm supabase:start     # Starta lokal Supabase
pnpm supabase:stop      # Stoppa lokal Supabase
pnpm supabase:reset     # Återställ och kör alla migrationer
pnpm supabase:gen:types # Generera TypeScript-typer från schema
```

---

## Arkitekturdiagram

```mermaid
graph TB
    subgraph Klient["Klient (Nuxt/Vue)"]
        Pages["Pages\n(14 sidor)"]
        Stores["Pinia Stores\n(7 stores)"]
        Components["Komponenter\n(9 st)"]
    end

    subgraph Supabase["Supabase"]
        Auth["Auth\n(Inloggning)"]
        DB["Postgres\n(17 tabeller)"]
        Storage["Storage\n(3 buckets)"]
        Edge["Edge Functions\n(3 st)"]
        RLS["RLS Policies\n(per org)"]
    end

    subgraph Extern["Externa tjänster"]
        OCR["OCR-provider\n(Azure/AWS/Google/Klippa)"]
        Email["E-post\n(Resend/SendGrid)"]
    end

    Pages --> Stores
    Stores --> Auth
    Stores --> DB
    Stores --> Storage
    Stores --> Edge

    DB --> RLS
    Edge --> OCR
    Edge --> Email
    Edge --> Storage
    Edge --> DB

    style Klient fill:#dbeafe,stroke:#3b82f6
    style Supabase fill:#d1fae5,stroke:#10b981
    style Extern fill:#fef3c7,stroke:#f59e0b
```

---

## OCR-workflow

```mermaid
sequenceDiagram
    participant U as Användare
    participant N as Nuxt App
    participant S as Supabase Storage
    participant DB as Postgres (DB)
    participant EF as Edge Function (ocr-dispatch)
    participant OCR as OCR-provider
    participant CB as Edge Function (ocr-callback)

    U->>N: Laddar upp PDF/bild
    N->>S: Upload till vendor-invoices bucket
    N->>DB: register_document (RPC)
    N->>DB: create_vendor_invoice_from_document (RPC)
    N->>EF: POST /ocr-dispatch
    EF->>S: Skapa signerad URL
    EF->>DB: Skapa ocr_jobs (status=queued)
    EF->>OCR: Skicka dokument till provider
    EF->>DB: Uppdatera status=processing
    OCR-->>CB: Webhook-callback med resultat
    CB->>DB: Uppdatera ocr_jobs (status=done)
    CB->>DB: Insert i ocr_extractions
    CB->>DB: Uppdatera vendor_invoices (needs_review)
    U->>N: Öppnar faktura för granskning
    U->>N: Attesterar/avvisar
    Note over DB: Ingen bokföring skapas
```

---

## OCR-provideralternativ

| Provider | Typ | Fördelar | Nackdelar | MVP-rekommendation |
|---|---|---|---|---|
| **Azure Document Intelligence** | SaaS | Hög noggrannhet på fakturor, färdig invoice-modell, EU-datacenter | Kostnad per sida, kräver Azure-konto | ✅ Rekommenderad för produktion |
| **AWS Textract** | SaaS | Bra integration med AWS-ekosystem, AnalyzeExpense för fakturor | Kräver S3 eller URL, kan vara dyrare vid låg volym | OK alternativ om AWS används |
| **Google Document AI** | SaaS | Flexibel, bra noggrannhet, EU-datacenter tillgängligt | Mer komplex setup, fakturering per sida | Alternativ till Azure |
| **Klippa** | SaaS | Nordisk leverantör, enkel API, bra på svenska fakturor | Okänd prisnivå, mindre ekosystem | ✅ Bra för nordiska fakturor |
| **Tesseract (selfhost)** | Self-host | Gratis, full kontroll, inga API-kostnader | Lägre noggrannhet, kräver infrastruktur | Lokal test / kostnadskänslig |

---

## Databassäkerhet

- **Row Level Security (RLS):** Aktiverat på alla 17 tabeller
- **Multi-tenant-isolation:** Alla rader skyddas av `org_id` + RLS-policy
- **Storage-policies:** Sökvägar måste börja med `{org_id}/`
- **Auditlogg:** `activity_log`-tabell loggar alla viktiga händelser
- **Service role-nyckel:** Används **endast** i Edge Functions (aldrig i klienten)
- **Inga hemligheter i klient:** `SUPABASE_SERVICE_ROLE_KEY` är alltid server-only

---

## Deploy/hosting

1. **Supabase-projekt:** Skapa på supabase.com → kör `supabase link` + `supabase db push`
2. **Edge Functions:** `supabase functions deploy ocr-dispatch ocr-callback invoice-send`
3. **Nuxt-app:** Deploya till Vercel, Netlify eller annan Node.js-värd
4. **Miljövariabler:** Sätt alla variabler från `.env.example` i din hosting-miljö
5. **CI/CD:** GitHub Actions-workflows i `.github/workflows/` hanterar CI och deployment

---

## Avgränsningar (MVP)

- **Ingen bokföring** – systemet skapar inga bokföringsposter, kontoplan, verifikat eller momsrapporter
- **Ingen lagerhållning** – material registreras manuellt på fakturarader
- **Inga lönelistor** – tidrapportering utan koppling till lön
- **Ingen ROT/RUT** – inga skattereduktioner
- **Enkel PDF** – kundfaktura-PDF är enkel (ingen avancerad layout)
- **MVP OCR** – provider-integrationer är stubs i kod (kräver konfiguration)
