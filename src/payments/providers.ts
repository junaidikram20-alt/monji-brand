export type PaymentProviderCode='BANK_TRANSFER'|'JAZZCASH'|'EASYPAISA';
export interface OfficialPaymentResult {provider:PaymentProviderCode;transactionReference:string;orderReference:string;amountMinor:bigint;currency:'PKR';signatureValidated:true;serverStatusChecked:true;}
export interface PaymentProvider {
  code:PaymentProviderCode;
  mode:'manual'|'official-gateway';
  // A future gateway adapter must verify signatures and query its official API.
  verifyOfficialEvent?:(payload:Uint8Array,headers:Headers)=>Promise<OfficialPaymentResult>;
}
export const manualPaymentProviders:PaymentProvider[]=[{code:'BANK_TRANSFER',mode:'manual'},{code:'JAZZCASH',mode:'manual'},{code:'EASYPAISA',mode:'manual'}];
// Provider verification may credit the ledger in a future integration. It must
// never call changeOrderStatus: final confirmation always requires the owner.
