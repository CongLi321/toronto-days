export type Opening = 'A' | 'B' | 'C' | 'mixed' | 'control';
export function opening(value: string | null): Opening {
  return value === 'A' || value === 'B' || value === 'C' || value === 'mixed' ? value : 'control';
}
export function forecast(day: number, event: string | null) {
  return { rain: ['rain','typhoon','longzhou'].includes(event || ''), rush: day % 3 !== 1 };
}
export function settleTea(stock: number, price: number, careful: boolean, covered: boolean, returning: boolean, weather: ReturnType<typeof forecast>) {
  const footfall = covered ? (weather.rain ? 10 : 6) : (weather.rain ? 3 : weather.rush ? 13 : 8);
  const demand = Math.max(1, footfall + Number(returning) * 2 - (price === 12 ? 3 : 0));
  const sold = Math.min(stock, demand, careful ? 7 : 12);
  const cost = stock * 4 + (covered ? 8 : 12);
  return { sold, cost, revenue: sold * price, net: sold * price - cost, leftover: stock - sold, footfall, returning: careful && sold > 0 };
}

