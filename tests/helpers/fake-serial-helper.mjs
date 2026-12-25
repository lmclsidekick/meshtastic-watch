// A stand-in for Windows' serial reader helper (src/win-serial.ts), speaking the same protocol on any platform:
// OPEN / ERR <why> on stderr, then stdin -> stdout (an echoing "radio") until stdin closes.
// WATCH_SERIAL_PORT picks the behaviour: "missing" can't open; "lose" fails after the first bytes; "crash" exits at once.
const port = process.env.WATCH_SERIAL_PORT;
if (port === "missing") { process.stderr.write(`ERR The port '${port}' does not exist.\n`); process.exit(2); }
process.stderr.write("OPEN\n");
if (port === "crash") process.exit(3);
process.stdin.on("data", (b) => {
  if (port === "lose") { process.stderr.write("LOST The device does not recognize the command.\n"); process.exit(1); }
  process.stdout.write(b);
});
process.stdin.on("end", () => process.exit(0));
