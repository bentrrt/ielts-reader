import { Router } from 'express';
import type { Request, Response, NextFunction } from 'express';
import bcrypt from 'bcrypt';
import { db } from '../config/db';
import { signToken } from '../lib/jwt';

const router = Router();
const SALT_ROUNDS = 12;

/**
 * POST /api/auth/register
 * Student self-registration only. Admins are seeded directly, no route.
 */
router.post('/register', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { name, email, password } = req.body;

    if (!name || !email || !password) {
      return res.status(400).json({ error: 'ValidationError', message: 'name, email, and password are required.' });
    }
    if (typeof password !== 'string' || password.length < 8) {
      return res.status(400).json({ error: 'ValidationError', message: 'Password must be at least 8 characters.' });
    }

    const existing = await db.students.findUnique({ where: { email } });
    if (existing) {
      return res.status(409).json({ error: 'Conflict', message: 'An account with this email already exists.' });
    }

    const password_hash = await bcrypt.hash(password, SALT_ROUNDS);
    const student = await db.students.create({
      data: { name, email, password_hash },
    });

    const token = signToken({ sub: student.student_id, role: 'student' });
    res.status(201).json({ token, user: { id: student.student_id, name: student.name, role: 'student' } });
  } catch (error) {
    next(error);
  }
});

/**
 * POST /api/auth/login
 * Shared endpoint for both roles. Checks students first, then admins.
 */
router.post('/login', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ error: 'ValidationError', message: 'email and password are required.' });
    }

    const student = await db.students.findUnique({ where: { email } });
    if (student) {
      const valid = await bcrypt.compare(password, student.password_hash);
      if (!valid) return res.status(401).json({ error: 'Unauthorized', message: 'Invalid credentials.' });

      const token = signToken({ sub: student.student_id, role: 'student' });
      return res.status(200).json({ token, user: { id: student.student_id, name: student.name, role: 'student' } });
    }

    const admin = await db.admins.findUnique({ where: { email } });
    if (admin) {
      const valid = await bcrypt.compare(password, admin.password_hash);
      if (!valid) return res.status(401).json({ error: 'Unauthorized', message: 'Invalid credentials.' });

      const token = signToken({ sub: admin.admin_id, role: 'admin' });
      return res.status(200).json({ token, user: { id: admin.admin_id, name: admin.name, role: 'admin' } });
    }

    return res.status(401).json({ error: 'Unauthorized', message: 'Invalid credentials.' });
  } catch (error) {
    next(error);
  }
});

export default router;