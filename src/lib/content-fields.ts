import en from '../../messages/store.en.json';
import ur from '../../messages/store.ur.json';
// Preserve interpolated commerce messages and their variable contracts.
export const contentDefaults = {en: en.Store as Record<string, string>, ur: ur.Store as Record<string, string>};
export const contentKeys = Object.keys(en.Store).filter(key => !/[{}<>]/.test(contentDefaults.en[key]) && !/[{}<>]/.test(contentDefaults.ur[key]));
export const assetSlots = ['hero', 'story', 'about'] as const;
