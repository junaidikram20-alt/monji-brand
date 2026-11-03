import Image from 'next/image';
import {getTranslations,getLocale} from 'next-intl/server';
import {getWebsiteContent} from '@/lib/website-content';
import {localizedText} from '@/lib/cms';
import styles from './about-leadership.module.css';
const profiles=[
  {id:'usama',image:'/images/team/usama-qasam.png',name:'leadershipUsama',role:'leadershipCeo',description:'leadershipUsamaDescription'},
  {id:'raheel',image:'/images/team/raheel-rajpot.png',name:'leadershipRaheel',role:'leadershipCoFounder',description:'leadershipRaheelDescription'},
] as const;
export async function AboutLeadership(){
  const t=await getTranslations('Store'),locale=await getLocale(),{pages}=await getWebsiteContent();
  return <section className={styles.section} aria-labelledby="leadership-title">
    <div className={styles.heading}><div><p className="eyebrow">{t('leadershipCompany')}</p><h2 id="leadership-title">{t('leadershipTitle')}</h2></div><p className={styles.introduction}>{t('leadershipIntroduction')}</p></div>
    <div className={styles.grid}>{profiles.map(profile=><article className={styles.card} data-profile={profile.id} key={profile.id} aria-labelledby={`leadership-${profile.id}`}>
      <div className={styles.profile}>{pages.about.images[profile.id]&&<div className={styles.portrait}><Image src={pages.about.images[profile.id]!.url} alt={localizedText(pages.about.images[profile.id]!.alt,locale)} fill sizes="(max-width:639px) 112px, (max-width:1000px) 120px, 160px" className={styles.image} unoptimized={pages.about.images[profile.id]!.url.startsWith('https:')||pages.about.images[profile.id]!.url.startsWith('/api/website-media/')}/></div>}
        <div className={styles.caption}><h3 id={`leadership-${profile.id}`}>{t(profile.name)}</h3><p className={styles.role}>{t(profile.role)}</p><p className={styles.company}>{t('leadershipCompany')}</p></div>
      </div><p className={styles.description}>{t(profile.description)}</p>
    </article>)}</div>
  </section>;
}
