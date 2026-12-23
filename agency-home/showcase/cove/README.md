# The cove

An imagined New Zealand cove for the homepage opening. It isn't a real place and the page says so.

- `near`, `far`: the land, path traced in Blender Cycles as one wide panorama from the middle of the camera's glide, with its distance saved (`near.bin`, 5 cm steps). The browser pushes the picture back out to that distance, so cliffs and bays shift as you move.
- `left`, `right`: pōhutukawa branches close to the lens, traced from the start of the glide.
- `sky`: a photographed sky. `sand`: sand under the water. `bed`: water depth, drawn from the same coastline.
- `-m` files are for phones.
- Live in the browser (`../cove.js`): waves, reflections, caustics, shoreline, wake, yacht.

Sources, all CC0 from [Poly Haven](https://polyhaven.com/): coastal_cliff_01, 02 and 04, namaqualand_boulder_02, 04 and 05, island_tree_01 and 02, tree_small_02, searsia_lucida, coast_sand_05, aerial_beach_01, rock_face, kloofendal_48d_partly_cloudy_puresky. The trees stand in for pōhutukawa; the blossom is ours.

The scene scripts are in `agency-home/tools/cove/`. They need `bpy` and the assets above.
