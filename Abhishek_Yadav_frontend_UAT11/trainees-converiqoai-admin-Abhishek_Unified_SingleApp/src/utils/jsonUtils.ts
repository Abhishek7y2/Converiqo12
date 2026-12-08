/**
 * Safely parses a JSON string.
 * 
 * @param json The JSON string to parse
 * @param fallback The fallback value if parsing fails (default: null)
 * @returns The parsed object or the fallback value
 */
export const safeParseJson = <T>(json: string | null | undefined, fallback: T | null = null): T | null => {
  if (!json) return fallback;
  
  try {
    return JSON.parse(json) as T;
  } catch (error) {
    if (process.env.NODE_ENV !== 'production') {
      console.warn('Failed to parse JSON:', error, 'Original string:', json);
    }
    return fallback;
  }
};
