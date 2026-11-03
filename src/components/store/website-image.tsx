import Image from 'next/image';
// Website uploads are already re-encoded WebP. Let the browser follow the
// existing admin-to-public-host redirect rather than the internal optimizer.
export function WebsiteImage({src,alt,sizes='100vw',preload=false}:{src:string;alt:string;sizes?:string;preload?:boolean}){
  return <Image src={src} alt={alt} fill sizes={sizes} preload={preload} className="object-cover" unoptimized={src.startsWith('https:')||src.startsWith('/api/website-media/')}/>;
}
