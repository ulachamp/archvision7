# ARCHVISION.7

The Render app serves the portfolio, saves website inquiries to PostgreSQL, and sends each inquiry to the Telegram chat configured by `CHAT_ID`. The Telegram bot is also the admin panel: send `/admin` to the bot in the same private chat set as `CHAT_ID`.

## Telegram admin menu

- **Hisobot** — project, inquiry, new inquiry, and 30-day visit counts.
- **Murojaatlar** — view customer messages, mark viewed/completed, retry failed Telegram delivery, and delete with confirmation.
- **Loyihalar** — add a project through a title/category/description/photo chat flow, edit its fields, toggle published/draft, and delete with confirmation.
- **Xizmatlar** — add, edit, and delete services.
- **Sayt matnlari** — update the homepage intro/about/contact text and contact details.
- Send `/admin` at any time to return to the menu. Send `/cancel` to cancel an active edit.

The Render service automatically registers its Telegram webhook at startup using `RENDER_EXTERNAL_URL`. It uses the existing `BOT_TOKEN` and `CHAT_ID` environment variables. No bot token or webhook secret is placed in browser JavaScript or committed to GitHub. Keep `CHAT_ID` set to your private conversation with the bot. If using a group chat, set `ADMIN_USER_ID` in Render to your Telegram numeric user ID so other group members cannot manage the site.

## Deploy on Render

The repository already has a Render Blueprint in `render.yaml`. If using the existing web service, keep its settings as `npm install --no-audit` for Build Command and `npm start` for Start Command. Ensure `DATABASE_URL` points to a Render PostgreSQL database in the same region. Keep `BOT_TOKEN` and `CHAT_ID` in the Render service's Environment settings only.

The server creates the required database tables at startup, binds to `process.env.PORT`, and provides `/health`. After the latest deploy is live, send `/admin` to the bot in Telegram.

The Blueprint uses a Free Postgres database for testing. Free Render Postgres expires after 30 days, so its records are not permanent. Free web services can sleep while idle. Use the Render service URL for the working website; GitHub Pages is only the static copy and cannot run the bot webhook or database API.

## Local checks

```sh
npm test
npm start
```
