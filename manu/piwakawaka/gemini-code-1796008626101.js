export const NZ_FEATHER_PRESETS = {
  // Kōtare (NZ Kingfisher): dark melanin back/crown/wings -> turquoise-cobalt-emerald film shift
  kotare: {
    iridescence: 1.0,
    iridescenceIOR: 1.42,
    thicknessRange: [340, 485], // nm: cyan-turquoise -> cobalt-emerald
    clumpStrength: 0.62,
    anisoStrength: 0.95,
    anisoPower: 72.0,
    sheenTint: [0.12, 0.78, 0.85],
    // Instanced aBaseColor / aTipColor: crown & wings #061318 -> #0d2b36, breast #9a6d38 -> #d4a464 (aIriWeight = 0)
  },

  // Tūī: near-black melanin coat -> deep blue-green-violet-bronze interference + matte white poi (aIriWeight = 0)
  tui: {
    iridescence: 1.0,
    iridescenceIOR: 1.36,
    thicknessRange: [265, 530], // nm: sapphire-teal -> emerald -> bronze-violet
    clumpStrength: 0.70,
    anisoStrength: 0.90,
    anisoPower: 64.0,
    sheenTint: [0.18, 0.62, 0.78],
    // Instanced aBaseColor / aTipColor: body #07090e -> #121620, throat poi #d4d2ca -> #faf8f2 (aIriWeight = 0)
  },

  // Pīwakawaka (Fantail): warm matte pied plumage with subtle silk sheen on dark upperparts
  piwakawaka: {
    iridescence: 0.22,
    iridescenceIOR: 1.30,
    thicknessRange: [190, 250], // subtle warm silk sheen only
    clumpStrength: 0.78,
    anisoStrength: 0.55,
    anisoPower: 42.0,
    sheenTint: [0.65, 0.55, 0.44],
    // Instanced aBaseColor / aTipColor: head #201c18, breast band #0a0909, belly #8c5c30 -> #cfa068, outer tail #e6e2d8
  },
};