# Phase 3 motion map

All sources below live in `frontend/src`. Shared styles are in `motion/motion.css`. Motion follows the operating system. The reduced-motion override in `depth.css` stops CSS effects. `motion/effects.ts` stops active Web Animations and removes temporary layers when the preference changes. A saved value, checked field or successful result remains legible without motion.

| # | Interaction | Component and trigger |
|---|---|---|
| 1 | 3D tilt | App.tsx discovery cards and Explore covers, mouse on a fine pointer. Leave and cancel reset the pose. |
| 2 | Number pop | App.tsx filtered count and per-person totals. NumberPop exposes only the final value to assistive technology. Unknown totals stay static. |
| 3 | Text swap | Community.tsx check-in and clipboard status, App.tsx nearby status. Swap hides the old visual copy from readers. |
| 4 | Confetti | Community.tsx CheckIn after a successful publication response only. No feedback burst on failure, validation, copy or review. |
| 5 | Gooey plus | Skipped — N/A. No expanding plus launcher. |
| 6 | Icon swap | App.tsx mobile comparison toggle, plus and check in a fixed button. |
| 7 | Success check | App.tsx review confirmation and Community.tsx successful clipboard copy. |
| 8 | Avatar hover | Skipped — N/A. No avatar group. |
| 9 | Card stack | Skipped — N/A. Cards form grids and lists. |
| 10 | Error shake | motion/validation.tsx FeedbackForm on the first native invalid field in App, Account, Friends and Community. A server error alone does not identify an invalid field. |
| 11 | Clear dissolve | App.tsx homepage clear control. The input clears and retains focus immediately. |
| 12 | Skeleton reveal | App.tsx LoadingPlaces and results. Render data as soon as available. No minimum delay. |
| 13 | Text reveal | App.tsx Home, Explore, Saved and comparison selection headings. Reveal groups masks by rendered line. |
| 14 | Shimmer text | App.tsx loading places and venue, Friends.tsx opening room. LoadingText uses a moving mask over clipped text. |
| 15 | Border shimmer | Skipped — N/A. Travelling outlines excluded by design. |
| 16 | Menu morph | App.tsx custom Dropdown. Pivot follows opening direction and alignment. Native selects stay native. |
| 17 | Toast | Skipped — N/A. Feedback is inline. |
| 18 | Save heart | App.tsx discovery, Explore and detail saves. Particles start on save only. |
| 19 | Arrow hover | App.tsx See all and Details arrows on fine pointers. Translation increases visual spacing without reflow. |
| 20 | Checkbox | Community.tsx check-in consent. Check retains the native checkbox, keyboard behavior and required validation. |

## Local verification

Run `node --test frontend/tests/motion.mjs` for spring, angle and trajectory checks. Run `powershell.exe -NoProfile -File backend/api.ps1 webtest` for isolated browser coverage. Only the test browser holds the initial venue response to compare placeholder and loaded geometry. A matching card box at one width does not guarantee zero layout shift throughout the site.

For a device pass, test fast repeated toggles, changing reduced motion mid-effect, keyboard focus, touch scrolling, wrapped headings, variable-length venue names and delayed network responses. Profile frame timing on target hardware.
