import {
  ConflictException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import {
  createHash,
  randomBytes,
  scrypt as scryptCallback,
  timingSafeEqual,
} from 'node:crypto';
import { promisify } from 'node:util';

import { AuthRepository } from './auth.repository';

import type { LoginDto } from './dto/login.dto';
import type { RegisterDto } from './dto/register.dto';
import type {
  ApiSuccessResponse,
  AuthResponse,
  AuthUserResponse,
} from '../../../types/auth-response.types';
import type { User } from '../../../database/schemas/users.schema';

const scrypt = promisify(scryptCallback);
const passwordKeyLength = 64;
const sessionTokenBytes = 32;
const sessionTtlMilliseconds = 1000 * 60 * 60 * 24 * 7;

@Injectable()
export class AuthService {
  constructor(private readonly authRepository: AuthRepository) {}

  async register(
    payload: RegisterDto,
  ): Promise<ApiSuccessResponse<AuthResponse>> {
    const passwordHash = await this.hashPassword(payload.password);
    const createdUser = await this.authRepository.createUser({
      name: payload.name,
      email: payload.email,
      passwordHash,
    });

    if (!createdUser) {
      throw new ConflictException({
        success: false,
        message: 'Email is already registered',
        data: null,
      });
    }

    const token = await this.createSessionToken(createdUser.id);

    return {
      success: true,
      message: 'Registration successful',
      data: {
        user: this.toAuthUser(createdUser),
        token,
      },
    };
  }

  async login(payload: LoginDto): Promise<ApiSuccessResponse<AuthResponse>> {
    const user = await this.authRepository.findUserByEmail(payload.email);

    if (!user) {
      throw new UnauthorizedException({
        success: false,
        message: 'Invalid email or password',
        data: null,
      });
    }

    const isPasswordValid = await this.verifyPassword(
      payload.password,
      user.passwordHash,
    );

    if (!isPasswordValid) {
      throw new UnauthorizedException({
        success: false,
        message: 'Invalid email or password',
        data: null,
      });
    }

    const token = await this.createSessionToken(user.id);

    return {
      success: true,
      message: 'Login successful',
      data: {
        user: this.toAuthUser(user),
        token,
      },
    };
  }

  async logout(token: string): Promise<ApiSuccessResponse<null>> {
    const tokenHash = this.hashToken(token);

    await this.authRepository.deleteSessionByTokenHash(tokenHash);

    return {
      success: true,
      message: 'Logout successful',
      data: null,
    };
  }

  async validateSessionToken(token: string): Promise<AuthUserResponse | null> {
    const tokenHash = this.hashToken(token);
    const user =
      await this.authRepository.findUserByActiveSessionTokenHash(tokenHash);

    if (!user) {
      return null;
    }

    return this.toAuthUser(user);
  }

  private async createSessionToken(userId: string): Promise<{
    accessToken: string;
    expiresAt: string;
  }> {
    const accessToken = randomBytes(sessionTokenBytes).toString('base64url');
    const tokenHash = this.hashToken(accessToken);
    const expiresAt = new Date(Date.now() + sessionTtlMilliseconds);

    await this.authRepository.createSession({
      userId,
      tokenHash,
      expiresAt,
    });

    return {
      accessToken,
      expiresAt: expiresAt.toISOString(),
    };
  }

  private async hashPassword(password: string): Promise<string> {
    const salt = randomBytes(16).toString('base64url');
    const key = (await scrypt(password, salt, passwordKeyLength)) as Buffer;

    return `scrypt:${salt}:${key.toString('base64url')}`;
  }

  private async verifyPassword(
    password: string,
    storedHash: string,
  ): Promise<boolean> {
    const [algorithm, salt, hash] = storedHash.split(':');

    if (algorithm !== 'scrypt' || !salt || !hash) {
      return false;
    }

    const key = (await scrypt(password, salt, passwordKeyLength)) as Buffer;
    const storedKey = Buffer.from(hash, 'base64url');

    if (key.length !== storedKey.length) {
      return false;
    }

    return timingSafeEqual(key, storedKey);
  }

  private hashToken(token: string): string {
    return createHash('sha256').update(token).digest('hex');
  }

  private toAuthUser(user: User): AuthUserResponse {
    return {
      id: user.id,
      name: user.name,
      email: user.email,
      isEmailVerified: user.isEmailVerified,
      createdAt: user.createdAt.toISOString(),
    };
  }
}
