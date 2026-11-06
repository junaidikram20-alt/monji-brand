import {imageUploadLimit} from './src/lib/image-upload-policy';
import type {NextConfig} from 'next';
import createNextIntlPlugin from 'next-intl/plugin';

const config: NextConfig = {
  // Keep release copies rooted in their own app, not a parent lockfile directory.
  turbopack:{root:process.cwd()},
  // Separate dev output for the isolated reset UI tests; never reuse the owner's dev lock.
  distDir:process.env.MONJI_RESET_UI==='1'&&process.env.MONJI_TEST_DATABASE==='1'?'.next-reset-ui':'.next',
  poweredByHeader: false,
  serverExternalPackages:['@react-pdf/renderer'],
  outputFileTracingIncludes:{'/admin/reports':['./assets/fonts/*.ttf']},
  // Private backup/restore artifacts are development tools, never application assets.
  outputFileTracingExcludes:{'/*':['./.local-test-db/**/*']},
  experimental:{serverActions:{bodySizeLimit:imageUploadLimit()+1024*1024}},
  async headers() {
    return [{source: '/:path*', headers: [
      {key: 'X-Content-Type-Options', value: 'nosniff'},
      {key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin'},
      {key: 'X-Frame-Options', value: 'DENY'},
      {key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()'},
    ]}, {source: '/admin/:path*', headers: [{key: 'Cache-Control', value: 'private, no-store'}, {key: 'X-Robots-Tag', value: 'noindex, nofollow'}]}];
  },
};
export default createNextIntlPlugin('./src/i18n/request.ts')(config);
