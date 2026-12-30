/** Faces of the cube home (version B) that can hold projects. */
export const CUBE_FACES = ['case_studies', 'products', 'visual_work', 'lab'];

export function sanitizeCubeFace(value) {
  return CUBE_FACES.includes(value) ? value : 'products';
}

/** Where Haro placed the projects that already exist, by slug. */
export const INITIAL_CUBE_FACES = {
  case_studies: ['ekatena', 'cymatic'],
  products: ['boletico', 'mothership', 'squid'],
  visual_work: ['atentu', 'magmaconf', 'creditario', 'butaca', 'the-black-shoe'],
  lab: ['ticktacktock'],
};
