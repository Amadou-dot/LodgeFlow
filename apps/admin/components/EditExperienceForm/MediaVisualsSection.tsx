import { Input } from '@heroui/input';
import { findExperiencePhoto } from '@lodgeflow/database/experience-photos';
import Image from 'next/image';
import Container from './Container';
import type { ExperienceSectionProps } from './types';

export default function MediaVisualsSection({
  editedItem,
  onInputChange,
}: ExperienceSectionProps) {
  const previews = [editedItem.image, ...(editedItem.gallery ?? [])].flatMap(
    src => {
      const photo = src && findExperiencePhoto(src);
      return photo ? [photo] : [];
    }
  );
  return (
    <Container>
      <Input
        label='Experience Image URL'
        labelPlacement='inside'
        radius='sm'
        value={editedItem.image || ''}
        onValueChange={value => onInputChange('image', value)}
      />
      <Input
        label='Image Gallery URLs (comma-separated)'
        labelPlacement='inside'
        radius='sm'
        value={editedItem.gallery?.join(', ') || ''}
        onValueChange={value =>
          onInputChange(
            'gallery',
            value
              .split(',')
              .map(url => url.trim())
              .filter(url => url)
          )
        }
      />
      {previews.length > 0 && (
        <ul
          aria-label='Experience photo previews'
          className='flex flex-wrap gap-3 md:col-span-2'
        >
          {previews.map((photo, index) => (
            <li key={`${photo.src}-${index}`}>
              <Image
                src={photo.src}
                alt={photo.alt}
                width={144}
                height={96}
                className='rounded-md'
              />
            </li>
          ))}
        </ul>
      )}
    </Container>
  );
}
