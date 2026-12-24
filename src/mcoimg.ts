// MeshCore Open's small pictures (MCOimg) sent as channel data, turned into the text form the same app sends when
// binary won't do: "im3:" + base91(0x13 | body) for v3, "im4:" + base91(body) for v4. Kept and shown as that text
// (the page draws v3 pictures with MCOimg's own decoder: public/mcoimg-view.js).
//
// Channel data (type 0x0120): senderNameLen (varuint) | senderName (UTF-8) | subtype << 4 | version | body.
// Formats from MCOimg (MIT, github.com/HDDen/meshcore-open), as vendored in MeshCore Open (lib/helpers/mcoimg).

/** The channel data type MCOimg pictures go out as. */
export const MCOIMG_DATA_TYPE = 0x0120;
const V3 = 0x13, V4 = 0x14; // subtype 1 (picture), version 3 or 4
/** basE91, as MCOimg writes it (the same alphabet for v3 and v4). */
const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789!#$%&()*+,./:;<=>?@[]^_`{|}~"';

export function base91(bytes: Uint8Array): string {
  let out = "", queue = 0, bits = 0;
  for (const byte of bytes) {
    queue |= byte << bits; bits += 8;
    if (bits > 13) {
      let v = queue & 8191;
      if (v > 88) { queue >>>= 13; bits -= 13; } else { v = queue & 16383; queue >>>= 14; bits -= 14; }
      out += ALPHABET[v % 91]! + ALPHABET[Math.floor(v / 91)]!;
    }
  }
  if (bits > 0) { out += ALPHABET[queue % 91]!; if (bits > 7 || queue > 90) out += ALPHABET[Math.floor(queue / 91)]!; }
  return out;
}

/** The most channel data the radio sends in one packet, as MeshCore Open counts it (its spec says 165). */
export const MCOIMG_CHANNEL_DATA_MAX = 163;
/** Channel data with pictures: firmware version code 11 and newer (as MeshCore Open checks). */
export const CHANNEL_DATA_MIN_FIRMWARE = 11;

/** The channel data for a picture: the sender's name, then the app payload (0x13 | body or 0x14 | body). */
export function mcoimgChannelData(sender: string, app: Uint8Array): Uint8Array {
  const name = Buffer.from(sender, "utf8"), len: number[] = [];
  let n = name.length;
  do { len.push((n & 0x7f) | (n > 0x7f ? 0x80 : 0)); n >>>= 7; } while (n);
  return Uint8Array.from([...len, ...name, ...app]);
}

/** The picture an app payload carries, as its im3:/im4: text; null when it isn't one. */
export function mcoimgText(app: Uint8Array): string | null {
  if (app.length < 5) return null;
  return app[0] === V3 ? "im3:" + base91(app) : app[0] === V4 ? "im4:" + base91(app.subarray(1)) : null;
}

/** A picture sent as channel data: who sent it (the name their radio uses) and its text form. Null for anything else. */
export function mcoimgFromChannelData(data: Uint8Array): { sender: string; text: string } | null {
  let at = 0, len = 0;
  for (let shift = 0; ; shift += 7) {
    if (at >= data.length || shift > 28) return null;
    const b = data[at++]!; len |= (b & 0x7f) << shift;
    if (!(b & 0x80)) break;
  }
  if (at + len + 1 > data.length) return null;
  const sender = Buffer.from(data.subarray(at, at + len)).toString("utf8").trim();
  const kind = data[at + len]!, body = data.subarray(at + len + 1);
  if (body.length < 4 || /[\0\n]/.test(sender)) return null; // a nonce, a header and at least two bytes of picture
  if (kind === V3) return { sender, text: "im3:" + base91(Uint8Array.from([V3, ...body])) };
  if (kind === V4) return { sender, text: "im4:" + base91(body) };
  return null;
}
