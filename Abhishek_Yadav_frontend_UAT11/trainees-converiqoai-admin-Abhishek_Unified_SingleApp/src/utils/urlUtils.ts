/**
 * Validates a redirect URL to prevent Open Redirect attacks.
 * Only allows internal relative routes starting with a single forward slash.
 * 
 * Phase 1 Security Fix: Enhanced validation to prevent all open redirect vectors
 * 
 * @param url The URL to validate
 * @param fallback The fallback URL if validation fails (default: '/')
 * @returns A safe redirect URL
 */
export const getSafeRedirectUrl = (url: string | null | undefined, fallback: string = '/'): string => {
  if (!url) return fallback;

  // Normalize URL
  const trimmedUrl = url.trim();

  // Enhanced security checks to prevent open redirect attacks:
  // 1. Must start with '/' (relative path only)
  // 2. Must NOT start with '//' (absolute URL bypass like //evil.com)
  // 3. Must NOT start with '\\\\' (UNC path bypass)
  // 4. Must NOT contain protocols (http://, https://, ftp://, etc.)
  // 5. Must NOT contain JavaScript schemes (javascript:, data:, vbscript:)
  // 6. Must NOT contain backslashes (some browsers normalize \ to /)
  // 7. Must NOT contain null bytes or control characters
  // 8. Must NOT contain encoded characters that could decode to dangerous schemes
  const lowerUrl = trimmedUrl.toLowerCase();
  
  const isSafe = 
    trimmedUrl.startsWith('/') && 
    !trimmedUrl.startsWith('//') && 
    !trimmedUrl.startsWith('\\\\') &&
    !lowerUrl.includes('http://') &&
    !lowerUrl.includes('https://') &&
    !lowerUrl.includes('ftp://') &&
    !lowerUrl.includes('file://') &&
    !lowerUrl.includes('javascript:') &&
    !lowerUrl.includes('data:') &&
    !lowerUrl.includes('vbscript:') &&
    !trimmedUrl.includes('\\') &&
    !trimmedUrl.includes('\0') && // Null byte
    !/[\x00-\x1F\x7F]/.test(trimmedUrl) && // Control characters
    !trimmedUrl.includes('%00') && // Encoded null byte
    !trimmedUrl.includes('%2f') && // Encoded forward slash
    !trimmedUrl.includes('%5c') && // Encoded backslash
    trimmedUrl.length < 2048; // Reasonable length limit

  return isSafe ? trimmedUrl : fallback;
};
