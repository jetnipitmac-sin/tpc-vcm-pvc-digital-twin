// tiny shared registry so non-React code can read it without re-renders
//  built: built unit geometry/anchors
//  inset: screen space (px) covered by UI panels — the camera shifts its view so the
//         selected unit stays centred in the free area
export const registry = { built: null, inset: { right: 0, bottom: 0 }, snapshot: null, snapshotting: false }
