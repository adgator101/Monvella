import { Injectable } from '@nestjs/common';
import { hashArgon2id, verifyArgon2id } from './argon2.helper.js';

@Injectable()
export class PasswordService {
  hashPassword(password: string): Promise<string> {
    return hashArgon2id(password);
  }

  verifyPassword(password: string, storedHash: string): Promise<boolean> {
    return verifyArgon2id(password, storedHash);
  }
}
