import {describe,it,expect,vi,afterEach} from 'vitest';
import {inventoryRequest} from '../../src/lib/inventory-request';
afterEach(()=>vi.useRealTimers());
describe('bounded inventory UI requests',()=>{
  it('reproduces a never-settling server action and releases the loading state with an explicit timeout',async()=>{vi.useFakeTimers();const request=inventoryRequest(new Promise(()=>{}),1000);const rejected=expect(request).rejects.toThrow('INVENTORY_TIMEOUT');await vi.advanceTimersByTimeAsync(1000);await rejected;expect(vi.getTimerCount()).toBe(0);});
  it('cleans timers on success and network failure without changing errors',async()=>{vi.useFakeTimers();await expect(inventoryRequest(Promise.resolve(12))).resolves.toBe(12);await expect(inventoryRequest(Promise.reject(new Error('network unavailable')))).rejects.toThrow('network unavailable');expect(vi.getTimerCount()).toBe(0);});
});
