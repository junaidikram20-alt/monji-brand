import React from 'react';
import {resolve} from 'node:path';
import {Document,Page,Text,View,Font,renderToBuffer,StyleSheet} from '@react-pdf/renderer';
import type {DashboardReport} from './dashboard-report-types';
Font.register({family:'MonjiArabic',src:resolve('assets/fonts/Amiri-Regular.ttf')});
const styles=StyleSheet.create({page:{paddingTop:158,paddingBottom:42,paddingHorizontal:28,fontFamily:'Helvetica',fontSize:9,color:'#153c32'},heading:{position:'absolute',top:22,left:28,right:28},brand:{fontSize:18,marginBottom:5},title:{fontSize:14,marginBottom:5},meta:{fontSize:8,lineHeight:1.5,color:'#4b5a55'},head:{position:'absolute',top:120,left:28,right:28,flexDirection:'row',backgroundColor:'#e9eee9',borderBottomWidth:1,borderBottomColor:'#71897d'},row:{flexDirection:'row',borderBottomWidth:.5,borderBottomColor:'#d4ddd6'},cell:{padding:4,lineHeight:1.1},footer:{position:'absolute',bottom:16,right:28,fontSize:8,color:'#53685e'},total:{fontSize:10,marginTop:6,lineHeight:1.5}});
const rtl=(text:string)=>/[\u0600-\u06ff]/.test(text);
const textStyle=(text:string)=>({fontFamily:rtl(text)?'MonjiArabic':'Helvetica',direction:rtl(text)?'rtl' as const:'ltr' as const,textAlign:rtl(text)?'right' as const:'left' as const});
const breakLong=(text:string,columns:number)=>text.replace(new RegExp(`(\\S{${Math.max(6,Math.floor((786/columns-8)/10))}})(?=\\S)`,'gu'),'$1\u200b');
export async function reportPdf(report:DashboardReport){
  const width=`${100/report.columns.length}%` as `${number}%`,date=new Intl.DateTimeFormat('en-PK',{timeZone:'Asia/Karachi',dateStyle:'medium',timeStyle:'short'}).format(report.generatedAt);
  return renderToBuffer(<Document title={`Monji Brand — ${report.title}`} author="Monji Brand" language={report.locale==='ur'?'ur-PK':'en-PK'}><Page size="A4" orientation="landscape" style={styles.page}>
    <View fixed style={styles.heading}><Text style={styles.brand}>MONJI BRAND</Text><Text style={[styles.title,textStyle(report.title)]}>{report.title}</Text><Text style={styles.meta}>Generated: {date} (Pakistan)</Text><Text style={[styles.meta,textStyle(report.scope)]}>{report.scope}</Text></View>
    <View fixed style={styles.head}>{report.columns.map((label,i)=><Text key={i} style={[styles.cell,{width,fontSize:8},textStyle(label)]}>{label}</Text>)}</View>
    {report.rows.map((row,i)=><View key={i} wrap={false} style={[styles.row,{backgroundColor:i%2?'#f6f8f5':'#ffffff'}]}>{row.map((value,j)=><Text key={j} style={[styles.cell,{width},textStyle(value)]}>{breakLong(value,report.columns.length)}</Text>)}</View>)}
    {!report.rows.length&&<Text style={{marginTop:12,...textStyle(report.locale==='ur'?'کوئی ریکارڈ نہیں۔':'No records for these filters.')}}>{report.locale==='ur'?'کوئی ریکارڈ نہیں۔':'No records for these filters.'}</Text>}
    <View wrap={false} style={{marginTop:16}}>{report.totals.map((line,i)=><Text key={i} style={[styles.total,textStyle(line)]}>{line}</Text>)}</View>
    <Text fixed style={styles.footer} render={({pageNumber,totalPages})=>`Monji Brand · Page ${pageNumber} / ${totalPages}`}/>
  </Page></Document>);
}
