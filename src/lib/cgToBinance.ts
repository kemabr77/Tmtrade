export const cgToBinanceMap: Record<string, string> = {
  bitcoin: 'BTCUSDT',
  ethereum: 'ETHUSDT',
  solana: 'SOLUSDT',
  binancecoin: 'BNBUSDT',
  ripple: 'XRPUSDT',
  cardano: 'ADAUSDT',
  dogecoin: 'DOGEUSDT',
  tron: 'TRXUSDT',
};

export function cgToBinance(id: string): string {
  return cgToBinanceMap[id.toLowerCase()] || `${id.toUpperCase()}USDT`;
}

export default cgToBinance;
