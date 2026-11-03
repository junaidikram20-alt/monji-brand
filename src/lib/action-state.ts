export type ActionState={ok:boolean;error?:string;id?:string};
export const initialActionState:ActionState={ok:false};
export function actionError(error:unknown):string {
  const known=['STOCK_PAYMENT_EXCEEDS_TOTAL','CATEGORY_UNAVAILABLE','SALE_OVERPAYMENT','SALE_REFUND_FIRST','INVENTORY_VARIANT_MISSING','PRODUCT_IMPORT_CONFLICT','UNAUTHORIZED','INVALID_INPUT','INVALID_TRANSITION','ALREADY_VERIFIED','INDEPENDENT_CHECK_REQUIRED','REFERENCE_MISMATCH','DUPLICATE_REFERENCE','STOCK_CHANGED','PAYMENT_REQUIRED','RESERVATION_EXPIRED','INVENTORY_REVIEW_REQUIRED','INVALID_UPLOAD','STORAGE_UNAVAILABLE','RATE_LIMITED','UNAVAILABLE'];
  if(error instanceof Error&&known.includes(error.message))return error.message;
  if(error&&typeof error==='object'&&'code'in error&&error.code==='P2002')return 'DUPLICATE_REFERENCE';
  return 'ACTION_FAILED';
}
