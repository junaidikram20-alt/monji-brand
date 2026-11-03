import {describe, expect, it} from 'vitest';
import en from '../../messages/en.json';
import ur from '../../messages/ur.json';
import storeEn from '../../messages/store.en.json';
import storeUr from '../../messages/store.ur.json';
import adminEn from '../../messages/admin.en.json';
import adminUr from '../../messages/admin.ur.json';
describe('translation coverage', () => {
  it('covers owner/payment messages with readable Urdu',()=>{expect(Object.keys(adminEn.Admin).sort()).toEqual(Object.keys(adminUr.Admin).sort());for(const value of Object.values(adminUr.Admin))expect(value).toMatch(/[\u0600-\u06ff]/);});
  it('provides nonempty Urdu translations for every foundation message', () => {
    expect(Object.keys(ur.Foundation).sort()).toEqual(Object.keys(en.Foundation).sort());
    for (const value of Object.values(ur.Foundation)) expect(value.trim().length).toBeGreaterThan(0);
  });
  it('covers every storefront message in Urdu without missing interpolation variables', () => {
    expect(Object.keys(storeUr.Store).sort()).toEqual(Object.keys(storeEn.Store).sort());
    for (const key of Object.keys(storeEn.Store) as (keyof typeof storeEn.Store)[]) {
      expect(storeUr.Store[key].trim().length).toBeGreaterThan(0);
      expect(storeUr.Store[key], `Urdu script missing for ${key}`).toMatch(/[\u0600-\u06ff]/);
      const variables = (s: string) => [...s.matchAll(/\{(\w+)[},]/g)].map(m => m[1]).sort();
      expect(variables(storeUr.Store[key])).toEqual(variables(storeEn.Store[key]));
    }
  });
});
