type Box = Pick<DOMRect, 'left' | 'top' | 'right' | 'bottom'>
type Kind = 'menu' | 'card'
const clamp = (value:number, min:number, max:number) => Math.max(min, Math.min(value, max))

// The reference and the available viewport are in the same coordinate space.
// A long, scrollable detail card needs more reading room than a list of choices.
export function popupPosition(anchor:Box, size:{width:number,height:number}, bounds:Box, kind:Kind) {
 const menu = kind === 'menu'
 const edge = menu ? 8 : 16
 const gap = 10
 const width = Math.max(0, bounds.right - bounds.left - 2 * edge)
 const height = Math.max(0, bounds.bottom - bounds.top - 2 * edge)
 const above = anchor.top - gap - bounds.top - edge
 const below = bounds.bottom - edge - anchor.bottom - gap
 const target = menu ? Math.min(315, size.height) : Math.max(440, Math.min(600, height * .7))
 const visible = anchor.bottom > bounds.top && anchor.top < bounds.bottom &&
  anchor.right > bounds.left && anchor.left < bounds.right
 const centered = !menu && (!visible || width < 560 || Math.max(above, below) < target)
 const up = above >= target || (below < target && above > below)
 const side = centered ? 'center' : up ? 'top' : 'bottom'
 const maxHeight = centered ? height : Math.max(0, Math.min(menu ? 315 : height, up ? above : below))
 const h = Math.min(size.height, maxHeight)
 const x = (anchor.left + anchor.right) / 2
 const left = centered ? (bounds.left + bounds.right - size.width) / 2 :
  clamp(x - size.width / 2, bounds.left + edge, bounds.right - edge - size.width)
 const top = centered ? bounds.top + edge + (height - h) / 2 : up ? anchor.top - gap - h : anchor.bottom + gap
 const originX = visible ? clamp(x - left, 0, size.width) : size.width / 2
 const originY = visible ? clamp((anchor.top + anchor.bottom) / 2 - top, 0, h) : h / 2
 return {side, visible, left, top, maxHeight, originX, originY}
}

// Only subscribe while the popup is open. Measure unscaled dimensions so the
// opening transform never feeds back into its own position.
export function anchorPopup(trigger:HTMLElement, panel:HTMLElement, kind:Kind, dismiss?:()=>void) {
 const menu = kind === 'menu'
 const nav = menu ? document.querySelector('.mNav,.sunNav,.compareBar') : null
 const viewport = window.visualViewport
 let frame = 0, wasVisible = false
 function position() {
  frame = 0
  const root = document.documentElement
  const left = viewport?.offsetLeft ?? 0
  const top = viewport?.offsetTop ?? 0
  const right = Math.min(root.clientWidth, left + (viewport?.width ?? innerWidth))
  const bottom = Math.min(top + (viewport?.height ?? innerHeight), nav?.getBoundingClientRect().top ?? Infinity)
  const anchor = trigger.getBoundingClientRect()
  const parent = menu ? panel.offsetParent : null
  const height = panel.scrollHeight + panel.offsetHeight - panel.clientHeight
  const pos = popupPosition(anchor, {width:panel.offsetWidth, height}, {left,top,right,bottom}, kind)
  if (menu && wasVisible && !pos.visible) {
   dismiss?.()
   return
  }
  wasVisible = pos.visible
  const base = parent?.getBoundingClientRect()
  const x = pos.left - (parent && base ? base.left + parent.clientLeft : 0)
  const y = pos.top - (parent && base ? base.top + parent.clientTop : 0)
  // Pin the near edge of a dialog, even while its venue data is still loading.
  // The browser can then grow it upwards or center it without a frame of drift.
  const above = !menu && pos.side === 'top'
  const centered = pos.side === 'center'
  const inset = (bottom - top - pos.maxHeight) / 2
  panel.dataset.placement = pos.side
  Object.assign(panel.style, {
   left: x + 'px',
   top: above ? 'auto' : (centered ? top + inset : y) + 'px',
   bottom: above ? root.clientHeight - pos.top - Math.min(height, pos.maxHeight) + 'px' :
    centered ? root.clientHeight - bottom + inset + 'px' : 'auto',
   right: 'auto',
   maxHeight: pos.maxHeight + 'px',
   transformOrigin: pos.originX + 'px ' + pos.originY + 'px'
  })
 }
 function schedule(event?:Event) {
  if (event?.target instanceof Node && panel.contains(event.target)) return
  if (!frame) frame = requestAnimationFrame(position)
 }
 position()
 const observer = new ResizeObserver(() => schedule())
 observer.observe(panel)
 observer.observe(trigger)
 if (nav) observer.observe(nav)
 window.addEventListener('resize', schedule)
 window.addEventListener('scroll', schedule, true)
 viewport?.addEventListener('resize', schedule)
 viewport?.addEventListener('scroll', schedule)
 return () => {
  observer.disconnect()
  cancelAnimationFrame(frame)
  window.removeEventListener('resize', schedule)
  window.removeEventListener('scroll', schedule, true)
  viewport?.removeEventListener('resize', schedule)
  viewport?.removeEventListener('scroll', schedule)
  // A closed menu remains mounted for keyboard navigation. Its previous offsets
  // must not widen a narrower layout after a resize.
  if (menu) Promise.allSettled(panel.getAnimations().map(a=>a.finished)).then(()=>{
   if (!panel.inert) return
   delete panel.dataset.placement
   for (const key of ['left','top','right','bottom','max-height','transform-origin']) panel.style.removeProperty(key)
  })
 }
}
