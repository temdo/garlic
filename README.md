# garlic.engineering

One-page site for G.A.R.L.I.C. Astro builds static files, and a Cloudflare Worker serves them and handles the contact form (`/api/enquiry`, sent through Resend).

```sh
npm install
npm run dev       # page only, without the form handler
npm run preview   # page and form, like in production
npm run check     # types
npm test          # form handler tests
```

To test the form locally, copy `.dev.vars.example` to `.dev.vars` and fill it in.

## Cloudflare

Workers Builds deploys `main`:

- Build command: `npm run build`
- Deploy command: `npx wrangler deploy`

Set these in the Worker under Settings > Variables and Secrets. Never commit them.

| Name | Type | Value |
| --- | --- | --- |
| `RESEND_API_KEY` | Secret | Resend API key |
| `ENQUIRY_TO` | Text or secret | Recipient; separate several with commas |
| `ENQUIRY_FROM` | Text or secret | Sender on a domain that is verified in Resend |

Previews do not get these values, so the form shows an error there.

`reference/current-site/` is a copy of the WordPress page this site was ported from.
