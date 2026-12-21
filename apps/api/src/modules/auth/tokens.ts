import { createHash, randomBytes, randomUUID } from "node:crypto";
import { type CryptoKey, exportJWK, generateKeyPair, importJWK, importPKCS8, type JWK, jwtVerify, SignJWT } from "jose";

export interface KeySet {
  privateKey: CryptoKey;
  publicKey: CryptoKey;
  kid: string;
  jwk: JWK;
}

export async function loadKeys(pem: string | undefined): Promise<{ keys: KeySet; generated: boolean }> {
  let privateKey: CryptoKey;
  let generated = false;
  if (pem && pem.trim()) {
    privateKey = (await importPKCS8(pem.replace(/\\n/g, "\n"), "RS256", { extractable: true })) as CryptoKey;
  } else {
    const pair = await generateKeyPair("RS256", { extractable: true });
    privateKey = pair.privateKey as CryptoKey;
    generated = true;
  }
  // Private key-ээс public JWK гаргана.
  const full = await exportJWK(privateKey);
  const jwk: JWK = { kty: full.kty, n: full.n, e: full.e, alg: "RS256", use: "sig" };
  const kid = createHash("sha256").update(`${jwk.n}.${jwk.e}`).digest("base64url").slice(0, 16);
  jwk.kid = kid;
  const publicKey = (await importJWK(jwk, "RS256")) as CryptoKey;
  return { keys: { privateKey, publicKey, kid, jwk }, generated };
}

export async function signAccessToken(
  keys: KeySet,
  issuer: string,
  accountId: string,
  ttlSec: number,
): Promise<string> {
  return new SignJWT({})
    .setProtectedHeader({ alg: "RS256", kid: keys.kid })
    .setIssuer(issuer)
    .setSubject(accountId)
    .setIssuedAt()
    .setExpirationTime(`${ttlSec}s`)
    .setJti(randomUUID())
    .sign(keys.privateKey);
}

export async function verifyAccessToken(keys: KeySet, issuer: string, token: string): Promise<string> {
  const { payload } = await jwtVerify(token, keys.publicKey, { issuer, algorithms: ["RS256"] });
  if (!payload.sub) throw new Error("sub байхгүй");
  return payload.sub;
}

export function newRefreshToken(): string {
  return randomBytes(32).toString("base64url");
}

export function sha256(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}
