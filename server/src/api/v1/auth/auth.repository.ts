import { Injectable } from '@nestjs/common';
import { and, eq, gt } from 'drizzle-orm';

import { users } from '../../../database/schemas/users.schema';
import { userSessions } from '../../../database/schemas/user-sessions.schema';
import { DatabaseService } from '../../../services/database/database.service';

import type { NewUser, User } from '../../../database/schemas/users.schema';
import type { UserSession } from '../../../database/schemas/user-sessions.schema';

@Injectable()
export class AuthRepository {
  constructor(private readonly databaseService: DatabaseService) {}

  async findUserByEmail(email: string): Promise<User | null> {
    const [user] = await this.databaseService.instance
      .select()
      .from(users)
      .where(eq(users.email, email))
      .limit(1);

    return user ?? null;
  }

  async createUser(user: NewUser): Promise<User | null> {
    const [createdUser] = await this.databaseService.instance
      .insert(users)
      .values(user)
      .onConflictDoNothing({ target: users.email })
      .returning();

    return createdUser ?? null;
  }

  async createSession(params: {
    userId: string;
    tokenHash: string;
    expiresAt: Date;
  }): Promise<UserSession> {
    const [session] = await this.databaseService.instance
      .insert(userSessions)
      .values(params)
      .returning();

    return session;
  }

  async findUserByActiveSessionTokenHash(
    tokenHash: string,
  ): Promise<User | null> {
    const [result] = await this.databaseService.instance
      .select({ user: users })
      .from(userSessions)
      .innerJoin(users, eq(userSessions.userId, users.id))
      .where(
        and(
          eq(userSessions.tokenHash, tokenHash),
          gt(userSessions.expiresAt, new Date()),
        ),
      )
      .limit(1);

    return result?.user ?? null;
  }

  async deleteSessionByTokenHash(tokenHash: string): Promise<void> {
    await this.databaseService.instance
      .delete(userSessions)
      .where(eq(userSessions.tokenHash, tokenHash));
  }
}
