const views = {
 home: ['Places in Pune','Explore Pune cafés, restaurants and theatres. Compare costs, check hours and plan with friends.'],
 explore: ['Explore Pune','Filter Pune venues by area, category and estimated spend.'],
 saved: ['Saved places','Revisit places saved on this device and check travel estimates.'],
 compare: ['Compare places','Compare venue prices and round-trip fares for two places in Pune.'],
 planner: ['Plan your outing','Choose an area, category and budget per person for your outing.'],
 friends: ['Plan with friends','Open a shared outing, review preferences and choose where to meet.'],
 account: ['Account and sync','Manage your optional VibeLens account and review what to sync.'],
 venue: ['Venue details','Check opening hours, estimated costs, directions and sources for a Pune venue.'],
 results: ['Pune search results','Browse places matching your search and filters in Pune.']
} as const
export type View = keyof typeof views

export function metadata(view:View,venue?:string){
 const [heading,description]=views[view]
 return {title:(view==='venue'&&venue?venue+' in Pune':heading)+' · VibeLens',description}
}

// Social tags always describe the public homepage, including on /plan/... .
export function updateMetadata(view:View,venue?:string){
 const {title,description}=metadata(view,venue)
 document.title=title
 const desc=document.querySelector<HTMLMetaElement>('meta[name="description"]')
 if(desc)desc.content=description
 const root=document.querySelector<HTMLMetaElement>('meta[property="og:url"]')
 if(root)root.content=location.origin+'/'
 document.querySelectorAll<HTMLMetaElement>('meta[property="og:image"],meta[name="twitter:image"]').forEach(el=>{
  el.content=location.origin+'/social-preview.png'
 })
}
