import type {Metadata,Viewport} from 'next';
import Roommates from './Roommates';
import './roommates.css';

const title='Toronto Roommates · Toronto Days';
const description='Would you take the Spadina walk-up or a backyard in Scarborough? Pick a place, send a spare key to a friend and make your moving card together.';
export const metadata:Metadata={title,description,alternates:{canonical:'https://app.torontodays.com/roommates'},
  openGraph:{title,description,siteName:'Toronto Days',type:'website',images:['https://torontodays.com/promo/roommates/spadina.webp']},
  twitter:{card:'summary_large_image',title,description,images:['https://torontodays.com/promo/roommates/spadina.webp']}};
export const viewport:Viewport={width:'device-width',initialScale:1,userScalable:true,themeColor:'#fbf7eb'};
export default function Page(){return <Roommates/>;}
