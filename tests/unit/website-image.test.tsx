import React from 'react';
import {describe,it,expect} from 'vitest';
import {renderToStaticMarkup} from 'react-dom/server';
import {WebsiteImage} from '../../src/components/store/website-image';
describe('website media across public/private hosts',()=>{
  it('serves already encoded website uploads directly so cross-host redirects can be followed',()=>{const url='/api/website-media/550e8400-e29b-41d4-a716-446655440000',html=renderToStaticMarkup(<WebsiteImage src={url} alt="Website banner"/>);expect(html).toContain(`src="${url}"`);expect(html).not.toContain('/_next/image');});
  it('retains Next image optimization for original bundled website files',()=>{const html=renderToStaticMarkup(<WebsiteImage src="/images/rice-hero.png" alt="Existing rice image"/>);expect(html).toContain('/_next/image');expect(html).toContain('sizes="100vw"');});
});
