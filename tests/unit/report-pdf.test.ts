import {describe,it,expect} from 'vitest';
import {reportPdf} from '../../src/lib/report-pdf';
import {mkdir,writeFile} from 'node:fs/promises';
describe('printable owner report PDFs',()=>{
  it('creates paginated English/Urdu reports with embedded text, margins and page numbering',async()=>{
    const {getDocument}=await import('pdfjs-dist/legacy/build/pdf.mjs');await mkdir('.local-test-db/pdf-evidence',{recursive:true});
    for(const locale of ['en','ur'] as const){
      const pdf=await reportPdf({title:locale==='ur'?'اسٹاک رپورٹ':'Inventory Report',scope:'Isolated report fixture · 2026-01-01 – 2026-01-31',columns:locale==='ur'?['چاول','توڑے','کل رقم']:['Rice product','Bags','Amount'],rows:Array.from({length:90},(_,i)=>[locale==='ur'?'کائنات کچا':'Kainat Kacha '+i,'25 kg','PKR 123,456.78']),totals:['PKR 11,111,110.20'],generatedAt:new Date('2026-01-31T12:00:00Z'),locale});
      expect(pdf.subarray(0,5).toString()).toBe('%PDF-');await writeFile(`.local-test-db/pdf-evidence/report-${locale}.pdf`,pdf);const document=await getDocument({data:new Uint8Array(pdf),useSystemFonts:true}).promise;expect(document.numPages).toBeGreaterThan(1);let text='';for(let number=1;number<=document.numPages;number++){const page=await document.getPage(number),viewport=page.getViewport({scale:1}),content=await page.getTextContent();for(const item of content.items){if(!('str'in item))continue;text+=item.str+' ';expect(item.transform[4]).toBeGreaterThanOrEqual(18);expect(item.transform[4]+item.width).toBeLessThanOrEqual(viewport.width-17);expect(item.transform[5]).toBeGreaterThanOrEqual(8);expect(item.transform[5]).toBeLessThanOrEqual(viewport.height-8);}}
      expect(text).toContain('MONJI BRAND');expect(text).toContain('PKR 123,456.78');expect(text).toContain('Page 2');expect(text).not.toContain('�');if(locale==='ur')expect(text.replace(/\s/g,'')).toContain('کائناتکچا');await document.cleanup();
    }
  },30000);
});
