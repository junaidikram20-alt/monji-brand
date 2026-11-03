export const reportTypes=['products','inventory','history','stock-in','stock-out','adjustments','orders','sales','purchases','customer-balances','supplier-balances'] as const;
export type ReportType=typeof reportTypes[number];
export const reportLabelKeys={products:'reportProducts',inventory:'reportInventory',history:'reportHistory','stock-in':'reportStockIn','stock-out':'reportStockOut',adjustments:'reportAdjustment',orders:'reportOrders',sales:'reportSales',purchases:'reportPurchases','customer-balances':'reportCustomers','supplier-balances':'reportSuppliers'} as const;
export type DashboardReport={title:string;scope:string;columns:string[];rows:string[][];totals:string[];locale:'en'|'ur';generatedAt:Date};
