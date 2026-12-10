# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Related Projects

| Project | Path | Purpose |
|---------|------|---------|
| **admin web** (this repo) | `/Users/manu/_PROYECTOS/BRASIL/_CODE/rutabrasil-adminweb` | Private admin SPA |
| **public web** | `/Users/manu/_PROYECTOS/BRASIL/_CODE/public_site_rutabrasil` | Public-facing website |
| **backend** | `/Users/manu/_PROYECTOS/BRASIL/_CODE/rutabrasil-backend` | API and backend services |

## Commands

```bash
npm run dev          # Vite dev server → http://localhost:5173
npm run build        # TypeScript check + Vite build
npm run lint         # ESLint (zero warnings allowed)
npm run test:e2e     # Playwright E2E (auto-starts dev server)
npm run test:e2e:ui  # Playwright with interactive UI
```

## ⚠️ CRITICAL — Git Remotes

ONLY push to these repositories:

| Project | Remote |
|---------|--------|
| admin web | https://github.com/mortegac/rutabrasil-adminweb |
| public web | https://github.com/mortegac/public_site_rutabrasil |
| backend | https://github.com/mortegac/rutabrasil-backend |

Never push to any other remote or fork.

## ⚠️ CRITICAL — AWS Deployment

NEVER deploy to any AWS account other than `rutabrasil` (account 206752816560).  
Before any aws/cdk command: `aws sts get-caller-identity --profile rutabrasil`

## Stack

- React 19 + TypeScript + Vite 6
- Redux Toolkit — auth state only (`src/stores/auth/`)
- AWS Amplify 6.x + AppSync GraphQL via `src/lib/amplify-client.ts`
- Tailwind CSS 4.x via `@tailwindcss/vite`
- React Router DOM 7.x — lazy-loaded routes
- react-hook-form + yup — form validation
- @headlessui/react + lucide-react — UI primitives
- react-toastify — notifications
- Playwright — E2E tests in `e2e/`

## Architecture

**Auth flow**: `src/stores/auth/authSlice.ts` holds user state; `PrivateRoute` / `PublicRoute` guard `/panel/*` vs `/auth/*`. Login uses AWS Cognito via Amplify.

**Data fetching**: All GraphQL calls go through the `client` singleton from `src/lib/amplify-client.ts` (`generateClient()` untyped — add schema type after `ampx generate`).

**Page pattern**: Each entity has a `*Page` (list with `SearchBar` + `SlideOver`) and a `*Form` (create/edit). All pages are lazy-loaded. Routes follow `/panel/<entity>`, `/panel/<entity>/nuevo`, `/panel/<entity>/:id/editar`.

**UI components**: `src/components/ui/` — `Button`, `Input`, `Badge`, `SearchBar`, `SlideOver`.

**Types**: Domain types live in `src/types/schema.ts` — `Organization`, `Destination`, `Ruta`, `LogisticaItem`.

**Config**: `amplify_outputs.json` — AWS endpoints (rutabrasil sandbox, us-east-2). Never commit changes to this file without verifying the target account.
