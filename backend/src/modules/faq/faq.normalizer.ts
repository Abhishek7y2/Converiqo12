/**
 * Normalizes user queries and FAQ questions for deterministic O(1) exact matching
 * across English, Hindi, and Hinglish inputs.
 */
export function normalizeFaqText(input: string): string {
  if (!input) return '';
  return input
    .toLowerCase()
    .normalize('NFKC')
    // Remove common punctuation while preserving Devanagari, Latin, and digits
    .replace(/[?!.,;:'"()\[\]{}\-_/\\|@#$%^&*+=~`<>]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Detects dynamic, customer-specific, or transactional queries
 * (order status, refund status, account balance, live tracking, OTP, etc.)
 * so they bypass static FAQs and route to live business/CRM APIs or RAG.
 */
export function isDynamicCustomerQuery(query: string): boolean {
  if (!query) return false;
  return /\b(my order|order status|order id|track my|tracking|refund status|my refund|mera order|mera refund|mera paisa|account balance|wallet balance|invoice number|booking id|cancel my|reschedule my|otp|payment failed|transaction id)\b/i.test(
    query
  );
}
