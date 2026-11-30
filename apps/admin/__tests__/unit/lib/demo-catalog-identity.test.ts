import { Types } from 'mongoose';
import {
  prepareDemoCatalog,
  type ExistingSeedRecord,
} from '@/lib/demo-catalog-identity';

const pine = {
  seedKey: 'cabin.pine-valley',
  legacyName: 'Pine Valley Cabin',
  name: 'Pine Valley Cabin',
  price: 250,
};
const lake = {
  seedKey: 'cabin.lakeside',
  legacyName: 'Lakeside Haven',
  name: 'Lakeside Haven',
  price: 350,
};
const pineId = new Types.ObjectId('507f1f77bcf86cd799439011');
const lakeId = new Types.ObjectId('507f1f77bcf86cd799439012');

function stored(
  overrides: Partial<ExistingSeedRecord> = {}
): ExistingSeedRecord {
  return {
    _id: pineId,
    name: pine.legacyName,
    createdAt: new Date('2026-01-01T00:00:00Z'),
    __v: 4,
    ...overrides,
  };
}

describe('public demo catalog identity', () => {
  it('adopts an existing legacy ID and keeps creation time while advancing its version', () => {
    const original = stored();
    const [result] = prepareDemoCatalog([pine], [original]);
    expect(result).toMatchObject({
      seedKey: pine.seedKey,
      name: pine.name,
      price: pine.price,
      _id: pineId,
      createdAt: original.createdAt,
      __v: 5,
    });
    expect(result).not.toHaveProperty('legacyName');
    expect(result).not.toHaveProperty('updatedAt');
    expect(original.__v).toBe(4);
    expect(original.seedKey).toBeUndefined();
  });

  it('prefers a stored key over a matching legacy display name', () => {
    const keyed = stored({ seedKey: pine.seedKey, name: 'Staff-edited name' });
    const other = stored({ _id: lakeId });
    expect(prepareDemoCatalog([pine], [other, keyed])[0]?._id).toEqual(pineId);
  });

  it('keeps identity when the seed display name changes', () => {
    const result = prepareDemoCatalog(
      [{ ...pine, name: 'Pine Valley Retreat' }],
      [stored({ seedKey: pine.seedKey })]
    );
    expect(result[0]).toMatchObject({
      _id: pineId,
      name: 'Pine Valley Retreat',
    });
  });

  it('keeps IDs attached to keys when fixtures and stored rows are reordered', () => {
    const rows = [
      stored({ seedKey: pine.seedKey }),
      stored({ _id: lakeId, seedKey: lake.seedKey, name: lake.name }),
    ];
    const result = prepareDemoCatalog([lake, pine], rows.reverse());
    expect(result.map(row => [row.seedKey, row._id])).toEqual([
      [lake.seedKey, lakeId],
      [pine.seedKey, pineId],
    ]);
  });

  it('lets Mongoose allocate an ID for a genuinely new item', () => {
    const [result] = prepareDemoCatalog([pine], []);
    expect(result).toMatchObject({ seedKey: pine.seedKey, name: pine.name });
    expect(result).not.toHaveProperty('_id');
    expect(result).not.toHaveProperty('legacyName');
  });

  it('does not take an ID already assigned to another seed key', () => {
    const [result] = prepareDemoCatalog(
      [pine],
      [stored({ seedKey: 'cabin.retired-offering' })]
    );
    expect(result).not.toHaveProperty('_id');
  });

  it('advances the hidden capacity version on retained dining/experience rows', () => {
    const [result] = prepareDemoCatalog(
      [pine],
      [stored({ seedKey: pine.seedKey, reservationVersion: 12 })]
    );
    expect(result.reservationVersion).toBe(13);
  });

  it('does not add a reservation version to a model without one', () => {
    expect(prepareDemoCatalog([pine], [stored()])[0]).not.toHaveProperty(
      'reservationVersion'
    );
  });

  it('rejects duplicate fixture keys before assigning records', () => {
    expect(() =>
      prepareDemoCatalog([pine, { ...lake, seedKey: pine.seedKey }], [])
    ).toThrow('Duplicate seed key');
  });

  it('rejects duplicate stored keys instead of taking the first record', () => {
    expect(() =>
      prepareDemoCatalog(
        [pine],
        [
          stored({ seedKey: pine.seedKey }),
          stored({ _id: lakeId, seedKey: pine.seedKey }),
        ]
      )
    ).toThrow('Duplicate stored seed key');
  });

  it('rejects ambiguous legacy names instead of choosing an arbitrary ID', () => {
    expect(() =>
      prepareDemoCatalog([pine], [stored(), stored({ _id: lakeId })])
    ).toThrow('Ambiguous legacy seed name');
  });

  it('rejects two fixture identities with the same legacy name', () => {
    expect(() =>
      prepareDemoCatalog([pine, { ...lake, legacyName: pine.legacyName }], [])
    ).toThrow('Duplicate legacy seed name');
  });

  it('refuses to replace an unidentified legacy item with a new identity', () => {
    expect(() =>
      prepareDemoCatalog([pine], [stored({ name: 'Unknown edited name' })])
    ).toThrow('Unidentified legacy catalog records');
  });
});
