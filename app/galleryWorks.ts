export const galleryWorks = [
  ['Last Light on Georgian Bay', 'Oil study'], ['Marsh Heron', 'Screenprint study'], ['504 in the Rain', 'Gouache study'],
  ['Birches in October', 'Oil study'], ['Lake Swell', 'Relief print study'], ['Second Shift', 'Oil study'],
  ['Pears and Enamel', 'Still life'], ['Patchwork in Ochre', 'Geometric abstraction'], ['First Tracks', 'Pastel study'],
] as const;
export const galleryAtlas = '/art/kleinburg.webp';
export const selectArtwork = (index: number) => window.dispatchEvent(new CustomEvent('gallery-art', { detail: index }));
