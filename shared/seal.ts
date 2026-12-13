import { FIELDS, type Complaint } from './schema.ts';

/**
 * Tamper check for a finished complaint. Its fingerprint is a SHA-256 over a canonical JSON of the complaint, the
 * time it was made and its reference number. The QR code carries that same JSON, compressed, with the fingerprint,
 * so /verify can recompute it on any device without a server.
 *
 * A fingerprint shows the text was not changed after it was made. It is not a signature: it does not show who made it.
 */

export interface Sealed {
  ref: string;
  createdAt: string;
  complaint: Omit<Complaint, 'uncertain'>;
}

/** JSON with keys in sorted order at every level, so the same complaint always gives the same text. */
export const canonical = (v: unknown): string =>
  Array.isArray(v)
    ? `[${v.map(canonical).join(',')}]`
    : v && typeof v === 'object'
      ? `{${Object.keys(v)
          .filter((k) => (v as Record<string, unknown>)[k] !== undefined)
          .sort()
          .map((k) => `${JSON.stringify(k)}:${canonical((v as Record<string, unknown>)[k])}`)
          .join(',')}}`
      : JSON.stringify(v);

/** Only what the letter says: the review screen's "Please check" marks are not part of the complaint. */
export function sealOf(s: { ref: string; createdAt: string; complaint: Complaint }): Sealed {
  const complaint = Object.fromEntries(FIELDS.map((f) => [f, s.complaint[f]])) as unknown as Sealed["complaint"];
  complaint.offences = s.complaint.offences.map(({ id, section, title, reason }) => ({ id, section, title, reason }));
  return { ref: s.ref, createdAt: s.createdAt, complaint };
}

const hex = (b: ArrayBuffer) => Array.from(new Uint8Array(b), (x) => x.toString(16).padStart(2, '0')).join('');

/** The full SHA-256 fingerprint, 64 hex characters. */
export async function fingerprint(s: { ref: string; createdAt: string; complaint: Complaint }) {
  return hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(canonical(sealOf(s)))));
}

/** The first 12 characters in groups of four, easy to read aloud and compare: "3fa2 9c1b 07de". */
export const shortHash = (h: string) => h.slice(0, 12).replace(/(.{4})(?=.)/g, '$1 ');

/* ---------- the compact code: deflate, then base64url ---------- */

const b64 = (bytes: Uint8Array) => {
  let s = '';
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};
const unb64 = (s: string) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
const pipe = async (bytes: Uint8Array, stream: CompressionStream | DecompressionStream) =>
  new Uint8Array(await new Response(new Blob([bytes as BlobPart]).stream().pipeThrough(stream)).arrayBuffer());

/** The complaint and its fingerprint as one short URL-safe string. */
export async function encodeSeal(s: Sealed, hash: string) {
  return `1.${b64(await pipe(new TextEncoder().encode(canonical({ ...s, h: hash })), new CompressionStream('deflate-raw')))}`;
}

/** Fingerprint only, for a complaint too long for one QR code. */
export const fingerprintCode = (ref: string, hash: string) => `h.${ref}.${hash}`;

export type Check =
  | { status: 'unchanged' | 'modified'; seal: Sealed; hash: string; claimed: string }
  | { status: 'fingerprint'; ref: string; claimed: string }
  | { status: 'invalid' };

/**
 * Reads a verify link, or the code on its own, and recomputes the fingerprint. A fingerprint copied from the printed
 * letter, if given, must match too: changing the text and the code's own fingerprint together is caught there.
 */
export async function verifyCode(input: string, printed = ''): Promise<Check> {
  const code = input.trim().split('#').at(-1)!.trim();
  const fp = printed.replace(/[^0-9a-f]/gi, '').toLowerCase();
  const agrees = (h: string) => !fp || h.startsWith(fp);
  try {
    const only = /^h\.([\w-]{1,40})\.([0-9a-f]{64})$/.exec(code);
    // Nothing to recompute: the page shows the fingerprint for comparing with the printed letter by eye.
    if (only) return { status: 'fingerprint', ref: only[1], claimed: only[2] };
    if (!code.startsWith('1.')) return { status: 'invalid' };
    const data = JSON.parse(new TextDecoder().decode(await pipe(unb64(code.slice(2)), new DecompressionStream('deflate-raw'))));
    if (!data || typeof data.h !== 'string' || typeof data.ref !== 'string' || typeof data.createdAt !== 'string' || !data.complaint) {
      return { status: 'invalid' };
    }
    const { h, ...rest } = data;
    const complaint = { ...emptyFields(), ...rest.complaint, offences: Array.isArray(rest.complaint.offences) ? rest.complaint.offences : [] };
    const seal: Sealed = { ref: rest.ref, createdAt: rest.createdAt, complaint };
    const hash = await fingerprint({ ...seal, complaint: { ...complaint, uncertain: [] } });
    return { status: hash === h && agrees(hash) ? 'unchanged' : 'modified', seal, hash, claimed: h };
  } catch {
    return { status: 'invalid' };
  }
}

const emptyFields = () => Object.fromEntries(FIELDS.map((f) => [f, ''])) as Record<(typeof FIELDS)[number], string>;
