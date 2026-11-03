export type BrandImage={url:string;alt:{en:string;ur:string}};
export const defaultBrandLogos={
  logoLight:{url:'/images/monji-brand-logo.png',alt:{en:'Monji Brand',ur:'مونجی برانڈ'}},
  logoDark:{url:'/images/monji-brand-logo-dark.png',alt:{en:'Monji Brand — Have a rice day',ur:'مونجی برانڈ'}},
};
export type BrandImages={logoLight:BrandImage|null;logoDark:BrandImage|null};
