# Controlled live-area validation

The checked-in default remains the Nilgiris box: `76.35,11.05,77.05,11.65`.

1. Stop the FIRMS proxy with Ctrl+C in its terminal.
2. Open the ignored local `.env` file and temporarily set:

   ```dotenv
   NASA_FIRMS_BBOX=76,8,80.5,14
   ```

   Keep `NASA_FIRMS_MAP_KEY` local in `.env`; do not paste it into source files, chat, logs, or commits. The order is west,south,east,north as required by NASA FIRMS.
3. Restart the proxy from the project directory with `npm run server`. The proxy reads `.env` when it starts. Leave/restart Vite as needed; its `/api/firms` requests are proxied to the local server.
4. In Fire Monitoring, refresh and choose five days. Check the server's per-source diagnostics and the app's detection count. A header-only valid CSV means that source returned zero observations for that box/period; do not add substitute markers.
5. Restore `NASA_FIRMS_BBOX=76.35,11.05,77.05,11.65` in `.env`, save, and restart `npm run server` again.

`.env` is ignored by Git. `.env.example` retains the Nilgiris default and contains no key.
