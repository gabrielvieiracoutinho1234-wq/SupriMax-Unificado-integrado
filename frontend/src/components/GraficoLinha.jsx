// Evolução temporal (Recharts). Opcional: faixa de confiança (min/max) para previsões.
import { Area, CartesianGrid, ComposedChart, Legend, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { formatar, moedaCurta, numero, data as fData } from '../utils/formato';

export const CORES = ['#2563eb', '#f59e0b', '#10b981', '#ef4444', '#8b5cf6', '#64748b'];

const rotuloX = (v) => (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) ? fData(v).slice(0, 5) : v);

export default function GraficoLinha({ dados, x, series, tipo = 'moeda', faixa, altura = 280 }) {
  const eixoY = tipo === 'moeda' ? moedaCurta : (v) => numero(v);
  const dadosFaixa = faixa ? dados.map((d) => ({ ...d, _faixa: [d[faixa.min], d[faixa.max]] })) : dados;
  return (
    <div style={{ width: '100%', height: altura }}>
      <ResponsiveContainer>
        <ComposedChart data={dadosFaixa} margin={{ top: 8, right: 16, left: 8, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--borda)" />
          <XAxis dataKey={x} tickFormatter={rotuloX} fontSize={12} minTickGap={16} />
          <YAxis tickFormatter={eixoY} fontSize={12} width={72} />
          <Tooltip formatter={(v, nome) => [Array.isArray(v) ? `${formatar(v[0], tipo)} a ${formatar(v[1], tipo)}` : formatar(v, tipo), nome]} labelFormatter={rotuloX} />
          <Legend />
          {faixa && <Area dataKey="_faixa" name={faixa.nome || 'Faixa de confiança'} fill="#93c5fd" stroke="none" fillOpacity={0.35} />}
          {series.map((s, i) => (
            <Line key={s.chave} dataKey={s.chave} name={s.nome} stroke={s.cor || CORES[i % CORES.length]}
              strokeWidth={2} dot={dados.length <= 31 ? { r: 2 } : false} strokeDasharray={s.tracejado ? '6 4' : undefined} connectNulls />
          ))}
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
}
