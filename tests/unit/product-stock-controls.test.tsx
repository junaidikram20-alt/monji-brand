/** @vitest-environment jsdom */
import React from 'react';
import {describe,it,expect,vi,afterEach} from 'vitest';
import {render,screen,fireEvent,act,cleanup} from '@testing-library/react';
vi.mock('next-intl',()=>({useLocale:()=> 'en',useTranslations:()=> (key:string)=>key}));
vi.mock('next/navigation',()=>({useRouter:()=>({refresh:vi.fn()})}));
vi.mock('@/app/admin/inventory-clear-actions',()=>({reviewInventoryClearAction:()=>new Promise(()=>{}),reviewInventoryEditAction:vi.fn(),continueInventoryClearAction:vi.fn(),clearInventoryAction:vi.fn(),correctInventoryAction:vi.fn()}));
import {ProductStockControls} from '../../src/components/admin/product-stock-controls';
afterEach(()=>{cleanup();vi.useRealTimers();});
describe('stock dialog loading recovery',()=>{
  it('allows cancelling a stalled review and clears Please wait after a request deadline',async()=>{
    vi.useFakeTimers();HTMLDialogElement.prototype.showModal=function(){this.open=true;};HTMLDialogElement.prototype.close=function(){this.open=false;};
    render(<ProductStockControls product={{id:'product',nameEn:'Adwar',nameUr:'ٹیسٹ',variants:[{id:'variant',weightKg:25,stockBags:12}]}}/>);
    await act(async()=>{fireEvent.click(screen.getByRole('button',{name:'resetStock'}));});
    expect(screen.getByRole('status').textContent).toBe('saving');
    await act(async()=>{fireEvent.click(screen.getByRole('button',{name:'inventoryClearCancel'}));});expect(screen.queryByRole('dialog')).toBeNull();
    await act(async()=>{fireEvent.click(screen.getByRole('button',{name:'resetStock'}));await vi.advanceTimersByTimeAsync(30000);});
    expect(screen.getByRole('alert').textContent).toBe('INVENTORY_TIMEOUT');expect(screen.queryByRole('status')).toBeNull();expect(screen.getByRole('button',{name:'inventoryClearCancel'}).hasAttribute('disabled')).toBe(false);
  });
});
