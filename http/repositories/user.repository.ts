"server only";

import { and, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import {
  collaboratorRates,
  emailVerifications,
  organizationMembers,
  organizations,
  userRoles,
  users,
} from "@/db/schema";
import type { Role } from "@/http/models/user.model";

export const findUserByEmail = async (email: string) => {
  const normalizedEmail = email.trim().toLowerCase();

  const [user] = await db
    .select()
    .from(users)
    .where(sql`lower(${users.email}) = ${normalizedEmail}`)
    .limit(1);

  return user ?? null;
};

export const findUserById = async (id: string) => {
  const [user] = await db.select().from(users).where(eq(users.id, id)).limit(1);

  return user ?? null;
};

const _hasUserRole = async (
  userId: string,
  organizationId: string,
  role: Role,
) => {
  const [record] = await db
    .select({ userId: userRoles.userId })
    .from(userRoles)
    .where(
      and(
        eq(userRoles.userId, userId),
        eq(userRoles.organizationId, organizationId),
        eq(userRoles.role, role),
      ),
    )
    .limit(1);

  return !!record;
};

const _getAllUsersWithRoles = async () => {
  const allUsers = await db.query.users.findMany({
    with: {
      roles: true,
    },
    orderBy: (users, { desc }) => [desc(users.createdAt)],
  });

  return allUsers;
};

const _deleteUser = async (id: string) => {
  return db.transaction(async (tx) => {
    await tx.delete(userRoles).where(eq(userRoles.userId, id));
    await tx.delete(users).where(eq(users.id, id));
  });
};

const _updateUserRole = async (
  userId: string,
  organizationId: string,
  role: Role,
) => {
  await db.transaction(async (tx) => {
    await tx
      .delete(userRoles)
      .where(
        and(
          eq(userRoles.userId, userId),
          eq(userRoles.organizationId, organizationId),
        ),
      );
    await tx.insert(userRoles).values({ userId, role, organizationId });
  });
};

export const updateUser = async (
  id: string,
  data: {
    name?: string;
    email?: string;
    avatar?: string | null;
    phoneNumber?: string | null;
    phoneOwnerName?: string | null;
  },
) => {
  const normalizedData =
    data.email === undefined
      ? data
      : { ...data, email: data.email.trim().toLowerCase() };

  return db.transaction(async (tx) => {
    if (normalizedData.email !== undefined) {
      const [current] = await tx
        .select({ email: users.email })
        .from(users)
        .where(eq(users.id, id))
        .limit(1);

      if (
        current &&
        current.email.trim().toLowerCase() !== normalizedData.email
      ) {
        await tx
          .delete(emailVerifications)
          .where(eq(emailVerifications.userId, id));

        const [user] = await tx
          .update(users)
          .set({ ...normalizedData, emailVerified: null })
          .where(eq(users.id, id))
          .returning();

        return user;
      }
    }

    const [user] = await tx
      .update(users)
      .set(normalizedData)
      .where(eq(users.id, id))
      .returning();

    return user;
  });
};

export const updateUserLastSeen = async (userId: string) => {
  const [user] = await db
    .update(users)
    .set({ lastSeenAt: new Date() })
    .where(eq(users.id, userId))
    .returning({ lastSeenAt: users.lastSeenAt });

  return user?.lastSeenAt ?? null;
};

export const getOrganizationMembersWithLastSeen = async (
  organizationId: string,
) => {
  return db
    .select({
      id: users.id,
      name: users.name,
      email: users.email,
      avatar: users.avatar,
      role: organizationMembers.role,
      lastSeenAt: users.lastSeenAt,
    })
    .from(organizationMembers)
    .innerJoin(users, eq(organizationMembers.userId, users.id))
    .where(eq(organizationMembers.organizationId, organizationId));
};

const _getOrganizations = async (userId: string) => {
  const membership = await db
    .select()
    .from(organizationMembers)
    .innerJoin(
      organizations,
      eq(organizationMembers.organizationId, organizations.id),
    )
    .where(eq(organizationMembers.userId, userId));

  return membership.map((m) => m.organizations);
};

export const findOrganizationMember = async (
  organizationId: string,
  userId: string,
) => {
  const [member] = await db
    .select()
    .from(organizationMembers)
    .where(
      and(
        eq(organizationMembers.organizationId, organizationId),
        eq(organizationMembers.userId, userId),
      ),
    )
    .limit(1);

  return member ?? null;
};

export const getCollaboratorRate = async (
  userId: string,
  organizationId: string,
) => {
  const [rate] = await db
    .select()
    .from(collaboratorRates)
    .where(
      and(
        eq(collaboratorRates.userId, userId),
        eq(collaboratorRates.organizationId, organizationId),
      ),
    )
    .limit(1);

  return rate ?? null;
};

export const upsertCollaboratorRate = async (
  userId: string,
  organizationId: string,
  rates: {
    rateXs: string;
    rateS: string;
    rateM: string;
    rateL: string;
    rateXl: string;
    dailyRate: string;
  },
) => {
  const [existingRate] = await db
    .select()
    .from(collaboratorRates)
    .where(
      and(
        eq(collaboratorRates.userId, userId),
        eq(collaboratorRates.organizationId, organizationId),
      ),
    )
    .limit(1);

  if (existingRate) {
    const [updatedRate] = await db
      .update(collaboratorRates)
      .set({
        rateXs: rates.rateXs,
        rateS: rates.rateS,
        rateM: rates.rateM,
        rateL: rates.rateL,
        rateXl: rates.rateXl,
        dailyRate: rates.dailyRate,
        updatedAt: new Date(),
      })
      .where(
        and(
          eq(collaboratorRates.userId, userId),
          eq(collaboratorRates.organizationId, organizationId),
        ),
      )
      .returning();
    return updatedRate;
  } else {
    const [newRate] = await db
      .insert(collaboratorRates)
      .values({
        userId,
        organizationId,
        rateXs: rates.rateXs,
        rateS: rates.rateS,
        rateM: rates.rateM,
        rateL: rates.rateL,
        rateXl: rates.rateXl,
        dailyRate: rates.dailyRate,
      })
      .returning();
    return newRate;
  }
};

export const findUserByIdentifier = async (identifier: string) => {
  const normalizedIdentifier = identifier.trim();

  if (!normalizedIdentifier) {
    return null;
  }

  // 1. Identifier de type email
  if (normalizedIdentifier.includes("@")) {
    const [user] = await db
      .select()
      .from(users)
      .where(sql`LOWER(${users.email}) = ${normalizedIdentifier.toLowerCase()}`)
      .limit(2);

    return user ?? null;
  }

  // 2. Identifier de type numéro de téléphone
  const digits = normalizedIdentifier.replace(/\D/g, "");

  // Convertit 261XXXXXXXXX en 0XXXXXXXXX.
  const normalizedPhone = digits.startsWith("261")
    ? `0${digits.slice(3)}`
    : digits;

  if (/^0\d{9}$/.test(normalizedPhone)) {
    const storedPhoneDigits = sql`
      regexp_replace(COALESCE(${users.phoneNumber}, ''), '[^0-9]', '', 'g')
    `;

    const storedPhoneNormalized = sql`
      CASE
        WHEN ${storedPhoneDigits} LIKE '261%'
        THEN '0' || substring(${storedPhoneDigits} FROM 4)
        ELSE ${storedPhoneDigits}
      END
    `;

    const matchedUsers = await db
      .select()
      .from(users)
      .where(sql`${storedPhoneNormalized} = ${normalizedPhone}`)
      .limit(2);

    return matchedUsers.length === 1 ? matchedUsers[0] : null;
  }

  // 3. Identifier de type nom
  const matchedUsers = await db
    .select()
    .from(users)
    .where(sql`LOWER(${users.name}) = ${normalizedIdentifier.toLowerCase()}`)
    .limit(2);

  return matchedUsers.length === 1 ? matchedUsers[0] : null;
};
