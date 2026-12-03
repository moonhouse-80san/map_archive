# Cycling rider

The blue-bandana cyclist animation is based on artwork supplied by the module owner and adapted using image_gen. The eight-frame transparent animation is bundled as rider.png.

The bundled Seoul cycling loop is reconstructed from OpenStreetMap road geometry, compared against the owner's seven-point Naver cycling guide. It is not an export of Naver's original navigation polyline. The guide shows approximately 70 km and 4 hours 43 minutes; the reconstructed road geometry, including rest access detours, measures approximately 73.6 km. Some ramps and access paths differ between the datasets. This is a decorative animation, not navigation guidance.

Geographic data: © OpenStreetMap contributors, ODbL 1.0.

- https://www.openstreetmap.org/copyright
- https://opendatacommons.org/licenses/odbl/1-0/

The geographic coordinate array in skins/default/rider-data.js is provided under ODbL 1.0. It includes the complete distributed route; it makes no runtime routing or flight-data API requests. Contributor account metadata and raw API responses are excluded. Software remains under the module's existing license.

Enable the effect independently for each map. It appears eight zoom increments above that provider's configured minimum, starting at 14.4 CSS pixels (30% of the original 48 px), growing by a factor of 1.4 per zoom increment with a 160 px cap. All viewers calculate position from a fixed epoch and a 17875-second period (17644 riding seconds, five 11-second rests and eight 22-second recording visits); reloads and time spent off screen do not restart the ride. Display is suppressed during map interaction, popup display and reduced-motion preference, following the existing effect engine. There is no standalone location button. Clicking the visible rider centers it and follows its movement without selection decoration; clicking elsewhere, dragging, keyboard interaction, wheel zoom or opening registration cancels follow mode.

At Yongbi rest area (37.546255, 127.0305627), both outward and return visits include an 11-second dismount, drink, stretch and remount sequence. A short access detour connects the road to the selected rest spot. Rest poses use the bundled eight-cell rider-rest.png sheet. Admin preview repeats two seconds of riding, the full 11-second rest and two seconds of riding. Rest timing uses the same absolute clock as riding and survives reloads.

An additional 11-second rest is included at the selected Ttukseom-area location (37.5300781, 127.064766), visited once per loop. Yongbi retains two rests per loop. These three earlier visits remain in place alongside the two Banpo-area visits described below.

The Banpo-area selected rest spot (37.5109064, 126.9958413) is reached by a mapped access path and short final approach, then retraced back to the riding route on each of two passes. Each visit includes an 11-second rest. Total additional travel is approximately 418.3 m. The riding duration increases proportionally to preserve the previous average riding speed; the total cycle is 17136 seconds (4 hours 45 minutes 36 seconds).

A 22-second recording stop at (37.5274065, 127.0736208) includes dismounting, removing the boom, putting on headphones, ambient recording, removing/storing headphones, securing the boom and remounting. The 12-cell rider-recording.png sheet is based on the owner-approved recording animation. The five existing 11-second rest visits remain unchanged. The new total riding time is 17088 seconds and the total cycle is 17165 seconds, including all 77 stopped seconds.

Six additional 22-second recording positions are included: (37.5283622, 127.0989408), 1 visit(s); (37.5195936, 127.0716171), 1 visit(s); (37.5120666, 126.9972019), 1 visit(s); (37.5414259, 126.898561), 2 visit(s); (37.5537706, 126.8782151), 1 visit(s); (37.5419086, 127.0277563), 1 visit(s). Mapped access paths are retraced after recording. These add seven recording visits (154 seconds) and approximately 2317.4 m of riding. The updated riding time is 17644 seconds, stopped time 231 seconds, total 17875 seconds. Earlier stops remain unchanged.

Timed additions use elapsed cycle time: a 22-second recording every 1,800 seconds and an 11-second rest every 3,600 seconds. Coincident hourly events run rest then recording. An in-progress location action completes before a due timed action starts. Ten timed recordings and five timed rests are added to the existing thirteen location visits; the cycle is 18,150 seconds (5 hours 2 minutes 30 seconds). All actions derive from the same absolute clock. Follow camera is throttled and uses one projection/setCenter operation; record-bound queries are coalesced to at most once per five seconds while following. Manual map-drag and zoom animation hiding remains unchanged.
