export function toMinor(value: string): bigint {
  if (!/^\d{1,30}(\.\d{1,2})?$/.test(value)) throw new Error('Invalid monetary amount');
  const [whole, decimal = ''] = value.split('.');
  return BigInt(whole) * 100n + BigInt(decimal.padEnd(2, '0'));
}
export function fromMinor(value: bigint): string {
  if (value < 0n) throw new Error('Negative monetary amount');
  return `${value / 100n}.${(value % 100n).toString().padStart(2, '0')}`;
}
export function money(value: string, locale = 'en'): string {
  const amount = toMinor(value);
  const whole = new Intl.NumberFormat(locale === 'ur' ? 'ur-PK' : 'en-PK').format(amount / 100n);
  return `${locale === 'ur' ? 'روپے' : 'PKR'} ${whole}.${(amount % 100n).toString().padStart(2, '0')}`;
}

export function isPriced(value:string|null):value is string{return value!==null&&toMinor(value)>0n;}
