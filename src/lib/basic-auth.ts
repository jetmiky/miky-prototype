const textEncoder = new TextEncoder();
const utf8Decoder = new TextDecoder('utf-8', { fatal: true });

/**
 * Constant-time string comparison using Uint8Array XOR so Edge middleware
 * avoids Node-only crypto APIs and length-short-circuiting.
 */
export function constantTimeEqual(a: string, b: string): boolean {
  const aBytes = textEncoder.encode(a);
  const bBytes = textEncoder.encode(b);
  const maxLen = Math.max(aBytes.length, bBytes.length);

  let diff = aBytes.length ^ bBytes.length;
  for (let i = 0; i < maxLen; i += 1) {
    diff |= (aBytes[i] ?? 0) ^ (bBytes[i] ?? 0);
  }
  return diff === 0;
}

function decodeBase64Utf8(encoded: string): string | null {
  try {
    const binary = atob(encoded);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) {
      bytes[i] = binary.charCodeAt(i);
    }
    return utf8Decoder.decode(bytes);
  } catch {
    return null;
  }
}

/**
 * Verifies an HTTP Basic Authorization header against expected credentials.
 */
export function verifyBasicAuthHeader(
  authHeader: string | null,
  expectedUser: string,
  expectedPass: string,
): boolean {
  if (!authHeader || !expectedUser || !expectedPass) {
    return false;
  }

  const match = /^Basic\s+(\S+)$/i.exec(authHeader.trim());
  if (!match?.[1]) {
    return false;
  }

  const decoded = decodeBase64Utf8(match[1]);
  if (decoded === null) {
    return false;
  }

  const colonIndex = decoded.indexOf(':');
  if (colonIndex === -1) {
    return false;
  }

  const providedUser = decoded.slice(0, colonIndex);
  const providedPass = decoded.slice(colonIndex + 1);

  const userMatches = constantTimeEqual(providedUser, expectedUser);
  const passMatches = constantTimeEqual(providedPass, expectedPass);
  return userMatches && passMatches;
}
