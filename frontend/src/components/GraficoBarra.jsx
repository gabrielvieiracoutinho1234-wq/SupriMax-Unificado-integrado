// Rankings e comparações em barras (horizontal por padrão, melhor para nomes longos).
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { formatar, moedaCurta, numero } from '../utils/formato';
import { CORES } from './GraficoLinha';

export default function GraficoBarra({ dados, x, series, tipo = 'moeda', horizontal = true, altura, rotulos }) {
  const h = altura || (horizontal ? Math.max(200, dados.length * 34 + 40) : 280);
  const fmtEixo = tipo === 'moeda' ? moedaCurta : (v) => numero(v, tipo === 'decimal' ? 1 : 0);
  const fmtCategoria = (v) => (rotulos?.[v] || (String(v).length > 28 ? `${String(v).slice(0, 26)}…` : v));
  return (
    <div style={{ width: '100%', height: h }}>
      <ResponsiveContainer>
        <BarChart data={dados} layout={horizontal ? 'vertical' : 'horizontal'} margin={{ top: 8, right: 16, left: 8, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--borda)" />
          {horizontal ? (
            <>
              <XAxis type="number" tickFormatter={fmtEixo} fontSize={12} />
              <YAxis type="category" dataKey={x} width={180} fontSize={12} tickFormatter={fmtCategoria} />
            </>
          ) : (
            <>
              <XAxis dataKey={x} fontSize={12} tickFormatter={fmtCategoria} />
              <YAxis tickFormatter={fmtEixo} fontSize={12} width={72} />
            </>
          )}
          <Tooltip formatter={(v, nome) => [formatar(v, tipo), nome]} labelFormatter={fmtCategoria} />
          {series.length > 1 && <Legend />}
          {series.map((s, i) => (
            <Bar key={s.chave} dataKey={s.chave} name={s.nome} fill={s.cor || CORES[i % CORES.length]} radius={[3, 3, 3, 3]} />
          ))}
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
