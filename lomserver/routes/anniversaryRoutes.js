import { Router } from 'express';
import bcrypt from 'bcryptjs';
import rateLimit, { ipKeyGenerator } from 'express-rate-limit';
import { randomInt } from 'node:crypto';
import { z } from 'zod';
import prisma from '../dao/prismaClient.js';
import asyncHandler from '../middleware/asyncHandler.js';
import { authMiddleware } from '../middleware/authMiddleware.js';
import validate from '../middleware/validate.js';
import { getClientIp } from '../utils/clientIp.js';

const router = Router();
const handle = async (req, res, next) => {
  res.set('Cache-Control', 'no-store');
  const user = await prisma.user.findUnique({
    where: { id: req.user.id },
    select: { id: true, is_admin: true },
  });
  if (!user) return res.status(401).json({ message: '请重新登录主站' });
  req.anniversaryMember = user;
  next();
};
const member = [authMiddleware, asyncHandler(handle)];
const admin = [
  ...member,
  (req, res, next) =>
    req.anniversaryMember.is_admin ? next() : res.status(403).json({ message: '需要主站管理员权限' }),
];
const claimLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 15,
  keyGenerator: (req) => ipKeyGenerator(getClientIp(req) || 'unknown'),
  standardHeaders: true,
  legacyHeaders: false,
});
const text = (length) => z.string().trim().min(1).max(length);
const integer = z.number().int().min(0).max(100000000);
const activity = z.object({
  name: text(200),
  start_time: text(40).refine((v) => Number.isFinite(Date.parse(v))),
  end_time: text(40).refine((v) => Number.isFinite(Date.parse(v))),
  description: text(5000),
  image: z.string().regex(/^(?:[0-9]+\.png)?$/).optional(),
}).refine((data) => Date.parse(data.end_time) >= Date.parse(data.start_time));
const participant = { id: true, username: true, nickname: true, score: true, enable: true, userId: true };
const participantsChanged = new Set();
export function onLeaderboardChange(listener) {
  participantsChanged.add(listener);
  return () => participantsChanged.delete(listener);
}
function notifyLeaderboard() {
  for (const listener of participantsChanged) listener();
}
export function getLeaderboard() {
  return prisma.anniversaryParticipant.findMany({
    where: { username: { not: 'admin' } },
    select: { username: true, nickname: true, score: true },
    orderBy: [{ score: 'desc' }, { id: 'asc' }],
  });
}

router.get('/leaderboard', asyncHandler(async (_req, res) => res.json(await getLeaderboard())));
router.get('/milestones', asyncHandler(async (_req, res) => {
  res.json(await prisma.anniversaryMilestone.findMany({ orderBy: { target: 'asc' } }));
}));
router.get('/announcements', asyncHandler(async (_req, res) => {
  res.json(await prisma.anniversaryAnnouncement.findMany({ orderBy: { created_at: 'desc' }, take: 10 }));
}));
router.post('/announcements', admin, validate(z.object({ content: text(5000) })), asyncHandler(async (req, res) => {
  const result = await prisma.anniversaryAnnouncement.create({ data: req.body });
  res.status(201).json({ id: result.id });
}));

router.get('/activities', asyncHandler(async (_req, res) => {
  res.json(await prisma.anniversaryActivity.findMany({ orderBy: { id: 'asc' } }));
}));
router.post('/activities', admin, validate(activity), asyncHandler(async (req, res) => {
  res.status(201).json(await prisma.anniversaryActivity.create({ data: req.body }));
}));
router.param('id', (req, res, next, id) => {
  const value = Number(id);
  if (!/^\d+$/.test(id) || !Number.isInteger(value) || value < 1 || value > 2147483647) {
    return res.status(400).json({ message: '无效编号' });
  }
  req.anniversaryId = value;
  next();
});
router.put('/activities/:id', admin, validate(activity), asyncHandler(async (req, res) => {
  const result = await prisma.anniversaryActivity.updateMany({
    where: { id: req.anniversaryId }, data: req.body,
  });
  res.status(result.count ? 200 : 404).json({ message: result.count ? '活动已更新' : '活动不存在' });
}));
router.delete('/activities/:id', admin, asyncHandler(async (req, res) => {
  const result = await prisma.anniversaryActivity.deleteMany({ where: { id: req.anniversaryId } });
  res.sendStatus(result.count ? 204 : 404);
}));

router.get('/user', member, asyncHandler(async (req, res) => {
  const profile = await prisma.anniversaryParticipant.findUnique({
    where: { userId: req.anniversaryMember.id }, select: participant,
  });
  res.json(profile);
}));
router.post('/claim', claimLimiter, member, validate(z.object({
  username: text(100), password: z.string().min(1).max(100),
})), asyncHandler(async (req, res) => {
  const userId = req.anniversaryMember.id;
  const existing = await prisma.anniversaryParticipant.findUnique({ where: { userId }, select: { id: true } });
  const legacy = await prisma.anniversaryParticipant.findUnique({
    where: { username: req.body.username },
    select: { id: true, userId: true, legacyPassword: true },
  });
  if (existing && existing.id === legacy?.id) return res.json({ linked: true });
  if (existing || !legacy || legacy.userId || !legacy.legacyPassword ||
      !await bcrypt.compare(req.body.password, legacy.legacyPassword)) {
    return res.status(422).json({ message: '周年账号或密码不正确，或账号已绑定' });
  }
  try {
    const result = await prisma.anniversaryParticipant.updateMany({
      where: { id: legacy.id, userId: null, legacyPassword: legacy.legacyPassword },
      data: { userId, legacyPassword: null, legacyNeedsReset: false },
    });
    if (!result.count) return res.status(409).json({ message: '周年账号已绑定' });
    res.json({ linked: true });
  } catch (error) {
    if (error.code === 'P2002') return res.status(409).json({ message: '主站账号已绑定周年档案' });
    throw error;
  }
}));

router.post('/lottery', member, asyncHandler(async (req, res) => {
  const userId = req.anniversaryMember.id;
  const scoreChange = randomInt(6);
  const result = await prisma.$transaction(async (tx) => {
    const update = await tx.anniversaryParticipant.updateMany({
      where: { userId, enable: { gt: 0 } },
      data: { score: { increment: scoreChange }, enable: { decrement: 1 } },
    });
    if (!update.count) return null;
    const row = await tx.anniversaryParticipant.findUniqueOrThrow({ where: { userId } });
    await tx.anniversaryPrize.create({ data: { participantId: row.id, score_change: scoreChange } });
    return { scoreChange, remaining: row.enable };
  });
  if (!result) return res.status(400).json({ message: '没有可用的抽奖次数' });
  notifyLeaderboard();
  res.json(result);
}));

router.get('/users', admin, asyncHandler(async (_req, res) => {
  res.json(await prisma.anniversaryParticipant.findMany({ select: participant, orderBy: { id: 'asc' } }));
}));
router.post('/users', admin, validate(z.object({ username: text(50), enable: integer })), asyncHandler(async (req, res) => {
  const user = await prisma.user.findUnique({ where: { username: req.body.username } });
  if (!user) return res.status(404).json({ message: '请先在主站创建此账号' });
  try {
    const row = await prisma.anniversaryParticipant.create({
      data: { userId: user.id, username: user.username, enable: req.body.enable },
      select: participant,
    });
    notifyLeaderboard();
    res.status(201).json(row);
  } catch (error) {
    if (error.code === 'P2002') return res.status(409).json({ message: '账号已有周年档案，请先核对绑定' });
    throw error;
  }
}));
router.put('/users/:id', admin, validate(z.object({
  username: text(100), score: integer, enable: integer,
})), asyncHandler(async (req, res) => {
  try {
    const result = await prisma.anniversaryParticipant.updateMany({
      where: { id: req.anniversaryId }, data: req.body,
    });
    if (!result.count) return res.sendStatus(404);
    notifyLeaderboard();
    res.json({ message: '周年档案已更新' });
  } catch (error) {
    if (error.code === 'P2002') return res.status(409).json({ message: '周年昵称已占用' });
    throw error;
  }
}));
router.delete('/users/:id', admin, asyncHandler(async (req, res) => {
  const result = await prisma.anniversaryParticipant.deleteMany({ where: { id: req.anniversaryId } });
  if (result.count) notifyLeaderboard();
  res.sendStatus(result.count ? 204 : 404);
}));

export default router;
