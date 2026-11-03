'use client';
import {useMemo, useSyncExternalStore} from 'react';
import {cartSchema, type CartLine} from './validation';
import {quantityLimit,validQuantity} from './pricing';
const KEY = 'monji-cart-v1';
const EVENT = 'monji-cart-change';
function subscribe(callback: () => void) { window.addEventListener('storage', callback); window.addEventListener(EVENT, callback); return () => { window.removeEventListener('storage', callback); window.removeEventListener(EVENT, callback); }; }
function snapshot() { try { return localStorage.getItem(KEY); } catch { return null; } }
function parse(raw: string | null): CartLine[] { try { const parsed = cartSchema.safeParse(JSON.parse(raw || '[]')); return parsed.success ? parsed.data : []; } catch { return []; } }
function save(items: CartLine[]) { try { localStorage.setItem(KEY, JSON.stringify(cartSchema.parse(items))); window.dispatchEvent(new Event(EVENT)); return true; } catch { return false; } }
export function useCart() {
  const raw = useSyncExternalStore(subscribe, snapshot, () => null);
  const items = useMemo(() => parse(raw), [raw]);
  return {items, count: items.reduce((n, i) => n + i.quantity, 0),
    add(variantId: string, quantity: number, stock: number, selection?:{productId:string;imageUrl:string}) {
      if(!validQuantity(quantity,quantityLimit(stock)))return false;
      const current = parse(snapshot()); const existing = current.find(i => i.variantId === variantId);
      const next = (existing?.quantity ?? 0) + quantity;
      if (!validQuantity(next,quantityLimit(stock)) || (!existing && current.length >= 50)) return false;
      return save(existing ? current.map(i => i.variantId === variantId ? {...i, quantity: next} : i) : [...current, {variantId, quantity,...selection}]);
    },
    update(variantId: string, quantity: number, stock=Number.MAX_SAFE_INTEGER) { if(!validQuantity(quantity,quantityLimit(stock)))return false;return save(parse(snapshot()).map(i => i.variantId === variantId ? {...i, quantity} : i)); },
    remove(variantId: string) { return save(parse(snapshot()).filter(i => i.variantId !== variantId)); },
    clear() { return save([]); },
    replace(variantId: string, newVariantId: string, stock: number, selection?:{productId:string;imageUrl:string}) {
      const current = parse(snapshot()); const old = current.find(i => i.variantId === variantId); const target = current.find(i => i.variantId === newVariantId);
      if (!old || variantId === newVariantId) return true;
      const quantity = old.quantity + (target?.quantity ?? 0); if (!validQuantity(quantity,quantityLimit(stock))) return false;
      return save([...current.filter(i => i.variantId !== variantId && i.variantId !== newVariantId), {...target,variantId: newVariantId, quantity,...selection}]);
    },
  };
}
