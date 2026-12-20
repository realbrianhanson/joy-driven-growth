# Set up your own copy

This project works on its own after you remix it. It holds no address, inbox or account of any other deployment. Do these steps in your own Lovable project.

## 1. Required

1. **Backend.** Turn on Lovable Cloud in your remix. Ask Lovable to run every migration in `supabase/migrations` and to deploy every function in `supabase/functions`.
2. **Sign in.** Create your account on `/signup`. The first account owns its own workspace.
3. **Publish.** Click Publish. Form links, wall links and widget code use the address the app is served from, so they point at your site from the first minute.

## 2. Your own domain and contact details

| What | Where | Value |
| --- | --- | --- |
| Domain in copied links | `SITE_SETTINGS.publicUrl` in `src/lib/site-settings.ts` | `https://your-domain.com`. Leave it empty to use the address the app is served from. |
| Domain in share previews | The same `SITE_SETTINGS.publicUrl` | Filled in when the app is built. While it is empty the page ships without a fixed address and uses the one it is served from. |
| Sales inbox on the plan pages | `SITE_SETTINGS.salesEmail` in `src/lib/site-settings.ts` | Your address. While it is empty the contact buttons are hidden and the plan page says paid plans are not available. |
| Domain in emails and texts | Secret `PUBLIC_APP_URL` | The same domain as above. |
| Invite sender | Secrets `RESEND_API_KEY` and `INVITE_FROM_EMAIL` | A sender on a domain you verified in Resend, such as `Acme <invites@your-domain.com>`. Until both are set, no email is sent and you copy the invite link from the Team page. |
| Search and share tags | `index.html` | Replace the canonical link, the `og:url`, the two image links and the `url` in the JSON block with your domain. |
| Sign-in emails | Lovable Cloud, Users, URL settings | Add your domain as the site address and as an allowed redirect. |

Ignore `VITE_PUBLIC_APP_URL` if your copy still lists it. It only applies to the backend it was written for, and yours is a different one.

## 3. Try the whole flow with a sample

No third-party service is needed for this.

1. Forms, New form, Publish. Copy the form link.
2. Open the link in a private window and send a made-up testimonial.
3. Testimonials: it shows under Needs review. Approve it.
4. Widgets, New widget: tick it, Save and get code. Paste the code into any page.
5. Walls, New wall: add it, publish, open the wall link in a private window.

## 4. Optional services

Each one is off until you add its secrets. The app says so instead of pretending.

- **Billing (Stripe).** See "Turn on billing" in the README. Until then nobody is charged.
- **Text campaigns (Twilio).** See "Turn on text campaigns" in the README. The scheduler is off in a fresh copy.
- **Invite emails (Resend).** See the table above.
