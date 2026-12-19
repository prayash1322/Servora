# Servora UI verification

## Latest pre-deployment pass

Mobile Lighthouse on local production builds, signed out. Each row is a single run. Earlier measurements below are historical.

| Screen | Performance | Accessibility | Best practices | LCP | Total blocking time |
| --- | ---: | ---: | ---: | ---: | ---: |
| Customer home | 81 | 100 | 77 | 2.6 s | 490 ms |
| Provider login | 89 | 100 | 77 | 3.4 s | 200 ms |
| Admin login | 69 | 100 | 100 | 1.1 s | 3720 ms |

Prioritize admin main-thread profiling and recheck third-party cookies on the deployed customer and provider origins. No HTTP errors in these three Lighthouse runs.

All 69 API tests, three frontend tests and frontend lint passed. npm reported zero known advisories for production and development. Exact-value checks for nine configured backend secrets found no matches across 285 indexed files and 76 browser assets. The local API returned 200 for readiness and 401 for the anonymous admin session. Checked cache controls, five baseline security headers, API rate-limit headers and one allowed and one unrelated CORS origin. Hosted settings and authenticated browser journeys remain unverified.

Latest admin update supersedes the admin mobile row below. Cookie-free visits render sign-in on the server. A fresh local mobile Lighthouse run scored 70 performance, 100 accessibility and 100 best practices, with 1.0 s LCP, 3040 ms blocking time and zero layout shift. Existing cookies still require API validation. The earlier desktop result predates this change.

The backend suite now passes 69 tests, including a simulated paid booking through assignment, acceptance, start and completion over HTTP. A separate Resend onboarding test reached the account owner's mail server. Live Clerk, Razorpay and signed-in browser workflows remain unverified.

## Changes

The three panels use the shared Animate UI slide transition in `packages/ui/PageTransition.tsx`. The customer catalog and service details also share a photo transition. Reduced motion skips these animations. Navigation stays available in the surrounding layout.

| Production JavaScript | Previous | Current | Current gzip (Node zlib) |
| --- | ---: | ---: | ---: |
| Customer entry | 713.79 kB | 646.28 kB | 204.00 kB |
| Provider entry | 618.60 kB | 484.37 kB | 151.11 kB |
| Customer mobile carousel | 77.07 kB | 7.06 kB | 2.82 kB |

Entry sizes exclude subsequent requests. The provider workspace loads another 142.10 kB after sign-in. The customer entry still exceeds Vite's 500 kB warning threshold. Public catalog requests use fetch, animated search lists load on demand and the carousel uses a cancellable animation frame loop.

## Chrome checks

- Customer home fit at 356, 390, 434 and 853 CSS pixels. The service list and detail fit at 390 pixels. Checked the next-slide control, service selection, back navigation and the transition marker appearing and clearing.
- Provider and admin sign-in screens fit at 356 CSS pixels. The six admin OTP slots fit on one row.
- Production builds passed for all three apps. Frontend lint and three customer unit tests passed.
- Verify the signed-in admin catalog, provider jobs and checkout with test accounts before release. These checks covered public pages and sign-in screens only.

## Lighthouse

Local production previews with the customer API proxied at /api and a read-only HTTPS bridge for the anonymous admin session check. Scores are single lab runs and can vary with host load.

| Page | Device | Performance | Accessibility | Best practices | LCP | Blocking time | CLS |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Customer home | Mobile | 76 | 100 | 77 | 1.2 s | 1110 ms | 0.021 |
| Customer home | Desktop | 86 | 100 | 77 | 0.8 s | 300 ms | 0.013 |
| Provider sign-in | Mobile | 78 | 100 | 77 | 3.5 s | 520 ms | 0 |
| Provider sign-in | Desktop | 97 | 100 | 77 | 1.2 s | 10 ms | 0 |
| Admin sign-in | Mobile | 48 | 100 | 96 | 4.8 s | 1600 ms | 0 |
| Admin sign-in | Desktop | 67 | 100 | 96 | 1.4 s | 560 ms | 0 |

Admin sign-in now uses a CSS grid at widths up to 768px. Verified the final form at 320 CSS pixels in Chrome. The mobile run still shows substantial blocking time. Profile admin initialization and session latency on the deployed host before release.

Lighthouse flagged the anonymous admin session check returning 401. Keep authentication enforced. The customer and provider reports flagged third-party cookies and browser issues with the Clerk development setup. Retest with the deployed Clerk instance.
