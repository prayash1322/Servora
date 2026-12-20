# Servora | Two-minute project film

**Opening shot**  Two provider dashboards side by side. Freeze on the same request. Cut the music for one beat as the first provider clicks Accept.

**Visual direction**  Use a short skydive-style descent into Surat, then match the landing point to the location pin in the real app. Keep the effect to three seconds. Use quiet wind, a click on acceptance and a single chime on completion. Keep the product screens readable. Use the same job reference throughout.

| Time | Show | Voiceover |
| --- | --- | --- |
| 0:00 to 0:08 | Two providers, one request. Cut before revealing the result. | “Two electricians see the same paid booking. They both tap Accept. Who gets it?” |
| 0:08 to 0:18 | Descent into the area picker. Type Adajan, then select 395009. | “I’m Prayash. I built Servora to handle what happens between booking a home service and confirming the work is done.” |
| 0:18 to 0:33 | Provider selects Electrical, saves the PIN and turns on availability. Cut to customer checking fan installation. | “Finding a neighborhood is easy. Knowing whether someone can serve it is harder. Servora checks the provider’s trade, approval, availability and service area.” |
| 0:33 to 0:48 | Customer selects a future appointment, reviews the total and slides to pay. Display a small Test checkout caption. | “The customer chooses a time. The server checks coverage and pricing again. Once Razorpay confirms the test payment, the job appears for matching providers.” |
| 0:48 to 1:05 | Return to the opening split screen. Show the winner and the other screen refreshing. | “Here’s the answer. The first database update that finds the job still open wins. The second request can’t overwrite it, even if that screen is a few seconds behind.” |
| 1:05 to 1:22 | My bookings and provider code entry. Mask digits. Show the change to In progress, then request completion. | “The customer shares a start code when the professional arrives. After the work, a different code lets the customer confirm completion. The provider never gets those codes from the jobs list.” |
| 1:22 to 1:38 | Admin dashboard, provider review status, service image and price controls. Hide personal data. | “The admin can review providers, update the catalog and step in before a job starts. Each portal has its own responsibilities, and the API checks permissions.” |
| 1:38 to 1:54 | Zoom into the conditional update, then show the matching tests running. | “I used Codex to help trace bugs and build regression tests. I set the product rules and tested them across the three portals. My favorite test is the one we opened with.” |
| 1:54 to 2:00 | Completed booking, rating, then the Servora wordmark. | “Two providers. One accepted job. One customer who decides when it’s done. That’s Servora.” |

## Before recording

- Use separate test browser profiles for one customer and two approved electrical providers. Save 395009 and turn availability on for both. Use an active electrical service and a free future slot.
- Use sample documents, test payment credentials and a controlled inbox. Hide email addresses, street addresses, OTPs, session URLs, keys and real KYC files.
- Keep both provider windows visible. Allow a polling cycle or refresh. If a live race is awkward, show the automated competing-claims test instead. Label time cuts and simulations.
- Run `node --test backend/test/job-offers.test.js` for the closing shot. Record the actual result.
