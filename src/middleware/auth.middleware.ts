import type { Request, Response, NextFunction} from 'express';
import { verifyToken, type JwtRole } from '../lib/jwt';


declare global{
  namespace Express {
    interface Request {
      user?: { id : string; role: 'student' | 'admin'}
    }
}
}

export function requireAuth (req: Request, res: Response, next: NextFunction) {
  const header = req.headers.authorization;
  if (!header?.startsWith('Bearer ')) {
    return res.status(401).json({
      error: 'Unauthorized',
      message: 'Missing bearer token.' 
    });}

    try{
      const payload = verifyToken(header.slice(7));
      req.user = { id: payload.sub, role: payload.role };
      next();
    } catch {
      return res.status(401).json({ error: 'Unauthorized' , message: 'Invalid or expired token.' });
    }
}

export function requireRole(role: JwtRole){
  return (req: Request, res: Response, next: NextFunction) => {
    if (req.user?.role !== role) {
      return res.status(403).json({ error:'Forbidden', message:`Requires ${role} role.` });
    }
    next();
  };}