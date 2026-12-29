import {createContext,useContext,type ReactNode} from 'react'
import {photos} from './api'

const titles={
 privacy:'Privacy notice',
 storage:'Cookies and storage',
 terms:'Terms of use',
 credits:'Sources and credits'
}
export type Topic=keyof typeof titles
const NoticeContext=createContext<(topic:Topic)=>void>(()=>{})
export function NoticeProvider({open,children}:{open:(topic:Topic)=>void,children:ReactNode}){
 return <NoticeContext value={open}>{children}</NoticeContext>
}
const pending='[TODO — REQUIRES OWNER / LEGAL COUNSEL INPUT]'

export function NoticeLink({topic,children}:{topic:Topic,children?:ReactNode}){
 const open=useContext(NoticeContext)
 return <button type="button" className="noticeLink" aria-haspopup="dialog"
  onClick={()=>open(topic)}>{children??titles[topic]}</button>
}

export function NoticeLinks(){
 return <footer className="noticeLinks" aria-label="Site information">
  <NoticeLink topic="privacy">Privacy</NoticeLink>
  <NoticeLink topic="storage">Cookies and storage</NoticeLink>
  <NoticeLink topic="terms">Terms</NoticeLink>
  <NoticeLink topic="credits">Credits</NoticeLink>
 </footer>
}

function Privacy(){
 return <>
  <h3>Explore as a guest</h3>
  <p>You can search, filter, compare and save places without an account. Searches run in your browser. A plan URL may include the area, category, budget and compared place IDs. A loaded URL can appear in browser history and server logs.</p>
  <h3>Location and directions</h3>
  <p>Choosing a distance or Locate me requests a device reading. We calculate approximate distances and the nearest listed city in this page. You can decline and choose an area. Clearing distance or turning location off discards the reading here. Change site permissions in your browser to revoke access.</p>
  <p>Opening Directions alone does not load Google. Showing a map or route sends Google your IP address and destination. A route also shares the mode and start you choose. Device coordinates are rounded to four decimal places and can still identify a building. Bike routes open separately. Google may use its own cookies. You can skip maps entirely.</p>
  <h3>What other people can see</h3>
  <p>Check-ins publish the venue, submission time, seating and any extra choices or spend you include. The feed returns up to 100 reports per venue from the last 30 days. Even without a name, a time and place may identify you. There is no self-service withdrawal after posting.</p>
  <p>{import.meta.env.MODE==='pilot'?'Private notes stay in this page until refresh.':'Local reviews store the venue, submission time, spend and note in this installation’s database. Other users of this installation can read them. They are separate from public check-ins.'}</p>
  <p>Friend rooms expire after 48 hours. Anyone with either link can read the title, nicknames, limits, preferences and votes. A join link also allows participation. The server uses a random member key for edits. Use nicknames, keep links private and remember recipients can make copies.</p>
  <h3>Optional accounts</h3>
  <p>We use your email for sign-in, verification and recovery. The server stores a salted password hash, session records and hashed link tokens. When enabled, the email relay processes addresses, messages and account links. Registration and recovery links last 30 minutes.</p>
  <p>Merge and sync stores saved place IDs, applied return fares, area, category, budget and comparison IDs. It excludes searches, precise location, reviews and room keys. Account settings let you export account data, revoke sessions and delete the account. Deletion removes the synced copy, not independent contributions, local copies or downloads.</p>
  <h3>Operations and retention</h3>
  <p>The web server receives network addresses and requests. Rate limits use temporary network counters and hashed client or email buckets. Application diagnostics include route groups, status and timing. The service attempts hourly cleanup of expired rooms, old check-ins, expired tokens, sessions and rate limits while running. Unverified email records have no automatic expiry.</p>
  <h3>Before public release</h3>
  <p>Operator, address, privacy contact and grievance officer {pending}</p>
  <p>Rights requests, correction, withdrawal, complaints and reporting process {pending}</p>
  <p>Processing grounds, age safeguards, service providers, locations and transfers {pending}</p>
  <p>Retention for accounts, unverified emails, local reviews, logs, mail and backups {pending}</p>
 </>
}

function Storage(){
 return <>
  <h3>Sign-in cookie</h3>
  <p>Signing in sets <code>__Host-vl</code> for up to seven days. It identifies a server session and uses Secure, HttpOnly and SameSite=Lax. Sign out to end that session. Browsing as a guest does not require it.</p>
  <h3>Saved on this browser</h3>
  <p>My plans stores venue IDs and optional Pune dates in this browser. Anyone using the same browser profile can see them. They stay here until you remove them in My plans or clear site data. They are not included in account sync or shared links.</p>
  <p>Saved places and applied return fares use local storage until cleared. In Explore, use Clear saved places &amp; fares. On mobile open Edit plan and settings first. Clearing local data does not remove a synced copy or sign you out.</p>
  <h3>In this tab</h3>
  <p>Joining a room uses a tab key to update your entry. Losing it can prevent edits. Requesting an account email can temporarily store your current view, search and plan, including an invitation path, to restore your place for up to 30 minutes.</p>
  <p>On a shared device, sign out and clear saved data. Close tabs and clear site data and browsing history as needed. Remove exported files and copied links separately. Browser recovery features may restore tabs.</p>
  <h3>Outside services</h3>
  <p>This version has no advertising or analytics scripts. Google Maps loads only after a map or route action. Google and external sites you choose to visit may set their own cookies.</p>
  <p>Provider-specific storage and retention details {pending}</p>
 </>
}

function Terms(){
 return <>
  <h3>Planning an outing</h3>
  <p>VibeLens helps compare Pune venues. Prices, distance, hours, menus and photos are reference information. Estimates exclude travel unless a return fare is included. Check the branch, opening hours, entrance and charges directly before travelling.</p>
  <p>Seating and conversation reports come from visitors. They are not live occupancy measurements. Suggested places and group votes do not reserve a table or seat.</p>
  <h3>Sharing responsibly</h3>
  <p>Post only your own firsthand observations. Leave out personal details, offensive content and information about other people. Share room links only with people you intend to invite. Do not misuse another participant’s access.</p>
  <h3>External services</h3>
  <p>VibeLens does not take payments or bookings. If you book elsewhere, check that provider’s terms for cancellations and refunds. An external link does not imply endorsement.</p>
  <h3>Before public release</h3>
  <p>Operator, contact, age requirements and effective date {pending}</p>
  <p>Content permissions, moderation, complaints, removal and appeals {pending}</p>
  <p>Governing law, dispute process and other legal terms {pending}</p>
 </>
}

function Source({href,children}:{href:string,children:ReactNode}){
 return <a href={href} target="_blank" rel="noopener noreferrer">{children} ↗</a>
}

function Credits(){
 return <>
  <h3>Venue photos</h3>
  <p>Historical images from Wikimedia Commons. Previews are resized and cropped to fit. The original licences apply to the photos.</p>
  {Object.entries(photos).map(([name,photo])=><p key={name}>
   <Source href={'https://commons.wikimedia.org/wiki/File:'+photo.file}>{name}</Source>
   {' · '}{photo.year} · {photo.author} · <Source href={'https://creativecommons.org/licenses/by-sa/'+photo.license+'/'}>CC BY-SA {photo.license}</Source>
  </p>)}
  <h3>Places and distances</h3>
  <p>Open a venue for dated listing and menu sources. Dining estimates generally use half the listed price for two. Cinema pins are approximate and ticket prices depend on the screening.</p>
  <p>The local city index uses <Source href="https://download.geonames.org/export/dump/">GeoNames cities15000</Source> under <Source href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</Source>. The data was filtered to India, excluding PPLX entries, with rounded coordinates.</p>
 </>
}

export function Notice({topic}:{topic:Topic}){
 return <section className="noticeBody">
  <h2 id="noticeTitle">{titles[topic]}</h2>
  {topic!=='credits'&&<p className="draft">Draft · Pending owner and legal review</p>}
  {topic==='privacy'?<Privacy/>:topic==='terms'?<Terms/>:topic==='storage'?<Storage/>:<Credits/>}
 </section>
}
