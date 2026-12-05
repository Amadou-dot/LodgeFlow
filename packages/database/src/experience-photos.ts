const galleries = {
  'guided-nature-walks': [
    {
      src: '/experience-photos/guided-nature-walks/forest-trail.webp',
      alt: 'A naturalist shows a walker a sword fern beside a cedar-lined trail.',
    },
    {
      src: '/experience-photos/guided-nature-walks/field-notebook.webp',
      alt: 'Two walkers crouch beside a fern with a field notebook open between them.',
    },
    {
      src: '/experience-photos/guided-nature-walks/canopy-watch.webp',
      alt: 'A guide raises binoculars toward the cedar canopy while a walker looks up.',
    },
  ],
  'lake-kayaking-adventure': [
    {
      src: '/experience-photos/lake-kayaking-adventure/lake-launch.webp',
      alt: 'Two paddlers in red life jackets launch yellow kayaks from a pebbled mountain lakeshore.',
    },
    {
      src: '/experience-photos/lake-kayaking-adventure/open-water.webp',
      alt: 'A paddler in a yellow kayak crosses the lake below a pine-covered point.',
    },
    {
      src: '/experience-photos/lake-kayaking-adventure/sheltered-cove.webp',
      alt: 'Two paddlers rest beside their yellow kayaks on rocks overlooking a sheltered cove.',
    },
  ],
  'mountain-hiking-expedition': [
    {
      src: '/experience-photos/mountain-hiking-expedition/summit-trail.webp',
      alt: 'Two hikers with trekking poles climb a rocky trail above an alpine valley.',
    },
    {
      src: '/experience-photos/mountain-hiking-expedition/granite-steps.webp',
      alt: 'Hiking boots and trekking poles climb granite steps on the Summit Trail.',
    },
    {
      src: '/experience-photos/mountain-hiking-expedition/summit-view.webp',
      alt: 'Two hikers stand beside a summit cairn looking across a valley ringed by peaks.',
    },
  ],
  'stargazing-sessions': [
    {
      src: '/experience-photos/stargazing-sessions/observatory.webp',
      alt: 'An observer stands beside a white telescope under the Milky Way at the edge of the lodge deck.',
    },
    {
      src: '/experience-photos/stargazing-sessions/telescope-eyepiece.webp',
      alt: 'An observer in a knit hat leans into the telescope eyepiece under a starry sky.',
    },
    {
      src: '/experience-photos/stargazing-sessions/star-chart.webp',
      alt: 'An observer reads a circular star chart by red light beside a mug on the deck rail.',
    },
  ],
  'fishing-expeditions': [
    {
      src: '/experience-photos/fishing-expeditions/stream-cast.webp',
      alt: 'An angler casts a looping fly line across a shallow, spruce-lined mountain stream.',
    },
    {
      src: '/experience-photos/fishing-expeditions/fly-reel.webp',
      alt: 'A cork-handled fly rod and reel rest on stream stones with loose line along the bank.',
    },
    {
      src: '/experience-photos/fishing-expeditions/trout-release.webp',
      alt: 'A trout swims away from a mesh landing net as an angler kneels in the stream.',
    },
  ],
  'photography-workshops': [
    {
      src: '/experience-photos/photography-workshops/overlook-workshop.webp',
      alt: 'An instructor and guest adjust a tripod-mounted camera above a valley at sunset.',
    },
    {
      src: '/experience-photos/photography-workshops/camera-controls.webp',
      alt: 'An instructor adjusts the camera controls while a guest frames the sunset on its rear screen.',
    },
    {
      src: '/experience-photos/photography-workshops/low-angle.webp',
      alt: 'A photographer kneels at a low tripod among sunlit grasses while a guest watches.',
    },
  ],
  'wellness-meditation': [
    {
      src: '/experience-photos/wellness-meditation/garden-session.webp',
      alt: 'A meditation guide and two guests sit on green mats by a birch-lined garden pond.',
    },
    {
      src: '/experience-photos/wellness-meditation/seated-breathing.webp',
      alt: 'A seated guide rests a hand on her chest during a breathing exercise beside the pond.',
    },
    {
      src: '/experience-photos/wellness-meditation/garden-tea.webp',
      alt: 'The guide and two guests share tea on the garden deck beside rolled green mats.',
    },
  ],
  'foraging-wild-cooking': [
    {
      src: '/experience-photos/foraging-wild-cooking/woodland-kitchen.webp',
      alt: 'A chef sorts golden mushrooms and herbs in a wicker basket at an outdoor kitchen.',
    },
    {
      src: '/experience-photos/foraging-wild-cooking/forest-harvest.webp',
      alt: 'A foraging guide kneels beside a basket to examine golden mushrooms on the mossy forest floor.',
    },
    {
      src: '/experience-photos/foraging-wild-cooking/skillet-cooking.webp',
      alt: 'A chef stirs mushrooms and green herbs in a steaming cast-iron skillet.',
    },
  ],
} as const;

const photosBySrc = new Map<string, { src: string; alt: string }>();
for (const gallery of Object.values(galleries)) {
  for (const photo of gallery) photosBySrc.set(photo.src, photo);
}

export function findExperiencePhoto(src: string) {
  return photosBySrc.get(src);
}

export function experienceGalleryImages(slug: keyof typeof galleries) {
  const [cover, ...supporting] = galleries[slug];
  return { image: cover.src, gallery: supporting.map(photo => photo.src) };
}
