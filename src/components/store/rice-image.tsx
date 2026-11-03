import Image from 'next/image';
export function RiceImage({src, alt, className = '', sizes = '(max-width: 640px) 100vw, 33vw', preload = false}: {src: string; alt: string; className?: string; sizes?: string; preload?: boolean}) {
  return <Image src={src} alt={alt} fill sizes={sizes} preload={preload} className={`object-cover ${className}`} unoptimized={src.startsWith('https:')} />;
}
