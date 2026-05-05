import { ConflictException, UnauthorizedException } from '@nestjs/common';
import { createHash } from 'node:crypto';

import { AuthRepository } from './auth.repository';
import { AuthService } from './auth.service';

import type { NewUser, User } from '../../../database/schemas/users.schema';
import type { UserSession } from '../../../database/schemas/user-sessions.schema';

type CreateSessionInput = {
  userId: string;
  tokenHash: string;
  expiresAt: Date;
};

type FindUserByEmailMock = (email: string) => Promise<User | null>;
type CreateUserMock = (user: NewUser) => Promise<User | null>;
type CreateSessionMock = (input: CreateSessionInput) => Promise<UserSession>;
type FindUserByActiveSessionTokenHashMock = (
  tokenHash: string,
) => Promise<User | null>;
type DeleteSessionByTokenHashMock = (tokenHash: string) => Promise<void>;

type MockedAuthRepository = {
  findUserByEmail: jest.MockedFunction<FindUserByEmailMock>;
  createUser: jest.MockedFunction<CreateUserMock>;
  createSession: jest.MockedFunction<CreateSessionMock>;
  findUserByActiveSessionTokenHash: jest.MockedFunction<FindUserByActiveSessionTokenHashMock>;
  deleteSessionByTokenHash: jest.MockedFunction<DeleteSessionByTokenHashMock>;
};

function createUserFixture(overrides: Partial<User> = {}): User {
  const now = new Date('2026-05-04T10:00:00.000Z');

  return {
    id: '710b175f-9660-4c40-b9d8-b2a9c7b57623',
    name: 'Test User',
    email: 'test@example.com',
    passwordHash: 'scrypt:salt:hash',
    isEmailVerified: false,
    createdAt: now,
    updatedAt: now,
    ...overrides,
  };
}

function createSessionFixture(
  overrides: Partial<UserSession> = {},
): UserSession {
  const now = new Date('2026-05-04T10:00:00.000Z');

  return {
    id: '414dd66f-2517-4a24-8be7-13ef26d7caa1',
    userId: '710b175f-9660-4c40-b9d8-b2a9c7b57623',
    tokenHash: 'session-token-hash',
    expiresAt: new Date('2026-05-11T10:00:00.000Z'),
    createdAt: now,
    ...overrides,
  };
}

describe('AuthService', () => {
  let authRepository: MockedAuthRepository;
  let authService: AuthService;

  beforeEach(() => {
    authRepository = {
      findUserByEmail: jest.fn<FindUserByEmailMock>(),
      createUser: jest.fn<CreateUserMock>(),
      createSession: jest.fn<CreateSessionMock>((input: CreateSessionInput) =>
        Promise.resolve(
          createSessionFixture({
            userId: input.userId,
            tokenHash: input.tokenHash,
            expiresAt: input.expiresAt,
          }),
        ),
      ),
      findUserByActiveSessionTokenHash:
        jest.fn<FindUserByActiveSessionTokenHashMock>(),
      deleteSessionByTokenHash: jest.fn<DeleteSessionByTokenHashMock>(),
    };
    authService = new AuthService(authRepository as unknown as AuthRepository);
  });

  it('registers a user with a hashed password and creates a session', async () => {
    authRepository.createUser.mockImplementation((user) =>
      Promise.resolve(
        createUserFixture({
          name: user.name,
          email: user.email,
          passwordHash: user.passwordHash,
        }),
      ),
    );

    const response = await authService.register({
      name: 'Test User',
      email: 'TEST@EXAMPLE.COM',
      password: 'Password1',
    });

    const [createdUser] = authRepository.createUser.mock.calls[0];

    expect(createdUser.passwordHash).toMatch(/^scrypt:/);
    expect(createdUser.passwordHash).not.toBe('Password1');
    expect(authRepository.createSession).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: response.data.user.id,
      }),
    );
    expect(response).toMatchObject({
      success: true,
      message: 'Registration successful',
      data: {
        user: {
          email: 'TEST@EXAMPLE.COM',
        },
      },
    });
    expect(response.data.token.accessToken.length).toBeGreaterThan(20);
  });

  it('rejects duplicate registrations', async () => {
    authRepository.createUser.mockResolvedValue(null);

    await expect(
      authService.register({
        name: 'Test User',
        email: 'test@example.com',
        password: 'Password1',
      }),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('logs in a user with valid credentials', async () => {
    authRepository.createUser.mockImplementation((user) =>
      Promise.resolve(
        createUserFixture({
          name: user.name,
          email: user.email,
          passwordHash: user.passwordHash,
        }),
      ),
    );
    const registeredUser = await authService.register({
      name: 'Test User',
      email: 'test@example.com',
      password: 'Password1',
    });
    const [createdUser] = authRepository.createUser.mock.calls[0];

    authRepository.findUserByEmail.mockResolvedValue(
      createUserFixture({
        id: registeredUser.data.user.id,
        email: 'test@example.com',
        passwordHash: createdUser.passwordHash,
      }),
    );

    const response = await authService.login({
      email: 'test@example.com',
      password: 'Password1',
    });

    expect(response.success).toBe(true);
    expect(response.message).toBe('Login successful');
    expect(response.data.user.email).toBe('test@example.com');
    expect(response.data.token.accessToken.length).toBeGreaterThan(20);
  });

  it('rejects invalid credentials', async () => {
    authRepository.findUserByEmail.mockResolvedValue(createUserFixture());

    await expect(
      authService.login({
        email: 'test@example.com',
        password: 'wrong-password',
      }),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('logs out by deleting the hashed session token', async () => {
    const accessToken = 'active-session-token';
    const tokenHash = createHash('sha256').update(accessToken).digest('hex');

    const response = await authService.logout(accessToken);

    expect(authRepository.deleteSessionByTokenHash).toHaveBeenCalledWith(
      tokenHash,
    );
    expect(response).toEqual({
      success: true,
      message: 'Logout successful',
      data: null,
    });
  });
});
