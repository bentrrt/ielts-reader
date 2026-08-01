import 'dotenv/config';
import express from 'express';
import type { Express, Request, Response, NextFunction } from 'express';
import { db } from './config/db';
import passagesRouter from './routes/passage.route';  
import authRouter from './routes/auth.routes'
import questionTypesRouter from './routes/question-type.route';
import questionsRouter from './routes/question.route';
import attemptsRouter from './routes/attempt.route';
import hintsRouter from './routes/hint.route';
const app:Express = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());

app.get('/health', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    await db.$queryRaw`SELECT 1`;
    res.status(200).json({
      status: 'ok',
      timestamp: new Date().toISOString(),
      database: 'connected',
    });
  } catch (error) {
    next(error);
  }
});

// Mount feature routes BEFORE the error handler
app.use('/api/auth', authRouter);
app.use('/api/passages', passagesRouter);
app.use('/api/question-types', questionTypesRouter);
app.use('/api/questions', questionsRouter);
app.use('/api/attempts', attemptsRouter);
app.use('/', hintsRouter);

// Error-handling middleware must be LAST — after all routes
app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
  console.error('Unhandled Application Error:', err);
  res.status(500).json({
    error: 'InternalServerError',
    message: process.env.NODE_ENV === 'development' ? err.message : 'An unexpected error occurred.',
  });
});

const server = app.listen(PORT, () => {
  console.log(`IELTS Backend Server running on http://localhost:${PORT}`);
});