# Collector

The site's own visit counter: a Cloudflare Worker (`src/index.ts`) that stores events in
a D1 database (`schema.sql`). The tracker on the site (`src/scripts/tracker.ts`) sends to
it, and the admin panel's Analytics page reads from it, through the portfolio Edge
Function (`egito-backend`), which holds the read key. It replaced Umami Cloud, and follows
Umami's choices wherever there was one to follow (see the top of `src/core.ts`).

Nothing personal is stored: no IP address, no cookie, nothing on the visitor's device.
A visitor is a one-way hash of IP, browser, the month and a secret.

Bots and my own browsers are kept, not dropped, with a `flag` saying why: `me` (switched
with `?no-track`), `webdriver` or `no-screen` (what the tracker saw), `bot-ua` (a
crawler's user agent, seen here). The dashboard hides them by default. What's still
dropped is what isn't the tracker at all: another origin, a malformed body, a page that
isn't on the site.

Reading the data takes the `READ_KEY`. Three wrong keys from one network in an hour lock
that network out for the rest of the hour.

## Setting it up (once)

From this folder:

```sh
npm install
npx wrangler login                         # opens the browser to sign in to Cloudflare
npx wrangler d1 create portfolio-events    # prints a database_id: paste it into wrangler.toml
npm run schema:remote                      # creates the tables
npx wrangler secret put READ_KEY           # the key for reading
npx wrangler secret put SALT_SECRET        # a long random string, never needed again
npm run deploy                             # prints the Worker's address
```

Then put the Worker's address (no slash at the end) in `src/config/site.ts`, under
`analytics.collector`, and deploy the site. In `egito-backend`, set the same address and
key as the function's `COLLECTOR_URL` and `COLLECTOR_READ_KEY` secrets.

A random string for each secret: `node -e "console.log(crypto.randomUUID() + crypto.randomUUID())"`.

## Changing an existing database

`schema.sql` makes a new database whole. A change to a database that already exists goes
in `migrations/`, one file per change, run once with `--remote` (and `--local` for the dev
database), before deploying the Worker that needs it:

```sh
npx wrangler d1 execute portfolio-events --remote --file migrations/2026-11-23-flag.sql
```

## Working on it

```sh
printf 'READ_KEY=dev-read-key\nSALT_SECRET=dev-salt\n' > .dev.vars
npm run schema:local
npm run dev                      # http://127.0.0.1:8787
npm test                         # the pure logic in src/core.ts
node test/worker.e2e.mjs         # against the running dev Worker
```

## Free plan limits

Workers: 100,000 requests a day. D1: storage and daily row reads and writes are capped,
and on the free plan going over makes requests fail rather than cost money. The site's
traffic is a few hundred events a month, far under all of it.
