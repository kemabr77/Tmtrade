import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import bcrypt from 'bcryptjs';

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { action } = body;

    // 1. KAYIT / GİRİŞ
    if (action === 'AUTH') {
      const { email, password, isRegister } = body;
      if (!email || !password) return NextResponse.json({ error: 'Bilgiler eksik' }, { status: 400 });

      let user = await prisma.user.findUnique({ where: { email } });
      if (isRegister) {
        if (user) return NextResponse.json({ error: 'Bu e-posta zaten kayıtlı' }, { status: 400 });
        const hashedPassword = await bcrypt.hash(password, 10);
        const userCount = await prisma.user.count();
        user = await prisma.user.create({
          data: { email, password: hashedPassword, isAdmin: userCount === 0 }, // İlk kayıt olan otomatik Admin olur
        });
      } else {
        if (!user || !(await bcrypt.compare(password, user.password))) {
          return NextResponse.json({ error: 'E-posta veya şifre hatalı' }, { status: 401 });
        }
      }
      const settings = await prisma.settings.upsert({
        where: { id: 1 },
        update: {},
        create: { id: 1, payoutRate: 88, minDeposit: 10 },
      });
      return NextResponse.json({ user: { id: user.id, email: user.email, realBalance: user.realBalance, demoBalance: user.demoBalance, isAdmin: user.isAdmin }, settings });
    }

    // 2. KULLANICI BİLGİSİ & AÇIK İŞLEMLERİ SONUÇLANDIRMA
    if (action === 'SYNC') {
      const { userId, currentPrices } = body;
      const now = new Date();
      const openTrades = await prisma.trade.findMany({ where: { userId, status: 'OPEN', expiresAt: { lte: now } } });

      for (const t of openTrades) {
        const closePrice = currentPrices[t.pair] || t.entryPrice;
        const isWin = t.direction === 'UP' ? closePrice > t.entryPrice : closePrice < t.entryPrice;
        const profit = isWin ? t.amount + (t.amount * t.payoutRate) / 100 : 0;

        await prisma.trade.update({
          where: { id: t.id },
          data: { status: isWin ? 'WIN' : 'LOSS', closePrice },
        });

        if (isWin) {
          await prisma.user.update({
            where: { id: userId },
            data: t.account === 'REAL' ? { realBalance: { increment: profit } } : { demoBalance: { increment: profit } },
          });
        }
      }

      const user = await prisma.user.findUnique({ where: { id: userId } });
      const trades = await prisma.trade.findMany({ where: { userId }, orderBy: { createdAt: 'desc' }, take: 15 });
      const settings = await prisma.settings.findUnique({ where: { id: 1 } });
      return NextResponse.json({ user, trades, settings });
    }

    // 3. YENİ İŞLEM AÇMA (YUKARI / AŞAĞI)
    if (action === 'OPEN_TRADE') {
      const { userId, pair, direction, amount, durationSec, entryPrice, account } = body;
      const user = await prisma.user.findUnique({ where: { id: userId } });
      const settings = await prisma.settings.findUnique({ where: { id: 1 } });
      if (!user || amount <= 0) return NextResponse.json({ error: 'Geçersiz işlem' }, { status: 400 });

      const currentBal = account === 'REAL' ? user.realBalance : user.demoBalance;
      if (currentBal < amount) return NextResponse.json({ error: 'Yetersiz bakiye' }, { status: 400 });

      await prisma.user.update({
        where: { id: userId },
        data: account === 'REAL' ? { realBalance: { decrement: amount } } : { demoBalance: { decrement: amount } },
      });

      const trade = await prisma.trade.create({
        data: {
          userId,
          pair,
          direction,
          amount,
          payoutRate: settings?.payoutRate || 88,
          entryPrice,
          account,
          expiresAt: new Date(Date.now() + durationSec * 1000),
        },
      });
      return NextResponse.json({ trade });
    }

    // 4. PARA ÇEKME TALEBİ
    if (action === 'WITHDRAW') {
      const { userId, amount, wallet } = body;
      const user = await prisma.user.findUnique({ where: { id: userId } });
      if (!user || user.realBalance < amount || amount < 10) {
        return NextResponse.json({ error: 'Minimum çekim $10 ve bakiyeniz yeterli olmalı' }, { status: 400 });
      }
      await prisma.user.update({ where: { id: userId }, data: { realBalance: { decrement: amount } } });
      await prisma.transaction.create({ data: { userId, type: 'WITHDRAW', amount, wallet, status: 'PENDING' } });
      return NextResponse.json({ ok: true });
    }

    // 5. YÖNETİCİ PANELİ İŞLEMLERİ
    if (action === 'ADMIN_DATA') {
      const users = await prisma.user.findMany({ orderBy: { createdAt: 'desc' } });
      const withdrawals = await prisma.transaction.findMany({ where: { type: 'WITHDRAW' }, include: { user: true }, orderBy: { createdAt: 'desc' } });
      const settings = await prisma.settings.findUnique({ where: { id: 1 } });
      return NextResponse.json({ users, withdrawals, settings });
    }

    if (action === 'ADMIN_UPDATE') {
      const { payoutRate, txId, txStatus, targetUserId, addBalance } = body;
      if (payoutRate) {
        await prisma.settings.update({ where: { id: 1 }, data: { payoutRate: Number(payoutRate) } });
      }
      if (txId && txStatus) {
        const tx = await prisma.transaction.update({ where: { id: txId }, data: { status: txStatus } });
        if (txStatus === 'REJECTED') {
          await prisma.user.update({ where: { id: tx.userId }, data: { realBalance: { increment: tx.amount } } });
        }
      }
      if (targetUserId && addBalance) {
        await prisma.user.update({ where: { id: targetUserId }, data: { realBalance: { increment: Number(addBalance) } } });
      }
      return NextResponse.json({ ok: true });
    }

    return NextResponse.json({ error: 'Bilinmeyen işlem' }, { status: 400 });
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
