import type {Venue} from './api'

export const checked='2026-12-26T20:20:00+05:30'
// Only the individual fields below were rechecked. Do not refresh unrelated
// prices, coordinates or the database timestamps on an operator-hours lookup.
const reviewed='2026-12-30'
type Listing={
 name:string,source:string,forTwo:number,hoursSource:string,hours:[string,string][],
 menu:string,dated:string,items:[string,number][],hoursReviewed?:string,menuReviewed?:string
}
// Sunday first, Pune time. The source identifies a particular branch.
// Price examples are never used as average spend or a promised dine-in rate.
export const listings:Listing[]=[
 {name:"Cafe Goodluck",source:"https://www.district.in/dining/pune/cafe-goodluck-deccan-gymkhana",forTwo:500,
  hoursSource:"https://www.district.in/dining/pune/cafe-goodluck-deccan-gymkhana",
  hours:[["08:00","23:15"],["08:00","23:15"],["08:00","23:15"],["08:00","23:15"],["08:00","23:15"],["08:00","23:15"],["08:00","23:15"]],
  menu:"https://indiarestros.com/r/cafe-goodluck-deccan-gymkhana-7mw3p4td0r/menu",dated:"16 Oct 2026",
  items:[["French toast + tea",150],["Bun omelette + tea",140]]},
 {name:"Vaishali",source:"https://www.district.in/dining/pune/vaishali-fc-road",forTwo:600,
  hoursSource:"https://www.district.in/dining/pune/vaishali-fc-road",
  hours:[["07:00","23:00"],["07:00","23:00"],["07:00","23:00"],["07:00","23:00"],["07:00","23:00"],["07:00","23:00"],["07:00","23:00"]],
  menu:"https://magicpin.in/Pune/Fc-Road/Restaurant/Vaishali/store/82890/menu",dated:"",
  items:[["Potato vada",76],["Jam sandwich",86]]},
 {name:"Roopali Restaurant",source:"https://www.district.in/dining/pune/roopali-restaurant-fc-road",forTwo:400,
  hoursSource:"https://www.district.in/dining/pune/roopali-restaurant-fc-road",
  hours:[["07:00","23:00"],["07:00","23:00"],["07:00","23:00"],["07:00","23:00"],["07:00","23:00"],["07:00","23:00"],["07:00","23:00"]],
  menu:"https://magicpin.in/Pune/Fc-Road/Restaurant/Roopali-Restaurant/store/8287a",dated:"",
  items:[["Potato bhaji",30],["Sambar (one plate)",40]]},
 {name:"Wadeshwar",source:"https://www.district.in/dining/pune/wadeshwar-fc-road",forTwo:500,
  hoursSource:"https://wadeshwar.com/contact-us-for-best-food-in-pune/",hoursReviewed:reviewed,
  hours:[["07:00","23:00"],["07:00","23:00"],["07:00","23:00"],["07:00","23:00"],["07:00","23:00"],["07:00","23:00"],["07:00","23:00"]],
  menu:"https://magicpin.in/Pune/Deccan-Gymkhana/Restaurant/Wadeshwar/store/82891",dated:"",
  items:[["Bhajani thalipeeth (2)",132],["Thalipeeth with veggies",135]]},
 {name:"Cafe Kathaa",source:"https://www.district.in/dining/pune/cafe-kathaa-fc-road",forTwo:1500,
  hoursSource:"https://cafekathaa.com/catalog/29934",hoursReviewed:reviewed,
  hours:[["08:00","22:30"],["08:00","22:30"],["08:00","22:30"],["08:00","22:30"],["08:00","22:30"],["08:00","22:30"],["08:00","22:30"]],
  menu:"https://indiarestros.com/r/cafe-kathaa-fc-road-e7fa0yf654/menu",dated:"12 Oct 2026",
  items:[["Mexican rice and beans bowl",299],["Mushroom xacuti and ghee rice bowl",299]]},
 {name:"Cafe Peter",source:"https://www.district.in/dining/pune/cafe-peter-dhole-patil-road",forTwo:1100,
  hoursSource:"https://www.district.in/dining/pune/cafe-peter-dhole-patil-road",
  hours:[["08:00","23:30"],["08:00","23:30"],["08:00","23:30"],["08:00","23:30"],["08:00","23:30"],["08:00","23:30"],["08:00","23:30"]],
  menu:"https://magicpin.in/Pune/Dhole-Patil-Road/Restaurant/Cafe-Peter/store/59377a",dated:"",
  items:[["Plain Belgium waffle",260],["Strawberry waffle with whipped cream",330]]},
 {name:"Shrooms Cafe",source:"https://www.district.in/dining/pune/shrooms-cafe-deccan-gymkhana",forTwo:300,
  hoursSource:"https://www.district.in/dining/pune/shrooms-cafe-deccan-gymkhana",
  hours:[["10:00","23:30"],["10:00","23:30"],["10:00","23:30"],["10:00","23:30"],["10:00","23:30"],["10:00","23:30"],["10:00","23:30"]],
  menu:"https://indiarestros.com/r/shrooms-cafe-deccan-gymkhana-datyyzjzfb/menu",dated:"13 Oct 2026",
  items:[["Coffee frappe",160],["Hazelnut frappe",190]]},
 {name:"Cafe Durga",source:"https://www.district.in/dining/pune/cafe-durga-10-kothrud",forTwo:400,
  hoursSource:"https://www.district.in/dining/pune/cafe-durga-10-kothrud",
  hours:[["11:30","22:30"],["11:30","22:30"],["11:30","22:30"],["11:30","22:30"],["11:30","22:30"],["11:30","22:30"],["11:30","22:30"]],
  menu:"https://indiarestros.com/r/durga-cafe-kothrud-6app2zd8fd",dated:"",
  items:[["Misal pav",140],["Masala dosa",168]]},
 {name:"Theobroma",source:"https://www.district.in/dining/pune/theobroma-kothrud",forTwo:500,
  hoursSource:"https://theobroma.in/store-locator/pune/kothrud-pune",hoursReviewed:reviewed,
  hours:[["09:00","23:00"],["09:00","23:00"],["09:00","23:00"],["09:00","23:00"],["09:00","23:00"],["09:00","23:00"],["09:00","23:00"]],
  menu:"https://theobroma.in/order/kothrud-pune",dated:"official",
  items:[["Overload brownie (1)",135],["Hot chocolate (250 ml)",195]]},
 {name:"Third Wave Coffee",source:"https://www.district.in/dining/pune/third-wave-coffee-fc-road",forTwo:800,
  hoursSource:"https://stores.thirdwavecoffeeroasters.com/store-pages/third-wave-coffee-fc-road-pune",hoursReviewed:reviewed,
  hours:[["08:00","03:00"],["08:00","03:00"],["08:00","03:00"],["08:00","03:00"],["08:00","03:00"],["08:00","03:00"],["08:00","03:00"]],
  menu:"https://magicpin.in/Pune/Fc-Road/Restaurant/Third-Wave-Coffee/store/163b460/delivery",dated:"Sep 2026 · delivery",
  items:[["Espresso Turbo Tonic",345],["Punchy Peach Espresso Tonic",365]]},
 {name:"Cafe Black Cat & Wolf",source:"https://www.district.in/dining/pune/cafe-black-cat-wolf-deccan-gymkhana",forTwo:1600,
  hoursSource:"https://www.district.in/dining/pune/cafe-black-cat-wolf-deccan-gymkhana",
  hours:[["07:00","23:00"],["07:00","23:00"],["07:00","23:00"],["07:00","23:00"],["07:00","23:00"],["07:00","23:00"],["07:00","23:00"]],
  menu:"https://indiarestros.com/r/cafe-black-cat-and-wolf-deccan-gymkhana-pjp21cwqr6/menu",dated:"12 Oct 2026",
  items:[["Breakfast platter",320],["Chocolate pancakes",320]]},
 {name:"TRYST Café & Diner",source:"https://www.district.in/dining/pune/tryst-caf%C3%A9-diner-shivaji-nagar",forTwo:1600,
  hoursSource:"https://www.trystcafediner.com/",hoursReviewed:reviewed,
  hours:[["10:30","23:00"],["10:30","22:30"],["10:30","22:30"],["10:30","22:30"],["10:30","22:30"],["10:30","23:00"],["10:30","23:00"]],
  menu:"https://www.trystcafediner.com/",dated:"official",menuReviewed:reviewed,
  items:[["Cappuccino",179],["Cold coffee",229]]}
]
export const cinemas:Record<string,{point:readonly [number,number],source:string,reference:string}>={
 'City Pride Kothrud':{point:[18.49944,73.8209],
  source:'https://locatecinemas.com/cinemas/india/pune/city-pride-multiplex-kothrud-3b20bad2/',
  reference:'https://cinemahalls.in/pune/city-pride-kothrud'},
 'City Pride R Deccan':{point:[18.51645,73.842339],
  source:'https://www.findlatitudeandlongitude.com/l/R%2BDeccan%2BMultiplex%2C%2BHongkong%2BLane%2C%2BDeccan%2BGymkhana%2C%2BPune%2C%2BPune%2BCity%2C%2BPune%2BDistrict%2C%2BMaharashtra%2C%2B411004%2C%2BIndia/6373349/',
  reference:'https://in.near-place.com/kfc-r-deccan-mall-shop-no1234-ground-floor-opposite-to-deccan-pmt-bus-stand-near-deccan-gymkhana-jm-marg-pune'},
 'PVR ICON The Pavillion':{point:[18.533763,73.8297],
  source:'https://www.district.in/movies/pvr-icon-pavillion-mall-shivajinagar-pune-CD1019924?fromdate=2026-12-26',
  reference:'https://mapcarta.com/W1019388898'}
}
export const alternateDeccan={point:[18.5176,73.8416] as const,source:'https://locatecinemas.com/cinemas/india/pune/city-pride-multiplex-deccan-c0453896/'}
export function listingFor(v:Venue){
 return listings.find(l=>l.source===v.source&&l.name===v.name)
}
// A local edit can retain the original timestamp. Never attach a public
// source to a different schedule, even when the venue and timestamp match.
export function matchesPublishedHours(v:Venue,l:Listing){
 return v.source===l.source&&v.name===l.name&&Date.parse(v.hours_checked_at??'')===Date.parse(checked)&&
  JSON.stringify(v.weekly_hours)===JSON.stringify(l.hours.map(pair=>[pair]))
}
function previousHours(l:Listing){
 return l.hours.map((pair,day)=>{
  switch(l.name){
   case 'Cafe Kathaa':return day===4?[['12:15','22:00']]:[['10:15','22:15']]
   case 'Theobroma':return [['08:00','23:59']]
   case 'Third Wave Coffee':return [['08:00','23:59'],['00:00','03:00']]
   case 'TRYST Café & Diner':return [['10:30','22:30']]
   default:return [pair]
  }
 })
}
// Support existing offline snapshots. Keep later and manually dated records intact.
export function refreshListing<T extends Venue>(v:T):T{
 const l=listingFor(v)
 if(!l)return v
 const refreshed={...v}
 if(Date.parse(v.hours_checked_at??'')===Date.parse('2026-12-21T15:30:00+05:30')&&
    JSON.stringify(v.weekly_hours)===JSON.stringify(previousHours(l))){
  refreshed.weekly_hours=l.hours.map(pair=>[pair])
  refreshed.hours_checked_at=checked
 }
 if(Date.parse(v.last_checked_at)===Date.parse('2026-12-20T15:40:09+05:30')&&v.avg_spend_inr===(l.name==='TRYST Café & Diner'?500:l.forTwo/2)){
  refreshed.avg_spend_inr=l.forTwo/2
  refreshed.last_checked_at=checked
 }
 return refreshed
}
