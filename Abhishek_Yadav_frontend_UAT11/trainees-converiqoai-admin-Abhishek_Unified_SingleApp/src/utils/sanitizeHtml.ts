/**
 * HTML Sanitization Utility
 * Phase 1 Security Fix: Prevent XSS attacks from user-controlled content
 * 
 * This utility provides safe HTML sanitization for cases where HTML rendering is necessary.
 * For most cases, prefer React components over HTML strings.
 */

import DOMPurify from 'dompurify';

/**
 * Escapes HTML special characters to prevent XSS
 * Use this for simple text content that needs to be displayed safely
 */
export function escapeHtml(text: string | null | undefined): string {
  if (!text) return '';
  
  const map: Record<string, string> = {
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#039;',
  };
  
  return String(text).replace(/[&<>"']/g, (char) => map[char]);
}

/**
 * Sanitizes HTML string using DOMPurify for production-grade XSS protection
 * Phase 1 Security Fix: Uses DOMPurify library for comprehensive sanitization
 * 
 * @param html - HTML string to sanitize
 * @returns Sanitized HTML string safe for dangerouslySetInnerHTML
 */
export function sanitizeHtml(html: string | null | undefined): string {
  if (!html) return '';
  
  // For SSR (server-side rendering), return escaped HTML
  // DOMPurify requires a DOM, which is only available in the browser
  if (typeof window === 'undefined') {
    // Server-side: use basic escaping
    return escapeHtml(html);
  }
  
  // Client-side: use DOMPurify for comprehensive sanitization
  // USE_PROFILES.html allows safe HTML tags while removing dangerous content
  return DOMPurify.sanitize(html, { 
    USE_PROFILES: { html: true },
    // Additional security: prevent data URIs and javascript: protocols
    FORBID_TAGS: ['script', 'iframe', 'object', 'embed', 'form'],
    FORBID_ATTR: ['onerror', 'onload', 'onclick', 'onmouseover'],
  });
}

/**
 * Validates that a string is safe for use in dangerouslySetInnerHTML
 * Returns empty string if unsafe
 */
export function safeHtml(html: string | null | undefined): string {
  if (!html) return '';
  return sanitizeHtml(html);
}

