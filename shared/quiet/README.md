# The calm frame

Every tool in the lab wears the same frame: the picture fills the screen, and you touch it.

- **Top left:** `assembl.` and a name that says what you get. **Top right:** one reading at most, and the "i".
- **Over the buttons:** one line, a verb and a thing ("Drag the tide."). It goes when you touch the picture.
- **Along the bottom:** round buttons, each a picture or a colour, never a paragraph.
- **Behind the "i":** sources, notes, settings and links. Nothing is thrown away; it is folded up.
- On a phone the reading at the top goes, unless there is room for it beside the name.

| File | What it does |
| --- | --- |
| `quiet.mjs`, `quiet.css` | the frame: `quiet({ name, line, dock, more, gone, about, credit, wait, lost })` |
| `studio.mjs`, `studio.css` | the boat, the houses and the lamps (pages built on `shared/design/studio.mjs`) |
| `day.mjs`, `day.css` | the tides and Auckland, where a day is drawn over the picture |

`class="quiet"` on `<html>` turns it on; embeds, tours and list views take it off. `--still` and `--tall` on `<html>` are the
opening pictures, for a wide screen and a tall one. They must be taken from the page's own first view, so nothing jumps when
the live scene arrives, and they must not hold anything that dates (no earthquakes, no buses).

Before a tool goes out: look at its first second on a computer and on a phone, press every button in the dock, open the "i".
