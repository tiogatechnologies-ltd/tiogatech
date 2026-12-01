# Spin & Win — Retail gamification (design, 1 Dec 2026)

A Temu-style "spin & win" layer for the **shop only** (`/retail`, `/catalog`, `/product/*`), themed on what Tioga sells: energy. It is off by default and has an on/off switch. Everything is built and tasted on localhost before anything is published.

## The idea in one line
Visitors charge up a **Power Wheel** for real rewards. Each reward unlocks at a cart size just above what they would normally buy. A **Charge Meter** then shows exactly how much more to add, so the game raises basket size instead of just giving money away.

## Mechanics

| Piece | What the visitor sees | Why it sells |
|---|---|---|
| **Power Wheel** | 8-segment energy wheel with chasing gold lights, a ticking pointer, a 5-second spin and a confetti reveal | The Temu thrill, on brand |
| **Daily spin** | 1 free spin per day (Lagos time); the wheel opens once by itself ~6s after the first shop visit of the day | Brings people back daily |
| **Earn more spins** | +1 for leaving a WhatsApp number (once, saved as a lead); +1 for the first add-to-cart of the day; "Bonus Spin" segment on the wheel | Lead capture + cart adds |
| **Reward wallet** | Won rewards with a live 48-hour countdown, the minimum cart, and the code | Real, visible urgency |
| **Charge Meter** | Battery bar in the cart: "Add ₦42,000 more to unlock ₦5,000 OFF", fills as the cart grows; also shows free delivery when that threshold applies | The basket-size lever |
| **Launcher** | Floating "Power Up" button on the left with the spins-left count and a pulse when a spin is waiting | Always one tap away |
| **Checkout** | The best eligible reward is applied automatically; a mystery-gift win is written into the order notes for the team | No friction to redeem |

## Default prizes (all editable in Admin › Retail Promotions)

| Segment | Reward | Unlocks at cart | Max discount | Odds |
|---|---|---|---|---|
| 3% OFF | percent | ₦50,000 | ₦15,000 | 28% |
| 20% OFF Jackpot | percent | ₦500,000 | ₦150,000 | 1% |
| ₦5,000 OFF | flat | ₦100,000 | — | 20% |
| Bonus Spin | extra spin | — | — | 12% |
| 5% OFF | percent | ₦150,000 | ₦30,000 | 18% |
| Mystery Gift | free item | ₦200,000 | — | 8% |
| 7% OFF | percent | ₦300,000 | ₦50,000 | 8% |
| ₦20,000 OFF | flat | ₦500,000 | — | 5% |

## Honesty rules (built in)
- A real weighted random draw, with the odds published in the Rules panel. No "illustrative wheel where everyone gets the best result".
- Every reward shows its minimum cart and expiry up front.
- One discount code per order, as today.

## Toggle
- `gamification.enabled` in `site_settings` (default **off**).
- An admin switch sits in the Admin Section Controls bar on `/retail`, plus a full settings card in Admin › Retail Promotions.
- Visitors can also tap "Hide games" to dismiss it for themselves.

## Try it on localhost
1. Run `npm run dev` and open `http://localhost:8080/retail?powerup=on`. This turns the game on for that browser tab only and never touches the live setting. `?powerup=off` turns it off again. It is ignored in production builds.
2. The wheel opens by itself after ~6 seconds. Spin it, close it, then use the **Power Up** launcher at the bottom left.
3. Add a product to the cart: you get a bonus spin, and the cart shows the Charge Meter.
4. To redeem at checkout, the prize codes must exist. Sign in as admin → Admin › Retail Promotions → **Spin & Win** card → **Create missing codes**. Until then, checkout reports "Code not found".
5. Use **Reset my game (test)** on the same card to get fresh spins on your browser.

Files: `src/lib/powerUp.ts` (engine + tests in `src/test/powerUp.test.ts`), `src/hooks/usePowerUp.ts`, `src/components/retail/game/*`, `src/components/admin/PowerUpAdminCard.tsx`, plus small hooks into `Checkout.tsx`, `CartDrawer.tsx`, `Retail.tsx`, `App.tsx`, `AiChatWidget.tsx` (Telegram link; the timed Telegram popup was removed).

## Before going live (v2, must do)
v1 draws prizes in the browser and uses shared codes in the `discounts` table. That is fine for tasting, but before publishing:
1. **Spin on the server.** Add a database function/edge function that draws the prize and issues a **unique, single-use, 48-hour code** per win, with rate limits per device and phone.
2. **Stop public reads of `discounts`.** Today any visitor can list every active code (policy "Public can read active discounts"); `validate-discount` and `paystack-init` use the service role and don't need it.
3. **Enforce the max-discount cap on the server** (`validate-discount` + `paystack-init`). In v1 the cap is applied in checkout only.
4. **Legal check.** Prize promotions in Nigeria may need approval (NLRC / FCCPC). Confirm with a lawyer before launch.
