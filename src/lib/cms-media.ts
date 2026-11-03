export function mediaThumbnail(url:string,width=320){return url.startsWith('/api/website-media/')?`${url}?w=${width}`:url;}
export function directMedia(url:string){return url.startsWith('/api/website-media/')||url.startsWith('https:')||url.startsWith('blob:');}
export function mediaPurpose(media:{url:string;width:number;height:number}){return media.url.includes('/team/')?'portraits':media.width&&media.height&&media.width/media.height>=1.5?'banners':'website';}
