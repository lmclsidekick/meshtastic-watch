// Chat text that some MeshCore apps send in a coded form, and what Watch shows for it.
//
//   VE3:{sid}:{mode}:{packets}:{seconds}[ caption]   a voice clip (caption "PTT": a push-to-talk)
//   VM1:… VOICE [caption]                            a voice clip in another codec
//   VI1:… IMAGE [caption]                            a photo
//   VV1:… VIDEO [caption]                            a video clip
//     (fields base36; the clip itself is fetched over the radio by the apps that play it; Watch catches the pieces
//      of photos and videos fetched on a channel: media.ts)
//   im3:<base91>                                     a small photo sent as text (MeshCore Open)
//   im4:<base91>                                     a drawing sent as text (MeshCore Open)
//   g:<id>                                           a GIF
//   m:<lat>,<lon>|<label>|<flags>                    a map marker
//   #WAY:[<id>|]<name>|<lat>|<lon>|…                 a waypoint
//   #TEL:, #T:, #CAP:, #WRC:, VR3:                   team beacons and app requests: not chat, hidden
//
// The page has its own copy of this (public/index.html, codedLabel); keep the two the same.

export type CodedMessage =
  | { kind: "voice" | "talk" | "photo" | "video" | "gif"; label: string }
  | { kind: "marker" | "waypoint"; label: string; lat: number; lon: number }
  | { kind: "beacon" };

const ENVELOPE = /^(VE3|VM1|VI1|VV1):[0-9a-z]+:[0-9a-z]+:[0-9a-z]+:[0-9a-z]+(?:\s+([\s\S]*))?$/i;
const BEACON = /^(?:#TEL:[A-Za-z0-9+/=_-]+|#T:[A-Za-z0-9+/=_-]+|#CAP:(?:1|2|R):\S[\s\S]*|#WRC:[^|]*\|[\s\S]*|VR3:[0-9a-z]+:[0-9a-z]+:[0-9a-f]+)$/i;

const place = (lat: number, lon: number) => Number.isFinite(lat) && Number.isFinite(lon) && Math.abs(lat) <= 90 && Math.abs(lon) <= 180;
const num = (s: string | undefined) => (s != null && /^\s*-?\d+(\.\d+)?\s*$/.test(s) ? Number(s) : NaN);
const withCaption = (what: string, caption: string) => (caption ? `${what}: ${caption}` : what);

/** What `text` is, when an app sent it in a coded form; undefined for ordinary text. */
export function codedMessage(text: string): CodedMessage | undefined {
  const t = text.trim();
  if (BEACON.test(t)) return { kind: "beacon" };
  const env = ENVELOPE.exec(t);
  if (env) {
    const kind = env[1]!.toUpperCase();
    let caption = (env[2] ?? "").trim();
    const word = kind === "VI1" ? "IMAGE" : kind === "VV1" ? "VIDEO" : kind === "VM1" ? "VOICE" : "";
    if (word && (caption === word || caption.startsWith(word + " ") || caption.startsWith(word + "\n"))) caption = caption.slice(word.length).trim();
    if (kind === "VI1") return { kind: "photo", label: withCaption("📷 Photo", caption) };
    if (kind === "VV1") return { kind: "video", label: withCaption("🎬 Video", caption) };
    if (caption === "PTT") return { kind: "talk", label: "🎤 Push-to-talk" };
    return { kind: "voice", label: withCaption("🎤 Voice message", caption) };
  }
  if (/^im3:\S+$/.test(t)) return { kind: "photo", label: "📷 Photo" };
  if (/^im4:\S+$/.test(t)) return { kind: "photo", label: "✏️ Drawing" };
  if (/^g:[A-Za-z0-9_-]+$/.test(t)) return { kind: "gif", label: "GIF" };
  const mk = /^m:([-0-9.]+),([-0-9.]+)\|([^|]*)\|([\s\S]*)$/.exec(t);
  if (mk) {
    const lat = num(mk[1]), lon = num(mk[2]);
    if (place(lat, lon)) return { kind: "marker", label: withCaption("📍 Map marker", mk[3]!.trim()), lat, lon };
  }
  if (t.startsWith("#WAY:")) {
    const f = t.slice(5).split("|");
    // the newer form starts with an id; the older one with the name
    for (const at of [1, 0]) {
      const lat = num(f[at + 1]), lon = num(f[at + 2]);
      if (f.length >= at + 3 && place(lat, lon)) return { kind: "waypoint", label: withCaption("📍 Waypoint", (f[at] ?? "").trim()), lat, lon };
    }
  }
  return undefined;
}
