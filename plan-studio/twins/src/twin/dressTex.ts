// Surfaces for the finished look of an opened IFC or GLB that the twin's material set (mats.ts) does not already have:
// standing-seam roofing, clay brick, herringbone pavers, sand-finish render, bark mulch, stone flags, upholstery and
// anodised aluminium. Each is a tiling height field baked in code (colour, occlusion/roughness/metalness, Sobel normals),
// generated once per page and shared by every part that uses it. Tiles are in metres, as in mats.ts.
import { drawn, linen, metal, paint } from '../objects/tex';


/** standing seam: two 500 mm trays a tile, a 25 mm upstand seam between them, a faint swage, oil-canning and satin roll marks.
 *  Seams run along V (down the slope, see the roof UVs in dressModel.ts). Greyscale: the colour comes from the material. */
export const standingSeam = drawn('dressStandingSeam');

/** clay brick, stretcher bond: 230 × 86 mm bricks on 10 mm recessed mortar joints (240 × 96 mm a brick and joint),
 *  brick-to-brick colour drift and fire flash. 0.96 m a tile: four bricks across, ten courses up. */
export const brick = drawn('dressBrick');

/** herringbone clay pavers, 200 × 100 mm (90° herringbone), sanded joints, each paver its own shade. 0.8 m a tile. */
export const herringbone = drawn('dressHerringbone');

/** a fine sand-float render: sand grain, faint trowel arcs, soft weathering. Greyscale near white. */
export const render = drawn('dressRender');

/** bark mulch under planting: chips in warm browns, darker soil between */
export const mulch = drawn('dressMulch');

/** stone flags: random rectangles of honed basalt-grey stone with fine pitting */
export const stoneFlags = drawn('dressStoneFlags');

/** woven upholstery: a fine plain weave in near-neutral (the colour comes from the material) */
export const upholstery = (size: number) => linen(size, { colour: 0xe8e6e2, threads: 64, tile: 0.12, seed: 91, name: 'upholstery_weave' });
/** dark anodised aluminium: fine extrusion lines along U */
export const anodised = (size: number) => metal(size, { tint: 0xe0e0e0, rough: 0.38, brush: 0.6, tile: 0.4, seed: 93, name: 'anodised_aluminium' });
/** satin steel */
export const satinSteel = (size: number) => metal(size, { tint: 0xe6e6e6, rough: 0.32, brush: 1, tile: 0.3, seed: 94, name: 'satin_steel' });
/** powder-coated aluminium for door and window frames: a light satin paint, so any colour can go over it */
export const powderCoat = (size: number) => paint(size, { colour: 0xeeeeee, gloss: 0.45, tile: 0.3, seed: 95, name: 'powder_coat' });
