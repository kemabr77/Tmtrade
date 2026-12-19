'use client';

import React, { useState, useEffect } from 'react';
import { ArrowUp, ArrowDown, Wallet, ShieldCheck, LogOut, RefreshCw, DollarSign, Clock } from 'lucide-react';

const PAIRS = [
  { id: 'BTCUSDT', label: 'BTC / USDT' },
  { id: 'ETHUSDT', label: 'ETH / USDT' },
  { id: 'SOLUSDT', label: 'SOL / USDT' },
  { id: 'BNBUSDT', label: 'BNB / USDT' },
  { id: 'TRXUSDT', label: 'TRX / USDT' },
];

const DURATIONS = [
  { sec: 5, label: '5 Sn' },
  { sec: 15, label: '15 Sn' },
  { sec: 30, label: '30 Sn' },
  { sec: 60, label: '1 Dk' },
  { sec: 180, label: '3 Dk' },
  { sec: 300, label: '5 Dk' },
];

export default function TMTradeApp() {
  const [user, setUser] = useState<any>(null);
  const [settings, setSettings] = useState<any>({ payoutRate: 88, minDeposit: 10 });
  const [isRegister, setIsRegister] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [authError, setAuthError] = useState('');

  const [pair, setPair] = useState('BTCUSDT');
  const [account, setAccount] = useState<'DEMO' | 'REAL'>('DEMO');
  const [amount, setAmount] = useState(10);
  const [duration, setDuration] = useState(30);
  const [prices, setPrices] = useState<Record<string, number>>({});
  const [history, setHistory] = useState<number[]>([]);
  const [trades, setTrades] = useState<any[]>([]);

  const [modal, setModal] = useState<'NONE' | 'DEPOSIT' | 'WITHDRAW' | 'ADMIN'>('NONE');
  const [depositAmt, setDepositAmt] = useState(20);
  const [withdrawAmt, setWithdrawAmt] = useState(20);
  const [withdrawWallet, setWithdrawWallet] = useState('');
  const [loadingPay, setLoadingPay] = useState(false);

  const [adminData, setAdminData] = useState<any>({ users: [], withdrawals: [] });
  const [newPayout, setNewPayout] = useState(88);

  useEffect(() => {
    const fetchPrices = async () => {
      try {
        const res = await fetch('https://binance.com');
        const list = await res.json();
        const map: Record<string, number> = {};
        if (Array.isArray(list)) {
          list.forEach((item: any) => {
            if (PAIRS.some((p) => p.id === item.symbol)) map[item.symbol] = parseFloat(item.price);
          });
        }
        setPrices(map);
        if (map[pair]) {
          setHistory((prev) => [...prev.slice(-49), map[pair]]);
        }
      } catch {}
    };
    fetchPrices();
    const iv = setInterval(fetchPrices, 1500);
    return () => clearInterval(iv);
  }, [pair]);

  useEffect(() => {
    setHistory([]);
  }, [pair]);

  useEffect(() => {
    if (!user) return;
    const sync = async () => {
      const res = await fetch('/api/trade', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'SYNC', userId: user.id, currentPrices: prices }),
      });
      const data = await res.json();
      if (data.user) setUser(data.user);
      if (data.trades) setTrades(data.trades);
      if (data.settings) setSettings(data.settings);
    };
    const iv = setInterval(sync, 2000);
    return () => clearInterval(iv);
  }, [user, prices]);

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    const res = await fetch('/api/trade', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'AUTH', email, password, isRegister }),
    });
    const data = await res.json();
    if (data.error) return setAuthError(data.error);
    setUser(data.user);
    setSettings(data.settings);
  };

  const openTrade = async (direction: 'UP' | 'DOWN') => {
    const entryPrice = prices[pair];
    if (!entryPrice) return;
    const res = await fetch('/api/trade', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'OPEN_TRADE', userId: user.id, pair, direction, amount, durationSec: duration, entryPrice, account }),
    });
    const data = await res.json();
    if (data.error) alert(data.error);
  };

  const startDeposit = async () => {
    setLoadingPay(true);
    const res = await fetch('/api/payment', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId: user.id, amount: depositAmt }),
    });
    const data = await res.json();
    setLoadingPay(false);
    if (data.invoice_url) window.open(data.invoice_url, '_blank');
    else alert(data.error || 'Ödeme hatası');
  };

  const requestWithdraw = async () => {
    const res = await fetch('/api/trade', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'WITHDRAW', userId: user.id, amount: withdrawAmt, wallet: withdrawWallet }),
    });
    const data = await res.json();
    if (data.error) alert(data.error);
    else {
      alert('Çekim talebiniz alındı, yönetici onayından sonra gönderilecektir.');
      setModal('NONE');
    }
  };

  const openAdmin = async () => {
    setModal('ADMIN');
    const res = await fetch('/api/trade', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'ADMIN_DATA' }),
    });
    const data = await res.json();
    setAdminData(data);
    if (data.settings) setNewPayout(data.settings.payoutRate);
  };

  const updateAdmin = async (payload: any) => {
    await fetch('/api/trade', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'ADMIN_UPDATE', ...payload }),
    });
    openAdmin();
  };

  if (!user) {
    return (
      <div className="min-h-screen bg-[#0b0e14] text-white flex items-center justify-center p-4">
        <div className="w-full max-w-md bg-[#151a24] border border-gray-800 rounded-2xl p-6 shadow-2xl">
          <div className="flex items-center justify-center gap-2 mb-6">
            <div className="w-10 h-10 bg-emerald-500 rounded-xl flex items-center justify-center font-black text-xl text-black">TM</div>
            <h1 className="text-2xl font-bold tracking-wide">TMTrade</h1>
          </div>
          <form onSubmit={handleAuth} className="space-y-4">
            <input type="email" required placeholder="E-posta adresiniz" value={email} onChange={(e) => setEmail(e.target.value)} className="w-full bg-[#0b0e14] border border-gray-700 rounded-xl p-3 text-sm focus:border-emerald-500 outline-none" />
            <input type="password" required placeholder="Şifreniz" value={password} onChange={(e) => setPassword(e.target.value)} className="w-full bg-[#0b0e14] border border-gray-700 rounded-xl p-3 text-sm focus:border-emerald-500 outline-none" />
            {authError && <p className="text-red-400 text-xs">{authError}</p>}
            <button type="submit" className="w-full bg-emerald-500 hover:bg-emerald-400 text-black font-bold py-3 rounded-xl transition">
              {isRegister ? 'Hesap Oluştur' : 'Giriş Yap'}
            </button>
          </form>
          <button onClick={() => setIsRegister(!isRegister)} className="w-full text-center text-xs text-gray-400 mt-4 hover:text-white">
            {isRegister ? 'Zaten hesabınız var mı? Giriş Yapın' : 'Hesabınız yok mu? Ücretsiz Kayıt Olun'}
          </button>
        </div>
      </div>
    );
  }

  const currentPrice = prices[pair] || 0;
  const minP = Math.min(...(history.length ? history : [currentPrice]));
  const maxP = Math.max(...(history.length ? history : [currentPrice]));
  const range = maxP - minP || 1;
  const points = history
    .map((p, i) => {
      const x = (i / Math.max(history.length - 1, 1)) * 100;
      const y = 90 - ((p - minP) / range) * 80;
      return `${x},${y}`;
    })
    .join(' ');

  const openTrades = trades.filter((t) => t.status === 'OPEN');

  return (
    <div className="min-h-screen bg-[#0b0e14] text-white flex flex-col">
      <header className="bg-[#131722] border-b border-gray-800 px-4 py-3 flex items-center justify-between flex-wrap gap-2">
        <div className="flex items-center gap-3">
          <span className="font-black text-xl text-emerald-400">TMTrade</span>
          <select value={pair} onChange={(e) => setPair(e.target.value)} className="bg-[#1e2433] border border-gray-700 rounded-lg px-3 py-1.5 text-sm font-semibold">
            {PAIRS.map((p) => (
              <option key={p.id} value={p.id}>{p.label}</option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex bg-[#0b0e14] rounded-xl p-1 border border-gray-800">
            <button onClick={() => setAccount('DEMO')} className={`px-3 py-1 rounded-lg text-xs font-bold ${account === 'DEMO' ? 'bg-amber-500 text-black' : 'text-gray-400'}`}>
              Demo: ${user.demoBalance.toFixed(2)}
            </button>
            <button onClick={() => setAccount('REAL')} className={`px-3 py-1 rounded-lg text-xs font-bold ${account === 'REAL' ? 'bg-emerald-500 text-black' : 'text-gray-400'}`}>
              Gerçek: ${user.realBalance.toFixed(2)}
            </button>
          </div>

          <button onClick={() => setModal('DEPOSIT')} className="bg-emerald-500 hover:bg-emerald-400 text-black font-bold px-3 py-2 rounded-xl text-xs flex items-center gap-1">
            <Wallet size={15} /> Yatır
          </button>
          <button onClick={() => setModal('WITHDRAW')} className="bg-[#1e2433] hover:bg-gray-700 text-white font-semibold px-3 py-2 rounded-xl text-xs">
            Çek
          </button>
          {user.isAdmin && (
            <button onClick={openAdmin} className="bg-purple-600 hover:bg-purple-500 text-white font-bold px-3 py-2 rounded-xl text-xs flex items-center gap-1">
              <ShieldCheck size={15} /> Admin
            </button>
          )}
          <button onClick={() => setUser(null)} className="p-2 text-gray-400 hover:text-white"><LogOut size={16} /></button>
        </div>
      </header>

      <div className="flex-1 grid grid-cols-1 lg:grid-cols-4">
        <div className="lg:col-span-3 p-4 flex flex-col justify-between bg-[#0b0e14] relative">
          <div className="flex items-center justify-between mb-2">
            <div>
              <span className="text-xs text-gray-400">{pair} Anlık Fiyat</span>
              <div className="text-2xl font-mono font-bold text-emerald-400">${currentPrice.toLocaleString('en-US', { minimumFractionDigits: 2 })}</div>
            </div>
            <div className="text-right">
              <span className="text-xs text-gray-400">Kazanç Oranı</span>
              <div className="text-xl font-bold text-amber-400">%{settings.payoutRate}</div>
            </div>
          </div>

          <div className="flex-1 min-h-[260px] bg-[#111520] border border-gray-800/80 rounded-2xl p-4 relative overflow-hidden flex items-center justify-center">
            {history.length < 2 ? (
              <div className="flex items-center gap-2 text-gray-500 text-sm"><RefreshCw className="animate-spin" size={16} /> Canlı piyasa verisi yükleniyor...</div>
            ) : (
              <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="w-full h-full">
                <defs>
                  <linearGradient id="chartGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#10b981" stopOpacity="0.35" />
                    <stop offset="100%" stopColor="#10b981" stopOpacity="0" />
                  </linearGradient>
                </defs>
                <polygon fill="url(#chartGrad)" points={`0,100 ${points} 100,100`} />
                <polyline fill="none" stroke="#10b981" strokeWidth="0.8" points={points} />
              </svg>
            )}
          </div>

          <div className="mt-4 bg-[#131722] border border-gray-800 rounded-2xl p-3">
            <h3 className="text-xs font-bold text-gray-400 mb-2">SON İŞLEMLER ({openTrades.length} Açık)</h3>
            <div className="space-y-1.5 max-h-40 overflow-y-auto">
              {trades.length === 0 && <p className="text-xs text-gray-500">Henüz işlem açılmadı.</p>}
              {trades.map((t) => (
                <div key={t.id} className="flex items-center justify-between text-xs bg-[#0b0e14] px-3 py-2 rounded-lg">
                  <span className="font-bold">{t.pair} ({t.account})</span>
                  <span className={t.direction === 'UP' ? 'text-emerald-400 font-bold' : 'text-red-400 font-bold'}>
                    {t.direction === 'UP' ? '▲ YUKARI' : '▼ AŞAĞI'} ${t.amount}
                  </span>
                  <span className="font-mono text-gray-400">Giriş: ${t.entryPrice}</span>
                  <span className={`font-bold px-2 py-0.5 rounded ${t.status === 'WIN' ? 'bg-emerald-500/20 text-emerald-400' : t.status === 'LOSS' ? 'bg-red-500/20 text-red-400' : 'bg-amber-500/20 text-amber-400'}`}>
                    {t.status === 'OPEN' ? 'Sürüyor...' : t.status === 'WIN' ? `+$${(t.amount + (t.amount * t.payoutRate) / 100).toFixed(2)}` : `-$${t.amount}`}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="bg-[#131722] border-t lg:border-t-0 lg:border-l border-gray-800 p-4 flex flex-col justify-between gap-4">
          <div className="space-y-4">
            <div>
              <label className="text-xs text-gray-400 flex items-center gap-1 mb-1.5"><Clock size={13} /> Süre</label>
              <div className="grid grid-cols-3 gap-1.5">
                {DURATIONS.map((d) => (
                  <button key={d.sec} onClick={() => setDuration(d.sec)} className={`py-2 rounded-xl text-xs font-bold border ${duration === d.sec ? 'bg-emerald-500/20 border-emerald-500 text-emerald-400' : 'bg-[#0b0e14] border-gray-800 text-gray-300'}`}>
                    {d.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="text-xs text-gray-400 flex items-center gap-1 mb-1.5"><DollarSign size={13} /> Yatırım Tutarı ($)</label>
              <input type="number" min={1} value={amount} onChange={(e) => setAmount(Number(e.target.value))} className="w-full bg-[#0b0e14] border border-gray-700 rounded-xl p-3 text-lg font-bold text-center outline-none focus:border-emerald-500" />
              <div className="grid grid-cols-4 gap-1.5 mt-2">
                {[5, 10, 50, 100].map((v) => (
                  <button key={v} onClick={() => setAmount(v)} className="bg-[#1e2433] hover:bg-gray-700 py-1.5 rounded-lg text-xs font-bold">${v}</button>
                ))}
              </div>
            </div>

            <div className="bg-[#0b0e14] border border-gray-800 rounded-xl p-3 text-center">
              <div className="text-xs text-gray-400">Tahmini Ödeme (%{settings.payoutRate})</div>
              <div className="text-xl font-black text-emerald-400">${(amount + (amount * settings.payoutRate) / 100).toFixed(2)}</div>
            </div>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-1 gap-3">
            <button onClick={() => openTrade('UP')} className="bg-emerald-500 hover:bg-emerald-400 active:scale-95 text-black font-black py-4 rounded-2xl text-lg flex items-center justify-center gap-2 shadow-lg shadow-emerald-500/20 transition">
              <ArrowUp size={24} strokeWidth={3} /> YUKARI
            </button>
            <button onClick={() => openTrade('DOWN')} className="bg-red-500 hover:bg-red-400 active:scale-95 text-white font-black py-4 rounded-2xl text-lg flex items-center justify-center gap-2 shadow-lg shadow-red-500/20 transition">
              <ArrowDown size={24} strokeWidth={3} /> AŞAĞI
            </button>
          </div>
        </div>
      </div>

      {modal === 'DEPOSIT' && (
        <div className="fixed inset-0 bg-black/80 flex items-center justify-center p-4 z-50">
          <div className="bg-[#151a24] border border-gray-700 rounded-2xl p-6 w-full max-w-sm space-y-4">
            <h2 className="text-lg font-bold">Kripto ile Bakiye Yükle (USDT)</h2>
            <p className="text-xs text-gray-400">NOWPayments güvencesiyle USDT (TRC20) yatırın, onaylandığında bakiyeniz otomatik eklenir.</p>
            <input type="number" min={10} value={depositAmt} onChange={(e) => setDepositAmt(Number(e.target.value))} className="w-full bg-[#0b0e14] border border-gray-700 rounded-xl p-3 text-center text-xl font-bold" />
            <button disabled={loadingPay} onClick={startDeposit} className="w-full bg-emerald-500 text-black font-bold py-3 rounded-xl">
              {loadingPay ? 'Ödeme Sayfası Açılıyor...' : 'Ödemeye Geç'}
            </button>
            <button onClick={() => setModal('NONE')} className="w-full text-xs text-gray-400 py-1">İptal</button>
          </div>
        </div>
      )}

      {modal === 'WITHDRAW' && (
        <div className="fixed inset-0 bg-black/80 flex items-center justify-center p-4 z-50">
          <div className="bg-[#151a24] border border-gray-700 rounded-2xl p-6 w-full max-w-sm space-y-4">
            <h2 className="text-lg font-bold">Para Çekme Talebi</h2>
            <input type="number" min={10} value={withdrawAmt} onChange={(e) => setWithdrawAmt(Number(e.target.value))} placeholder="Tutar ($)" className="w-full bg-[#0b0e14] border border-gray-700 rounded-xl p-3 text-sm" />
            <input type="text" value={withdrawWallet} onChange={(e) => setWithdrawWallet(e.target.value)} placeholder="USDT (TRC20) Cüzdan Adresiniz" className="w-full bg-[#0b0e14] border border-gray-700 rounded-xl p-3 text-sm" />
            <button onClick={requestWithdraw} className="w-full bg-emerald-500 text-black font-bold py-3 rounded-xl">Çekim Talebi Gönder</button>
            <button onClick={() => setModal('NONE')} className="w-full text-xs text-gray-400 py-1">İptal</button>
          </div>
        </div>
      )}

      {modal === 'ADMIN' && (
        <div className="fixed inset-0 bg-black/85 flex items-center justify-center p-4 z-50 overflow-y-auto">
          <div className="bg-[#151a24] border border-purple-500/40 rounded-2xl p-6 w-full max-w-2xl space-y-5 my-8">
            <div className="flex justify-between items-center">
              <h2 className="text-lg font-bold text-purple-400">TMTrade Yönetici Paneli</h2>
              <button onClick={() => setModal('NONE')} className="text-gray-400 text-sm">Kapat ✕</button>
            </div>

            <div className="bg-[#0b0e14] p-4 rounded-xl flex items-center justify-between gap-3">
              <div>
                <div className="text-sm font-bold">Kazanç Oranı (Payout %)</div>
                <div className="text-xs text-gray-400">Tüm kullanıcıların kazanç yüzdesi</div>
              </div>
              <div className="flex gap-2">
                <input type="number" value={newPayout} onChange={(e) => setNewPayout(Number(e.target.value))} className="w-20 bg-[#151a24] border border-gray-700 rounded-lg p-2 text-center font-bold" />
                <button onClick={() => updateAdmin({ payoutRate: newPayout })} className="bg-purple-600 px-4 py-2 rounded-lg text-xs font-bold">Kaydet</button>
              </div>
            </div>

            <div>
              <h3 className="text-xs font-bold text-gray-400 mb-2">PARA ÇEKME TALEPLERİ</h3>
              <div className="space-y-2 max-h-40 overflow-y-auto">
                {adminData.withdrawals?.map((w: any) => (
                  <div key={w.id} className="bg-[#0b0e14] p-3 rounded-xl flex items-center justify-between text-xs">
                    <div>
                      <div className="font-bold">{w.user?.email} — ${w.amount}</div>
                      <div className="text-gray-400 font-mono">{w.wallet}</div>
                    </div>
                    {w.status === 'PENDING' ? (
                      <div className="flex gap-1">
                        <button onClick={() => updateAdmin({ txId: w.id, txStatus: 'COMPLETED' })} className="bg-emerald-500 text-black font-bold px-2.5 py-1 rounded">Onayla</button>
                        <button onClick={() => updateAdmin({ txId: w.id, txStatus: 'REJECTED' })} className="bg-red-500 text-white font-bold px-2.5 py-1 rounded">Reddet</button>
                      </div>
                    ) : (
                      <span className="text-gray-400 font-bold">{w.status}</span>
                    )}
                  </div>
                ))}
              </div>
            </div>

            <div>
              <h3 className="text-xs font-bold text-gray-400 mb-2">KULLANICILAR ({adminData.users?.length || 0})</h3>
              <div className="space-y-1.5 max-h-40 overflow-y-auto">
                {adminData.users?.map((u: any) => (
                  <div key={u.id} className="bg-[#0b0e14] px-3 py-2 rounded-lg flex items-center justify-between text-xs">
                    <span>{u.email} {u.isAdmin ? '(Admin)' : ''}</span>
                    <div className="flex items-center gap-2">
                      <span className="text-emerald-400 font-bold">${u.realBalance.toFixed(2)}</span>
                      <button onClick={() => updateAdmin({ targetUserId: u.id, addBalance: 50 })} className="bg-gray-800 px-2 py-0.5 rounded hover:bg-gray-700">+$50 Ekle</button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
