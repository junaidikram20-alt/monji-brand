// @vitest-environment jsdom
import React from 'react';
import {afterEach,beforeEach,describe,expect,it,vi} from 'vitest';
import {act,cleanup,fireEvent,render,screen} from '@testing-library/react';
import {defaultDocument} from '../../src/lib/cms';
vi.mock('next/image',()=>({default:(props:{src:string;alt:string;loading?:string;onLoad?:()=>void})=>React.createElement('img',{src:props.src,alt:props.alt,loading:props.loading,onLoad:props.onLoad})}));
vi.mock('@/i18n/navigation',()=>({Link:({href,children}:{href:string;children:React.ReactNode})=>React.createElement('a',{href},children)}));
import {HeroSlider} from '../../src/components/store/hero-slider';
let reduced=false;
const media={matches:false,addEventListener:vi.fn(),removeEventListener:vi.fn()};
beforeEach(()=>{vi.useFakeTimers();vi.stubGlobal('React',React);reduced=false;vi.stubGlobal('matchMedia',()=>({...media,matches:reduced}));Object.defineProperty(document,'hidden',{configurable:true,value:false});});
afterEach(()=>{cleanup();vi.useRealTimers();vi.unstubAllGlobals();vi.clearAllMocks();});
function show(count=2){const doc=defaultDocument('home'),slides=Array.from({length:count},(_,i)=>({...doc.slides[0],id:`slide-${i}`,image:{...doc.slides[0].image!,url:`/test-${i}.webp`}}));return render(<HeroSlider slides={slides} settings={doc.slider} locale="en" eyebrow="Rice" note="Monji"/>);}
function load(){for(const img of screen.getAllByRole('img',{hidden:true}))fireEvent.load(img);}
describe('existing hero slider lifecycle',()=>{
  it('renders bilingual presentation highlights and refines only the default Shop CTA',()=>{
    const doc=defaultDocument('home'),presentation={shopLabel:doc.slides[0].button.en,shopNowLabel:'Shop Rice Now',quality:'Premium Quality',bags:'25kg & 50kg Bags',delivery:'Reliable Delivery'};
    const view=render(<HeroSlider slides={doc.slides} settings={doc.slider} locale="en" eyebrow="Rice" note="Monji" presentation={presentation}/>);
    expect(screen.getByRole('link',{name:'Shop Rice Now'}).getAttribute('href')).toBe('/shop');
    expect(screen.getAllByRole('listitem')).toHaveLength(3);
    expect(screen.getByText(presentation.bags).parentElement?.querySelector('svg')).toBeTruthy();
    view.rerender(<HeroSlider slides={[{...doc.slides[0],href:'/categories',button:{en:'Explore the collection',ur:'انتخاب دیکھیں'}}]} settings={doc.slider} locale="en" eyebrow="Rice" note="Monji" presentation={presentation}/>);
    expect(screen.getByRole('link',{name:'Explore the collection'}).getAttribute('href')).toBe('/categories');
    view.rerender(<HeroSlider slides={doc.slides} settings={doc.slider} locale="ur" eyebrow="چاول" note="مونجی" presentation={{...presentation,shopLabel:doc.slides[0].button.ur,shopNowLabel:'اب چاول خریدیں',quality:'اعلیٰ معیار',bags:'25 اور 50 کلو کے توڑے',delivery:'قابلِ اعتماد ترسیل'}}/>);
    expect(screen.getByRole('link',{name:'اب چاول خریدیں'})).toBeTruthy();
    expect(screen.getByText('25 اور 50 کلو کے توڑے')).toBeTruthy();
  });
  it('advances only after five seconds and cleans its timer and media listener on unmount',()=>{const view=show();load();const slider=screen.getByTestId('hero-slider');act(()=>vi.advanceTimersByTime(4999));expect(slider.dataset.activeSlide).toBe('0');act(()=>vi.advanceTimersByTime(1));expect(slider.dataset.activeSlide).toBe('1');view.unmount();expect(vi.getTimerCount()).toBe(0);expect(media.removeEventListener).toHaveBeenCalledWith('change',expect.any(Function));});
  it('pauses for hover and keyboard focus, resumes on leaving, and supports arrow/Home/End keys',()=>{show();load();const slider=screen.getByTestId('hero-slider');fireEvent.mouseEnter(slider);act(()=>vi.advanceTimersByTime(15000));expect(slider.dataset.activeSlide).toBe('0');fireEvent.mouseLeave(slider);act(()=>vi.advanceTimersByTime(5000));expect(slider.dataset.activeSlide).toBe('1');fireEvent.focus(slider);act(()=>vi.advanceTimersByTime(10000));expect(slider.dataset.activeSlide).toBe('1');fireEvent.keyDown(slider,{key:'Home'});expect(slider.dataset.activeSlide).toBe('0');fireEvent.keyDown(slider,{key:'ArrowRight'});expect(slider.dataset.activeSlide).toBe('1');fireEvent.keyDown(slider,{key:'ArrowLeft'});expect(slider.dataset.activeSlide).toBe('0');fireEvent.keyDown(slider,{key:'End'});expect(slider.dataset.activeSlide).toBe('1');});
  it('keeps the current image until the next image has loaded and respects a pause during that load',()=>{show();const slider=screen.getByTestId('hero-slider'),images=screen.getAllByRole('img',{hidden:true});fireEvent.load(images[0]);act(()=>vi.advanceTimersByTime(5000));expect(slider.dataset.activeSlide).toBe('0');fireEvent.mouseEnter(slider);fireEvent.load(images[1]);expect(slider.dataset.activeSlide).toBe('0');fireEvent.mouseLeave(slider);act(()=>vi.advanceTimersByTime(5000));expect(slider.dataset.activeSlide).toBe('1');});
  it('does not autoplay or enable zoom with reduced motion, while manual navigation still works',()=>{reduced=true;show();load();const slider=screen.getByTestId('hero-slider');act(()=>vi.advanceTimersByTime(30000));expect(slider.dataset.activeSlide).toBe('0');expect(slider.dataset.motion).toBe('false');fireEvent.click(screen.getByRole('button',{name:'Next slide'}));expect(slider.dataset.activeSlide).toBe('1');});
  it('keeps a single image static and uses the existing fallback when there are no slides',()=>{const view=show(1);load();expect(screen.getByTestId('hero-slider').dataset.motion).toBe('false');expect(screen.queryByRole('button',{name:'Next slide'})).toBeNull();expect(vi.getTimerCount()).toBe(0);view.unmount();show(0);expect(screen.queryByTestId('hero-slider')).toBeNull();expect(screen.getByRole('heading',{name:'Monji Brand'})).toBeTruthy();});
});
