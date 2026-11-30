import mongoose from 'mongoose';
import { createClerkClient } from '@clerk/backend';
import {
  Booking,
  Cabin,
  Dining,
  Experience,
  Settings,
  DiningReservation,
  ExperienceBooking,
  buildDemoBookings,
  StaffAccess,
} from '@lodgeflow/database';
import {
  cabinData,
  diningData,
  experienceData,
  settingsData,
} from './data/seed-data';
import connectDB from './mongodb';
import {
  prepareDemoCatalog,
  type ExistingSeedRecord,
} from './demo-catalog-identity';

export async function seedDatabase() {
  if (!process.env.CLERK_SECRET_KEY)
    throw new Error('CLERK_SECRET_KEY is not defined');
  const clerk = createClerkClient({ secretKey: process.env.CLERK_SECRET_KEY });
  const customers: string[] = [];
  for (let offset = 0; ; offset += 100) {
    const response = await clerk.users.getUserList({ limit: 100, offset });
    customers.push(...response.data.map(user => user.id));
    if (response.data.length < 100) break;
  }
  // Staff accounts are not guests. Keep demo reservations attached only to
  // real, resolvable Clerk identities that are not assigned staff access.
  await connectDB();
  const staff = await StaffAccess.distinct('userId');
  const staffIds = new Set(staff);
  const guestIds = Array.from(new Set(customers)).filter(
    id => !staffIds.has(id)
  );
  if (!guestIds.length) {
    throw new Error('No non-staff Clerk guests available for demo seeding');
  }
  return replaceDemoData(guestIds);
}

export async function replaceDemoData(customers: string[]) {
  if (!customers.length) {
    throw new Error('Demo seeding requires at least one Clerk guest');
  }
  await connectDB();
  // Collections and indexes must be ready before starting a transaction.
  await Promise.all([
    Settings.init(),
    Cabin.init(),
    Dining.init(),
    Experience.init(),
    Booking.init(),
    DiningReservation.init(),
    ExperienceBooking.init(),
  ]);
  const session = await mongoose.startSession();
  try {
    const result = await session.withTransaction(async () => {
      // Read and resolve identities again on every transaction retry. Operations
      // sharing a session remain sequential; no stale ID map crosses retries.
      const fields = '_id name createdAt __v +seedKey +reservationVersion';
      const oldCabins = await Cabin.find()
        .select(fields)
        .session(session)
        .lean<ExistingSeedRecord[]>();
      const oldDining = await Dining.find()
        .select(fields)
        .session(session)
        .lean<ExistingSeedRecord[]>();
      const oldExperiences = await Experience.find()
        .select(fields)
        .session(session)
        .lean<ExistingSeedRecord[]>();
      const settings = new Settings(settingsData);
      const cabins = prepareDemoCatalog(cabinData, oldCabins).map(
        input => new Cabin(input)
      );
      const dining = prepareDemoCatalog(
        diningData,
        oldDining.map(row => ({
          ...row,
          reservationVersion: row.reservationVersion ?? 0,
        }))
      ).map(input => new Dining(input));
      const experiences = prepareDemoCatalog(
        experienceData,
        oldExperiences.map(row => ({
          ...row,
          reservationVersion: row.reservationVersion ?? 0,
        }))
      ).map(input => new Experience(input));
      const resetAt = new Date();
      for (const doc of [...cabins, ...dining, ...experiences]) {
        doc.set('createdAt', doc.get('createdAt') ?? resetAt);
        doc.set('updatedAt', resetAt);
        doc.set('__v', doc.get('__v') ?? 0);
      }
      const bookings = buildDemoBookings(cabins, settings, customers).map(
        input => new Booking(input)
      );
      // Validate every replacement before deleting anything. A later write
      // failure rolls back both the new seed keys and the entire data reset.
      for (const doc of [
        settings,
        ...cabins,
        ...dining,
        ...experiences,
        ...bookings,
      ]) {
        await doc.validate();
      }
      for (const model of [
        Booking,
        DiningReservation,
        ExperienceBooking,
        Cabin,
        Dining,
        Experience,
        Settings,
      ]) {
        await model.collection.deleteMany({}, { session });
      }
      await Settings.create([settings.toObject()], { session });
      // These documents already have cast defaults, timestamps and validation.
      // A normal insertMany resets __v to zero; lean preserves retained versions.
      await Cabin.insertMany(
        cabins.map(doc => doc.toObject({ virtuals: false })),
        { session, lean: true }
      );
      await Dining.insertMany(
        dining.map(doc => doc.toObject({ virtuals: false })),
        { session, lean: true }
      );
      await Experience.insertMany(
        experiences.map(doc => doc.toObject({ virtuals: false })),
        { session, lean: true }
      );
      if (bookings.length)
        await Booking.insertMany(
          bookings.map(doc => doc.toObject()),
          { session }
        );
      return {
        cabins: cabins.length,
        dining: dining.length,
        experiences: experiences.length,
        settings: 1,
        bookings: bookings.length,
        clerkUsers: customers.length,
      };
    });
    if (!result) throw new Error('Demo reset did not commit');
    return result;
  } finally {
    await session.endSession();
  }
}
