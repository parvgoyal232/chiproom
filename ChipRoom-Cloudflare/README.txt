CHIP ROOM — Cloudflare Workers
===============================
The original Chip Room interface and room database logic, packaged for deployment
on a personal Cloudflare account. All chips are virtual and have no cash value.

On your computer:
1. Install Node.js LTS (22 or newer) from https://nodejs.org.
2. Extract this ZIP, open this folder in VS Code, and open Terminal > New Terminal.
3. Run: npm install
4. Run: npm run login
   Sign in to YOUR Cloudflare account in the browser and authorize Wrangler.
5. Run: npm run deploy
   Approve any prompts to create the Worker, D1 database, and apply migrations.
   If asked to register a workers.dev subdomain, do so and rerun the command.
6. Once the migration has completed, open the workers.dev URL printed by Wrangler.
   Create a new room and invite a friend from the other device.

Wrangler automatically provisions a new D1 database and adds its ID to the
configuration. Do not run this command in another account using the already
updated configuration without changing the D1 database binding.

The new deployment starts with an empty database. Existing ChatGPT-hosted rooms
and browser sessions do not migrate. The original deployment is unchanged.
