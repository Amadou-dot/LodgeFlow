import { render, screen } from '@testing-library/react';
import { experienceGalleryImages } from '@lodgeflow/database/experience-photos';
import ExperienceDetailClient from '@/components/ExperienceDetailClient';
import type { Experience } from '@/types';

jest.mock('@/hooks/useExperience', () => ({
  useExperience: (
    _id: string,
    { initialData }: { initialData: Experience }
  ) => ({
    data: initialData,
  }),
}));

test('describes the selected photos when staff reorder a gallery or use an external image', () => {
  const { image, gallery } = experienceGalleryImages('lake-kayaking-adventure');
  const experience: Experience = {
    _id: '60a000000000000000000001',
    name: 'Paddle outing',
    price: 85,
    duration: 'Half day',
    difficulty: 'Moderate',
    category: 'Water Sports',
    description: 'Paddle on the lake.',
    ctaText: 'Book Adventure',
    image,
    gallery: [
      gallery[1],
      null,
      'https://images.unsplash.com/custom.jpg',
      gallery[0],
    ],
  };
  render(<ExperienceDetailClient initialExperience={experience} />);
  expect(
    screen.getAllByRole('img').map(photo => photo.getAttribute('alt'))
  ).toEqual([
    expect.stringMatching(/launch yellow kayaks/),
    expect.stringMatching(/rest beside their yellow kayaks/),
    'Paddle outing gallery 2',
    expect.stringMatching(/crosses the lake/),
  ]);
});
