# CLAUDE.md

## Commands
npm run dev    # Vite dev server http://localhost:5173
npm run build  # TypeScript check + Vite build
npm run lint   # ESLint

## ⚠️ CRITICAL — AWS Deployment
NEVER deploy to any AWS account other than `rutabrasil` (account 206752816560).
Before any aws/cdk command: aws sts get-caller-identity --profile rutabrasil

## Stack
- React 19 + TypeScript + Vite
- Redux Toolkit for auth state
- AWS Amplify 6.x + AppSync GraphQL
- Tailwind CSS 4.x via @tailwindcss/vite
- React Router DOM 7.x

## Architecture
- src/lib/amplify-client.ts — generateClient() singleton
- src/stores/ — Redux slices (auth only initially)
- src/router/ — PrivateRoute/PublicRoute pattern
- src/pages/private/ — admin pages (Destinations, Rutas, Organizations)
- amplify_outputs.json — AWS endpoints (rutabrasil sandbox, us-east-2)
