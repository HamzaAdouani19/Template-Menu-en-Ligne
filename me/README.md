# Cafe & Restaurant Digital Menu

A reusable React, Vite, TypeScript, and Firebase template for cafes and restaurants.

## Configure

Edit `src/data/business.ts` and choose `CAFE_PRESET` or `RESTAURANT_PRESET`.
The configuration controls the business name, logo, colors, fonts, address, opening hours,
phone, social links, Wi-Fi, currency, delivery fee, and enabled modules.

Menu categories and products are managed in the Firebase-backed admin dashboard.

## Run locally

1. Install dependencies: `npm install`
2. Configure Firebase variables from `.env.example`
3. Start the app: `npm run dev`

## Validate

- Type check: `npm run lint`
- Tests: `npm test`
- Production build: `npm run build`

## Firebase Google sign-in

In Firebase Console, open **Authentication > Settings > Authorized domains** and add every
hostname serving the app, such as `localhost` for local development or the production hosting
domain. Do not include the protocol or port. Enable the Google provider under
**Authentication > Sign-in method**.
