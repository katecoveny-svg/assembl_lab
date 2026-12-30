# The boat's light

The boat on the homepage, the lab's front page and the boat designer is one model, written in code in `showcase/boat.js`: only her starboard half,
as sheets of points at real sizes, with no three.js in it. An assembl design. These scripts trace light over exactly those shapes, once.

1. `node dump.mjs boat.bin 1 both` writes the sheets as plain numbers.
2. `python3 look.py boat.bin out.jpg 900 560 12 '[((-17,3.6,8.5),(-8.6,1.1,0),34)]' '' home` traces a picture in the page's own evening, through the
   page's own exposure. Judge a shape here before it goes near a browser. (`back` instead of `''` paints anything facing the wrong way red.)
3. `python3 bake.py boat.bin 1024 24` traces the light: five soft lights that add up to an even sky (above, ahead, astern, starboard, port), each with the sea
   to mirror it, then her own lamps. The page mixes the five in the colours its sky has on that side of her (`reading()` in `moonrise/yacht.js`), so
   a new sky, or turning her, needs no new trace. On two cores 1024 takes about an hour; 512 with 16 samples is enough to try something.
4. `python3 pack.py 1024` cleans it and writes `showcase/moonrise/boat/light.webp` (and `light-s.webp` for phones), and where every sheet lies in it
   (`CHARTS`, the last line of `boat.js`). Raise the key on the picture in `boat()` and the `?v=` of `boat.js` wherever it is asked for.

**After any change to a shape in `boat.js`, all of it has to be run again**: the table goes by the order the sheets are made in.
Things on one side only (the ladder, the towels) are marked `air`: they are lit but cast nothing, because the picture is of one half and would show
their shadow on both.
