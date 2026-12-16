import type {MetadataRoute} from 'next'
export default function manifest():MetadataRoute.Manifest{return {name:'UniSpent',short_name:'UniSpent',start_url:'/app',display:'standalone',background_color:'#F6F8FB',theme_color:'#0B1B2B',icons:[192,512].map(n=>({src:'/'+n+'.png',sizes:n+'x'+n,type:'image/png'}))}}
