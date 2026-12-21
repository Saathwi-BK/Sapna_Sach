import { describe, it, expect, vi } from 'vitest';
import { englishPlace, englishPlacesInText, knownEnglishPlace } from '../src/placename.ts';

describe('place names in any script', () => {
  it('turns city names from all 5 languages into English', () => {
    expect(knownEnglishPlace('बेंगलुरु')).toBe('Bengaluru');
    expect(knownEnglishPlace('ಬೆಂಗಳೂರು')).toBe('Bengaluru');
    expect(knownEnglishPlace('பெங்களூரு')).toBe('Bengaluru');
    expect(knownEnglishPlace('বেঙ্গালুরু')).toBe('Bengaluru');
    expect(knownEnglishPlace('Bangalore')).toBe('Bengaluru');
    expect(knownEnglishPlace('चेन्नई')).toBe('Chennai');
  });
  it('replaces city names inside a question', () => {
    expect(englishPlacesInText('Fairs and exhibitions in बेंगलुरु this month')).toBe('Fairs and exhibitions in Bengaluru this month');
    expect(englishPlacesInText('नई दिल्ली में मेले')).toBe('Delhi में मेले');
  });
  it('keeps English names and asks OpenStreetMap only for unknown non-English names', async () => {
    const f = vi.fn(async () => new Response(JSON.stringify([{ name: 'Udupi' }]), { status: 200 }));
    expect(await englishPlace(f as any, 'Tumakuru')).toBe('Tumakuru');
    expect(await englishPlace(f as any, 'ಬೆಂಗಳೂರು')).toBe('Bengaluru');
    expect(f).not.toHaveBeenCalled();
    expect(await englishPlace(f as any, 'ಉಡುಪಿ')).toBe('Udupi');
    expect(f).toHaveBeenCalledTimes(1);
  });
  it('uses the name as given when place search is down', async () => {
    const f = vi.fn(async () => { throw new Error('down'); });
    expect(await englishPlace(f as any, 'ಕುಂದಾಪುರ')).toBe('ಕುಂದಾಪುರ');
  });
});
