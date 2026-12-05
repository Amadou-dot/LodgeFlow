import { createHash } from 'node:crypto';
import { readFileSync, realpathSync } from 'node:fs';
import { resolve } from 'node:path';
import { findExperiencePhoto } from '@lodgeflow/database/experience-photos';
import { experienceData } from '@/lib/data/seed-data';
import {
  createExperienceSchema,
  updateExperienceSchema,
} from '@/lib/validations/experience';

test('both apps ship a distinct WebP for every seeded experience photo', () => {
  const adminPublic = realpathSync(resolve(__dirname, '../../public'));
  const customerPublic = realpathSync(
    resolve(__dirname, '../../../customer/public')
  );
  const fingerprints = new Set<string>();
  for (const { seedKey, image, gallery } of experienceData) {
    expect(gallery.length).toBeGreaterThanOrEqual(2);
    for (const src of [image, ...gallery]) {
      expect(src).toMatch(/^\/experience-photos\/[\w-]+\/[\w-]+\.webp$/);
      expect(src.split('/')[2]).toBe(seedKey.replace('experience.', ''));
      expect(findExperiencePhoto(src)?.alt).toEqual(
        expect.stringMatching(/\S/)
      );
      const adminFile = resolve(adminPublic, '.' + src);
      const customerFile = resolve(customerPublic, '.' + src);
      expect(realpathSync(adminFile)).toBe(adminFile);
      expect(realpathSync(customerFile)).toBe(customerFile);
      const bytes = readFileSync(customerFile);
      expect(bytes.toString('ascii', 8, 12)).toBe('WEBP');
      expect(readFileSync(adminFile).equals(bytes)).toBe(true);
      const fingerprint = createHash('sha256').update(bytes).digest('hex');
      expect(fingerprints.has(fingerprint)).toBe(false);
      fingerprints.add(fingerprint);
    }
  }
});

test.each(experienceData)(
  'staff can save the cover and gallery for $name',
  fixture => {
    const { seedKey: _seedKey, legacyName: _legacyName, ...input } = fixture;
    const media = { image: input.image, gallery: input.gallery };
    expect(createExperienceSchema.parse(input)).toMatchObject(media);
    const edit = { _id: '60a000000000000000000001', ...media };
    expect(updateExperienceSchema.parse(edit)).toEqual(edit);
  }
);
