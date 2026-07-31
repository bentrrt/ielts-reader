import jwt from 'jsonwebtoken';
import 'dotenv/config'; // loads environment variables

const JWT_SECRET = process.env.JWT_SECRET!;
if (!JWT_SECRET) {
  throw new Error('JWT_SECRET is not defined in environment variables');
}

export type JwtRole = 'student' | 'admin';

export interface JwtPayload {
  sub: string;
  role: JwtRole;
}

export function signToken(payload: JwtPayload): string {
  return jwt.sign(payload, JWT_SECRET, { expiresIn: '7d' });
}

export function verifyToken(token: string) : JwtPayload{
  return jwt.verify(token, JWT_SECRET) as JwtPayload;
}