// Valor del dólar en pesos chilenos, derivado de las tasas del real que guarda el agente exchange-rates:
// 1 BRL = a CLP y 1 BRL = b USD → 1 USD = a / b CLP. Sin campos nuevos: sale de la misma tabla ExchangeRate.
interface RateRow { moneda: string; valorPorBRL: number; fechaActualizacion: string }

export function usdInClp(rows: RateRow[]): { clp: number; fecha: string } | null {
  const latest = (code: string) =>
    rows.filter((r) => r.moneda === code && r.valorPorBRL > 0).sort((a, b) => b.fechaActualizacion.localeCompare(a.fechaActualizacion))[0];
  const clp = latest("CLP");
  const usd = latest("USD");
  if (!clp || !usd) return null;
  return { clp: clp.valorPorBRL / usd.valorPorBRL, fecha: clp.fechaActualizacion };
}
