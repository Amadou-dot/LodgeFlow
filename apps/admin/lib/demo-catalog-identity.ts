import type { Types } from 'mongoose';

export interface ExistingSeedRecord {
  _id: Types.ObjectId;
  name: string;
  seedKey?: string | null;
  createdAt?: Date;
  __v?: number;
  reservationVersion?: number;
}

interface SeedIdentity {
  seedKey: string;
  legacyName: string;
  name: string;
}

type PreparedSeed<T> = Omit<T, 'legacyName'> & {
  _id?: Types.ObjectId;
  createdAt?: Date;
  __v?: number;
  reservationVersion?: number;
};

/** Resolve identities without changing either the fixtures or stored rows. */
export function prepareDemoCatalog<T extends SeedIdentity>(
  fixtures: readonly T[],
  existing: readonly ExistingSeedRecord[]
): PreparedSeed<T>[] {
  const keys = new Set<string>();
  const legacyNames = new Set<string>();
  for (const fixture of fixtures) {
    if (!fixture.seedKey || keys.has(fixture.seedKey)) {
      throw new Error(
        `Duplicate seed key or empty identity: ${fixture.seedKey}`
      );
    }
    if (!fixture.legacyName || legacyNames.has(fixture.legacyName)) {
      throw new Error(
        `Duplicate legacy seed name or empty name: ${fixture.legacyName}`
      );
    }
    keys.add(fixture.seedKey);
    legacyNames.add(fixture.legacyName);
  }

  const keyed = new Map<string, ExistingSeedRecord>();
  const legacy = new Map<string, ExistingSeedRecord[]>();
  for (const row of existing) {
    if (row.seedKey != null) {
      if (keyed.has(row.seedKey)) {
        throw new Error(`Duplicate stored seed key: ${row.seedKey}`);
      }
      keyed.set(row.seedKey, row);
    } else {
      const matches = legacy.get(row.name) ?? [];
      matches.push(row);
      legacy.set(row.name, matches);
    }
  }

  const claimed = new Set<string>();
  const resolved = fixtures.map(fixture => {
    let match = keyed.get(fixture.seedKey);
    if (!match) {
      const candidates = legacy.get(fixture.legacyName) ?? [];
      if (candidates.length > 1) {
        throw new Error(`Ambiguous legacy seed name: ${fixture.legacyName}`);
      }
      match = candidates[0];
    }
    if (match) {
      const id = match._id.toHexString();
      if (claimed.has(id)) throw new Error(`Seed ID assigned twice: ${id}`);
      claimed.add(id);
    }
    return { fixture, match };
  });

  // A renamed, unkeyed legacy record cannot safely be matched to a missing
  // fixture. Require an explicit adoption decision instead of retiring its URL.
  if (
    resolved.some(({ match }) => !match) &&
    existing.some(
      row => row.seedKey == null && !claimed.has(row._id.toHexString())
    )
  ) {
    throw new Error(
      'Unidentified legacy catalog records; resolve seed identity before resetting'
    );
  }

  return resolved.map(({ fixture, match }) => {
    const { legacyName: _legacyName, ...data } = fixture;
    if (!match) return data;
    return {
      ...data,
      _id: match._id,
      createdAt: match.createdAt,
      __v: (match.__v ?? 0) + 1,
      ...(match.reservationVersion === undefined
        ? {}
        : { reservationVersion: match.reservationVersion + 1 }),
    };
  });
}
