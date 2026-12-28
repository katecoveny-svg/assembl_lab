// What to say, by the year, the place and the choices made. sure: c certain, l likely, p possible; each with why.
const C = 'c', L = 'l', P = 'p'
const DRAWN = 'Shape as drawn, ground as surveyed', STEEL = 'House as drawn, ground as surveyed', RATE = 'Measured rates, and ten years of weather here', CODE = 'Building Code, clause B2', PLAN = 'Allowed by the island’s district plan', OURS = 'Typical growth, in planting we chose'
const both = 'Fifteen years.', code = 'That’s as long as the Building Code asks cladding to last. From here it’s down to care.'
export const NOTES = [
  { next: 1, a: 0, b: 99, h: 'If next door builds.', p: 'Eight metres high, a metre and a half off the line. That’s the sky you’d lose.', t: P, s: PLAN },
  // the front, from the garden
  { at: 'garden', a: 0, b: .9, h: 'Day one.', p: 'New timber, bare ground, and a pōhutukawa on two stakes. Drag, and let the years go.', t: C, s: DRAWN, clad: [0] },
  { at: 'garden', a: 0, b: .9, h: 'Day one, painted.', p: 'Same house, same morning. Drag, and let the years go.', t: C, s: DRAWN, clad: [1] },
  { at: 'garden', a: 0, b: .9, h: 'As it’s drawn.', p: 'The architect drew dark steel. Drag, and let the years go.', t: C, s: STEEL, clad: [2] },
  { a: 14.4, b: 16.2, h: both, p: code, t: C, s: CODE, not: 'bed' },
  { at: 'garden', kept: 1, clad: [0], a: .9, b: 99, h: 'Looked after.', p: 'Washed yearly, oiled every third, the tree held at four metres. Still like year two.', t: L, s: RATE },
  { at: 'garden', kept: 1, clad: [1], a: .9, b: 99, h: 'Looked after.', p: 'Washed every year and repainted every eight or nine, before it lets go.', t: L, s: RATE },
  { at: 'garden', kept: 1, clad: [2], a: .9, b: 99, h: 'Looked after.', p: 'One wash a year is all steel asks for. The tree’s held at four metres.', t: L, s: RATE },
  { at: 'garden', clad: [1], a: .9, b: 6.5, h: 'Good years.', p: 'Paint holds its colour while the garden gets going.', t: L, s: RATE },
  { at: 'garden', clad: [1], a: 6.5, b: 10, h: 'Time to repaint.', p: 'Seven to ten years is about what good paint gets. Keep going to see if nobody does.', t: L, s: RATE },
  { at: 'garden', clad: [1], a: 10, b: 20, h: 'It lets go.', p: 'The sunny side flakes first, and the bare cedar behind it starts to grey.', t: L, s: RATE },
  { at: 'garden', clad: [1], a: 20, b: 99, h: 'More wood than paint.', p: 'Twelve metres of tree out the front, and a wall nobody got round to.', t: L, s: RATE },
  { at: 'garden', clad: [2], a: .9, b: 8, h: 'Not much to see.', p: 'That’s the point of steel. Watch the garden instead.', t: L, s: RATE },
  { at: 'garden', clad: [2], a: 8, b: 14.4, h: 'It dulls, slowly.', p: 'Rain keeps most of it clean. It can’t get up under the eaves, so the dirt stays there.', t: L, s: RATE },
  { at: 'garden', clad: [2], a: 16.2, b: 99, h: 'Still steel.', p: 'Duller, and that’s about all. It’s the garden that has changed.', t: L, s: RATE },
  { at: 'garden', a: .9, b: 2.6, h: 'Gold goes first.', p: 'Sun browns new cedar and rain washes it silver. Up under the eaves, nothing’s changed yet.', t: L, s: RATE },
  { at: 'garden', a: 2.6, b: 5, h: 'Deck’s well ahead.', p: 'It lies flat, so it gets the most sun and the most rain.', t: L, s: RATE },
  { at: 'garden', a: 5, b: 8, h: 'Clay to garden.', p: 'Grass came first. Now the ponga are up to the rail.', t: L, s: OURS },
  { at: 'garden', a: 8, b: 11, h: 'Past roof height.', p: 'Pōhutukawa put on about 45 centimetres a year. This one started on two stakes.', t: L, s: OURS },
  { at: 'garden', a: 11, b: 14.4, h: 'Silver, nearly all over.', p: 'Except where the rain never reached. {Tap} a board to see what it’s had.', t: L, s: RATE },
  { at: 'garden', a: 16.2, b: 23, h: 'Shade for lunch.', p: 'By ten in the morning the tree has the far end of the deck covered.', t: L, s: OURS },
  { at: 'garden', a: 23, b: 99, h: 'Year thirty.', p: 'Twelve metres of tree, silver boards, moss round the cool side. Same house.', t: L, s: RATE },
  // the cool side
  { at: 'south', kept: 1, a: .9, b: 99, h: 'Kept dry and clean.', p: 'Same shade, same rain. A yearly wash is what keeps the moss off.', t: L, s: RATE },
  { at: 'south', a: 0, b: 1.5, h: 'Cool side.', p: 'This wall gets a quarter of the sun the front does. Watch the foot of it.', t: L, s: RATE },
  { at: 'south', clad: [1], a: 1.5, b: 9, h: 'Paint, in shade.', p: 'It lasts longer round here. It just gets grubbier.', t: L, s: RATE },
  { at: 'south', clad: [1], a: 9, b: 99, h: 'Green before it flakes.', p: 'On the front the sun breaks paint down. Here it’s the damp that marks it.', t: L, s: RATE },
  { at: 'south', clad: [2], a: 1.5, b: 99, h: 'Steel, in shade.', p: 'Nothing for moss to root in, so it only dulls.', t: L, s: RATE },
  { at: 'south', a: 1.5, b: 5, h: 'Slow to turn.', p: 'Round the front it’s silver already. There isn’t the sun here to bleach it.', t: L, s: RATE },
  { at: 'south', a: 5, b: 10, h: 'Damp shows first.', p: 'Boards darken where rain splashes back up off the deck.', t: L, s: RATE },
  { at: 'south', a: 10, b: 18, h: 'Then it greens.', p: 'Algae, then moss, wherever a board never quite dries.', t: L, s: RATE },
  { at: 'south', a: 18, b: 99, h: 'Two walls in one.', p: 'Silver by the corner, where the sun gets in. Green where it doesn’t.', t: L, s: RATE },
  // from the bed
  { at: 'bed', a: 0, b: 2.5, h: 'Morning sun.', p: 'Day one, ten in the morning. That’s the new pōhutukawa, square in the window.', t: C, s: DRAWN },
  { at: 'bed', kept: 1, a: 2.5, b: 99, h: 'Held at four metres.', p: 'Prune it each winter and the sun still gets to the bed.', t: L, s: OURS },
  { at: 'bed', a: 2.5, b: 8, h: 'Coming along nicely.', p: 'It fills a bit more of the window each summer. Nobody minds yet.', t: L, s: OURS },
  { at: 'bed', a: 8, b: 16.5, h: 'Red at Christmas.', p: 'In flower right outside, and there’s still sun on the bed.', t: L, s: OURS },
  { at: 'bed', a: 16.5, b: 24, h: 'Half as bright.', p: 'The tree stands between the bed and the morning now.', t: L, s: OURS },
  { at: 'bed', a: 24, b: 99, h: 'Sun’s gone.', p: 'A sixth of the morning light it had on day one. The stakes went in the wrong place.', t: L, s: OURS }
]
export const NAMES = { c: 'Certain', l: 'Likely', p: 'Possible' }
export const pick = st => NOTES.find(n => (n.at == null || n.at === st.stand) && n.not !== st.stand && st.year >= n.a && st.year < n.b && (n.kept == null || n.kept === (st.kept > .5 ? 1 : 0)) && (!n.clad || n.clad.includes(st.clad)) && (n.next == null || n.next === (st.next > .5 ? 1 : 0)))
