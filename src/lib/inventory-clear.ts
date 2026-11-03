export type InventoryClearReview={variantId:string;nameEn:string;nameUr:string;weightKg:number;quantity:number;reserved?:number;orders?:InventoryBlockers['orders'];token:string};
export type InventoryBlockers={reserved:number;orders:{id:string;reference:string;status:string}[]};
export type InventoryClearResult={ok:true;review:InventoryClearReview}|{ok:false;error:string;blockers?:InventoryBlockers};
export type InventoryClearComplete={ok:true;previousQuantity:number}|{ok:false;error:string;blockers?:InventoryBlockers};
