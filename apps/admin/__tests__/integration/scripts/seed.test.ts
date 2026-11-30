jest.mock('@lodgeflow/database/mongodb', () =>
  jest.fn().mockResolvedValue(undefined)
);
import { replaceDemoData } from '@/lib/seed-database';
import { Types, type Model } from 'mongoose';
import { cabinData, diningData, experienceData } from '@/lib/data/seed-data';
import type { ExistingSeedRecord } from '@/lib/demo-catalog-identity';
import {
  Booking,
  Cabin,
  Dining,
  DiningReservation,
  Experience,
  ExperienceBooking,
  Settings,
} from '@lodgeflow/database';

const diningReader: Model<ExistingSeedRecord> = Dining;
const experienceReader: Model<ExistingSeedRecord> = Experience;
const identityFields = '_id name createdAt __v +seedKey +reservationVersion';
async function catalogState() {
  return {
    cabins: await Cabin.find()
      .select(identityFields)
      .sort({ seedKey: 1 })
      .lean<ExistingSeedRecord[]>(),
    dining: await diningReader
      .find()
      .select(identityFields)
      .sort({ seedKey: 1 })
      .lean<ExistingSeedRecord[]>(),
    experiences: await experienceReader
      .find()
      .select(identityFields)
      .sort({ seedKey: 1 })
      .lean<ExistingSeedRecord[]>(),
  };
}
function identities(state: Awaited<ReturnType<typeof catalogState>>) {
  return Object.fromEntries(
    Object.entries(state).map(([kind, rows]) => [
      kind,
      rows.map(row => [row.seedKey, row._id.toHexString()]),
    ])
  );
}

describe('transactional demo reset', () => {
  it('adopts existing public IDs, then keeps them across resets and staff edits', async () => {
    const createdAt = new Date('2026-01-01T00:00:00Z');
    const cabinId = new Types.ObjectId('507f1f77bcf86cd799439011');
    const diningId = new Types.ObjectId('507f1f77bcf86cd799439012');
    const experienceId = new Types.ObjectId('507f1f77bcf86cd799439013');
    await Cabin.create({
      ...cabinData[0],
      seedKey: undefined,
      _id: cabinId,
      createdAt,
    });
    await Dining.create({
      ...diningData[0],
      seedKey: undefined,
      _id: diningId,
      createdAt,
      reservationVersion: 12,
    });
    await Experience.create({
      ...experienceData[0],
      seedKey: undefined,
      _id: experienceId,
      createdAt,
      reservationVersion: 15,
    });
    // create/save initialize __v to zero even if supplied on a new document.
    await Cabin.updateOne({ _id: cabinId }, { $set: { __v: 4 } });
    await Dining.updateOne({ _id: diningId }, { $set: { __v: 7 } });
    await Experience.updateOne({ _id: experienceId }, { $set: { __v: 9 } });
    const original = await catalogState();
    expect(original.cabins[0].__v).toBe(4);
    expect(original.dining[0].__v).toBe(7);
    expect(original.experiences[0].__v).toBe(9);

    await replaceDemoData(['demo-customer']);
    const first = await catalogState();
    expect(
      first.cabins.find(row => row.seedKey === cabinData[0].seedKey)
    ).toMatchObject({
      _id: cabinId,
      createdAt,
      __v: 5,
    });
    expect(
      first.dining.find(row => row.seedKey === diningData[0].seedKey)
    ).toMatchObject({
      _id: diningId,
      createdAt,
      __v: 8,
      reservationVersion: 13,
    });
    expect(
      first.experiences.find(row => row.seedKey === experienceData[0].seedKey)
    ).toMatchObject({
      _id: experienceId,
      createdAt,
      __v: 10,
      reservationVersion: 16,
    });
    const bookingIds = await Booking.distinct('_id');
    await Cabin.findByIdAndUpdate(cabinId, {
      name: 'Edited cabin name',
      price: 300,
    });
    await Dining.findByIdAndUpdate(diningId, { name: 'Edited dining name' });
    await Experience.findByIdAndUpdate(experienceId, {
      name: 'Edited experience name',
    });

    await replaceDemoData(['demo-customer']);
    const second = await catalogState();
    expect(identities(second)).toEqual(identities(first));
    expect(second.cabins.find(row => row._id.equals(cabinId))).toMatchObject({
      name: cabinData[0].name,
      createdAt,
      __v: 6,
    });
    expect(
      second.dining.find(row => row._id.equals(diningId))?.reservationVersion
    ).toBe(14);
    expect(
      second.experiences.find(row => row._id.equals(experienceId))
        ?.reservationVersion
    ).toBe(17);
    expect(await Booking.countDocuments({ _id: { $in: bookingIds } })).toBe(0);
    expect(
      await Booking.countDocuments({
        cabin: { $nin: second.cabins.map(row => row._id) },
      })
    ).toBe(0);

    // Seed bookkeeping stays out of ordinary catalog reads and cannot be edited.
    expect(await Cabin.findById(cabinId).lean()).not.toHaveProperty('seedKey');
    expect(await Dining.findById(diningId).lean()).not.toHaveProperty(
      'seedKey'
    );
    expect(await Experience.findById(experienceId).lean()).not.toHaveProperty(
      'seedKey'
    );
    await Cabin.updateOne(
      { _id: cabinId },
      { $set: { seedKey: 'changed-key' } }
    );
    expect((await Cabin.findById(cabinId).select('+seedKey'))?.seedKey).toBe(
      cabinData[0].seedKey
    );
  });

  it('aborts ambiguous legacy adoption before changing any collection', async () => {
    await Cabin.create({ ...cabinData[0], seedKey: undefined });
    await Cabin.create({ ...cabinData[0], seedKey: undefined });
    const setting = await Settings.create({
      propertyName: 'Keep this setting',
    });
    const before = await catalogState();
    await expect(replaceDemoData(['demo-customer'])).rejects.toThrow(
      'Ambiguous legacy seed name'
    );
    expect(await catalogState()).toEqual(before);
    expect(String((await Settings.findOne())?._id)).toBe(String(setting._id));
    expect(await Booking.countDocuments()).toBe(0);
  });

  it('rolls back adopted IDs and seed keys after a later insert failure', async () => {
    await Cabin.create({ ...cabinData[0], seedKey: undefined });
    await Dining.create({ ...diningData[0], seedKey: undefined });
    const before = await catalogState();
    const failure = jest
      .spyOn(Experience, 'insertMany')
      .mockRejectedValueOnce(new Error('Late catalog write failure'));
    try {
      await expect(replaceDemoData(['demo-customer'])).rejects.toThrow(
        'Late catalog write failure'
      );
      expect(await catalogState()).toEqual(before);
      expect(await Booking.countDocuments()).toBe(0);
    } finally {
      failure.mockRestore();
    }
  });

  it.each([false, true])(
    'keeps one coherent catalog after competing resets (preseeded: %s)',
    async preseeded => {
      if (preseeded) await replaceDemoData(['demo-customer']);
      const before = preseeded ? identities(await catalogState()) : undefined;
      const results = await Promise.allSettled([
        replaceDemoData(['demo-customer']),
        replaceDemoData(['demo-customer']),
      ]);
      expect(results.some(result => result.status === 'fulfilled')).toBe(true);
      for (const result of results) {
        if (result.status === 'rejected') {
          // A uniqueness/write conflict may safely reject a competing first reset.
          const failure: unknown = result.reason;
          if (
            typeof failure !== 'object' ||
            failure === null ||
            !('code' in failure)
          ) {
            throw new Error('Unexpected competing reset failure');
          }
          expect([11000, 112, 251]).toContain(failure.code);
        }
      }
      const state = await catalogState();
      expect(state.cabins).toHaveLength(cabinData.length);
      expect(state.dining).toHaveLength(diningData.length);
      expect(state.experiences).toHaveLength(experienceData.length);
      if (before) expect(identities(state)).toEqual(before);
      for (const rows of Object.values(state)) {
        expect(new Set(rows.map(row => row.seedKey)).size).toBe(rows.length);
        expect(rows.every(row => typeof row.seedKey === 'string')).toBe(true);
      }
      expect(await Settings.countDocuments()).toBe(1);
      expect(await Booking.countDocuments()).toBe(500);
      expect(
        await Booking.countDocuments({
          cabin: { $nin: state.cabins.map(row => row._id) },
        })
      ).toBe(0);
    },
    60000
  );

  it('replaces reservations and related catalogs with valid receipts and references', async () => {
    await DiningReservation.collection.insertOne({
      customer: 'obsolete',
      dining: 'obsolete',
    });
    await ExperienceBooking.collection.insertOne({
      customer: 'obsolete',
      experience: 'obsolete',
    });
    const result = await replaceDemoData(['demo-customer']);
    expect(result.bookings).toBe(500);
    expect(await Booking.countDocuments()).toBe(500);
    expect(await DiningReservation.countDocuments()).toBe(0);
    expect(await ExperienceBooking.countDocuments()).toBe(0);
    const cabins = await Cabin.find().distinct('_id');
    expect(await Booking.countDocuments({ cabin: { $nin: cabins } })).toBe(0);
    const unpaid = await Booking.findOne({
      isPaid: false,
      status: { $ne: 'cancelled' },
    });
    expect(unpaid!.remainingAmount).toBe(
      unpaid!.totalPrice - unpaid!.amountPaid
    );
  });

  it('rolls back deletions when inserting the replacement data fails', async () => {
    const original = await Settings.create({
      propertyName: 'Keep this setting',
    });
    const failure = jest
      .spyOn(Dining, 'insertMany')
      .mockRejectedValueOnce(new Error('Simulated write failure'));
    try {
      await expect(replaceDemoData(['demo-customer'])).rejects.toThrow(
        'Simulated write failure'
      );
      expect(String((await Settings.findOne())?._id)).toBe(
        String(original._id)
      );
      expect(await Cabin.countDocuments()).toBe(0);
      expect(await Booking.countDocuments()).toBe(0);
    } finally {
      failure.mockRestore();
    }
  });
});
