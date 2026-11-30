// npm run notify:test : sends one test alert to every configured channel (NOTIFY_* variables) and says what happened.
import { Notifier, channelsFor, notifyConfigFromEnv, describe } from "./notify.js";

let config;
try { config = notifyConfigFromEnv(); } catch (e) { console.error((e as Error).message); process.exit(1); }
const channels = channelsFor(config);
if (!channels.length) {
  console.log("No phone alerts are set up. Set NOTIFY_NTFY_URL, NOTIFY_TELEGRAM_TOKEN + NOTIFY_TELEGRAM_CHAT, or NOTIFY_WEBHOOK_URL\n" +
    "(see \"Phone alerts\" in the README), then run this again.");
  process.exit(1);
}
console.log(`Sending a test alert to ${describe(config)}...`);
const results = await new Notifier(channels, config).test();
for (const r of results) console.log(r.ok ? `  ${r.name}: sent` : `  ${r.name}: FAILED - ${r.error}`);
process.exit(results.every((r) => r.ok) ? 0 : 1);
