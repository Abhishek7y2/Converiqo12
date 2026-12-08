import { describe, it, expect } from 'vitest';
import {
  extractCallerIdentityFromTexts,
  isPlaceholderCallerName,
} from '../src/modules/voice/caller-identity';

describe('Caller Identity Extraction', () => {
  it('extracts customer name, phone, email, and location from natural Hinglish/English turns', () => {
    const res = extractCallerIdentityFromTexts([
      'Hello, I want to buy samosa',
      'Mera naam Rahul Sharma hai aur mera number 9876543210 hai',
      'Delivery Okhla Phase One mein chahiye, email rahul.sharma@example.com',
    ]);

    expect(res.name).toBe('Rahul Sharma');
    expect(res.phone).toBe('+919876543210');
    expect(res.email).toBe('rahul.sharma@example.com');
    expect(res.location).toBe('Okhla Phase One');
  });

  it('does not extract non-name phrases like "I am looking" or "I am fine"', () => {
    const res = extractCallerIdentityFromTexts([
      'I am fine, thank you',
      'I am looking for cakes',
      'Yes, I am calling about samosa order',
    ]);

    expect(res.name).toBeUndefined();
  });

  it('detects placeholder caller names accurately', () => {
    expect(isPlaceholderCallerName('Voice Caller')).toBe(true);
    expect(isPlaceholderCallerName('Voice Caller (Noida Prospect)')).toBe(true);
    expect(isPlaceholderCallerName('Voice Playground Caller')).toBe(true);
    expect(isPlaceholderCallerName('Rahul Sharma')).toBe(false);
  });
});
