# GreenLedger

## Project
GreenLedger is a bilingual (EN/FR) platform connecting green project developers with investors. Built with Next.js 14+ App Router, TypeScript, Tailwind CSS, Supabase, and next-intl for i18n.

## Commands
- pnpm dev — start dev server
- pnpm build — production build
- pnpm lint — run linter

## Architecture
- Next.js App Router with /app/[locale]/ structure
- Supabase for auth, database, and file storage
- Claude API for Green Score computation
- next-intl for EN/FR internationalization
- All routes under /app/[locale]/

## Conventions
- TypeScript strict mode, no `any` types
- Server Components by default, 'use client' only when needed
- Every user-facing string must use next-intl translations
- Supabase queries always use typed client
- File naming: kebab-case for files, PascalCase for components
- Use Zod for form validation
- Tailwind for all styling, no CSS modules

## User Roles
- developer: submits green projects
- investor: browses and contacts project developers
- admin: reviews and verifies projects

## Environment Variables
- NEXT_PUBLIC_SUPABASE_URL
- NEXT_PUBLIC_SUPABASE_ANON_KEY
- SUPABASE_SERVICE_ROLE_KEY
- ANTHROPIC_API_KEY
