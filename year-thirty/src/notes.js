// What to say, by the year, the place and the choices made. sure: c certain, l likely, p possible; each with why.
const C = 'c', L = 'l', P = 'p'
const DRAWN = 'The house is as drawn, the ground as surveyed', RATE = 'From measured growth and weathering, and ten years of weather here', CODE = 'Building Code, clause B2', PLAN = 'Allowed by the island’s district plan', OURS = 'Growing at a typical rate, in planting we chose'
const both = 'Fifteen years.', code = 'That’s as long as the Building Code asks cladding to last. From here it’s down to care.'
export const NOTES = [
  { next: 1, a: 0, b: 99, h: 'If next door builds.', p: 'Eight metres high, a metre and a half off the line. The poles show how much of the sky that takes.', t: P, s: PLAN },
  // the front, from the garden
  { at: 'garden', a: 0, b: .9, h: 'Day one.', p: 'New timber, bare ground, and a pōhutukawa on two stakes. Drag, and let the years go.', t: C, s: DRAWN, clad: [0] },
  { at: 'garden', a: 0, b: .9, h: 'Day one, painted.', p: 'Same house, same morning. Drag, and let the years go.', t: C, s: DRAWN, clad: [1] },
  { at: 'garden', a: 0, b: .9, h: 'As it’s drawn.', p: 'The architect drew dark steel. Drag, and let the years go.', t: C, s: DRAWN, clad: [2] },
  { a: 14.4, b: 16.2, h: both, p: code, t: C, s: CODE, not: 'sofa' },
  { at: 'garden', kept: 1, clad: [0], a: .9, b: 99, h: 'Looked after.', p: 'Washed every year, oiled every third, and the tree held at four metres. It still looks like year two.', t: L, s: RATE },
  { at: 'garden', kept: 1, clad: [1], a: .9, b: 99, h: 'Looked after.', p: 'Washed every year and repainted every eight or nine, before it lets go.', t: L, s: RATE },
  { at: 'garden', kept: 1, clad: [2], a: .9, b: 99, h: 'Looked after.', p: 'A wash once a year is all the steel asks for. The tree’s held at four metres.', t: L, s: RATE },
  { at: 'garden', clad: [1], a: .9, b: 6.5, h: 'The good years.', p: 'Paint holds its colour while the garden gets going.', t: L, s: RATE },
  { at: 'garden', clad: [1], a: 6.5, b: 10, h: 'Time to repaint.', p: 'Seven to ten years is what BRANZ allows. Keep going to see what happens if nobody does.', t: L, s: RATE },
  { at: 'garden', clad: [1], a: 10, b: 20, h: 'It lets go.', p: 'The sunny side flakes first, and the bare cedar behind it starts to grey.', t: L, s: RATE },
  { at: 'garden', clad: [1], a: 20, b: 99, h: 'More wood than paint.', p: 'Twelve metres of tree out the front, and a wall nobody got round to.', t: L, s: RATE },
  { at: 'garden', clad: [2], a: .9, b: 8, h: 'Not much to see.', p: 'That’s the point of steel. Watch the garden instead.', t: L, s: RATE },
  { at: 'garden', clad: [2], a: 8, b: 14.4, h: 'It dulls, slowly.', p: 'Rain keeps most of it clean. Up under the eaves it can’t, so that’s where the dirt stays.', t: L, s: RATE },
  { at: 'garden', clad: [2], a: 16.2, b: 99, h: 'Still steel.', p: 'Duller, and that’s about all. It’s the garden that has changed.', t: L, s: RATE },
  { at: 'garden', a: .9, b: 2.6, h: 'The gold goes first.', p: 'Sun browns new cedar and rain washes it silver. Up under the eaves, nothing’s changed yet.', t: L, s: RATE },
  { at: 'garden', a: 2.6, b: 5, h: 'The deck’s ahead of it.', p: 'It lies flat, so it gets the most sun and the most rain.', t: L, s: RATE },
  { at: 'garden', a: 5, b: 8, h: 'Clay to garden.', p: 'Grass came first. Now the ponga are up to the rail.', t: L, s: OURS },
  { at: 'garden', a: 8, b: 11, h: 'Over the roof.', p: 'Planted pōhutukawa put on about 45 centimetres a year. This is the one that was on two stakes.', t: L, s: OURS },
  { at: 'garden', a: 11, b: 14.4, h: 'Silver, nearly all over.', p: 'Except where the rain never reached. {Tap} a board to see what it’s had.', t: L, s: RATE },
  { at: 'garden', a: 16.2, b: 23, h: 'Lunch in the shade.', p: 'By ten in the morning the tree has the far end of the deck covered.', t: L, s: OURS },
  { at: 'garden', a: 23, b: 99, h: 'Year thirty.', p: 'Twelve metres of tree, silver boards, moss round the cool side. Same house.', t: L, s: RATE },
  // the cool side
  { at: 'south', kept: 1, a: .9, b: 99, h: 'Kept dry and clean.', p: 'Same shade, same rain. A yearly wash is what keeps the moss off.', t: L, s: RATE },
  { at: 'south', a: 0, b: 1.5, h: 'The cool side.', p: 'This wall gets a quarter of the sun the front does. Watch the foot of it.', t: L, s: RATE },
  { at: 'south', clad: [1], a: 1.5, b: 9, h: 'Paint, in the shade.', p: 'It lasts longer round here. It just gets grubbier.', t: L, s: RATE },
  { at: 'south', clad: [1], a: 9, b: 99, h: 'Green before it flakes.', p: 'On the front the sun breaks paint down. Here it’s the damp that marks it.', t: L, s: RATE },
  { at: 'south', clad: [2], a: 1.5, b: 99, h: 'Steel, in the shade.', p: 'Nothing for moss to root in, so it only dulls.', t: L, s: RATE },
  { at: 'south', a: 1.5, b: 5, h: 'Slow to turn.', p: 'Round the front it’s silver already. There isn’t the sun here to bleach it.', t: L, s: RATE },
  { at: 'south', a: 5, b: 10, h: 'Damp shows first.', p: 'Boards darken where rain splashes back up off the deck.', t: L, s: RATE },
  { at: 'south', a: 10, b: 18, h: 'Then it greens.', p: 'Algae, then moss, wherever a board never quite dries.', t: L, s: RATE },
  { at: 'south', a: 18, b: 99, h: 'Two walls in one.', p: 'Silver by the corner, where the sun gets in. Green where it doesn’t.', t: L, s: RATE },
  // from the sofa
  { at: 'sofa', a: 0, b: 2.5, h: 'The view you buy.', p: 'Bare bank, then bush. Drag, and watch it fill in.', t: C, s: DRAWN },
  { at: 'sofa', kept: 1, a: 2.5, b: 99, h: 'Held at four metres.', p: 'Prune it each winter and you keep the tree and the sky.', t: L, s: OURS },
  { at: 'sofa', a: 2.5, b: 8, h: 'Something to look at.', p: 'The first ponga open level with the rail.', t: L, s: OURS },
  { at: 'sofa', a: 8, b: 15, h: 'Red at Christmas.', p: 'The pōhutukawa has grown into the view, and it’s in flower.', t: L, s: OURS },
  { at: 'sofa', a: 15, b: 99, h: 'The view you get.', p: '{light}', t: L, s: OURS }
]
export const NAMES = { c: 'Certain', l: 'Likely', p: 'Possible' }
export const pick = st => NOTES.find(n => (n.at == null || n.at === st.stand) && n.not !== st.stand && st.year >= n.a && st.year < n.b && (n.kept == null || n.kept === (st.kept > .5 ? 1 : 0)) && (!n.clad || n.clad.includes(st.clad)) && (n.next == null || n.next === (st.next > .5 ? 1 : 0)))
