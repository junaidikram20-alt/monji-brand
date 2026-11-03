import type {Product, ProductImage} from './store-types';

// Strict names avoid guessing a bag size or variety from ambiguous artwork.
export function parseProductImagePath(path: string) {
  const name = path.replace(/\\/g, '/').replace(/\.(png|jpe?g|webp|avif)$/i, '').replace(/[ _/]+/g, '-').toLowerCase();
  const match = /^(toota|kainat-kacha|kainat-steam|adwar)-(25|50)-?kg(?:-\d+)?$/.exec(name);
  return match ? {slug: match[1], weightKg: Number(match[2])} : null;
}
export function galleryForWeight(product: Product, weightKg: number): ProductImage[] {
  const variantId = product.variants.find(v => v.weightKg === weightKg)?.id;
  const matches = product.images.filter(image => image.weightKg === weightKg || (!!variantId && image.variantId === variantId));
  const shared = product.images.filter(image => !image.variantId && image.weightKg == null);
  const images = [...matches, ...shared];
  return images.length ? images : [{url: '/images/rice-hero.png', altEn: 'Illustrative rice image', altUr: 'چاول کی نمائشی تصویر', isIllustrative: true}];
}
