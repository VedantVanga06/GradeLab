import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { formatCredits, formatScore } from '@/src/lib/calculations';

interface PerformancePoint {
  name: string;
  sgpa: number;
  cgpa: number | null;
  credits: number;
  isApproximate: boolean;
}

interface DashboardPerformanceChartProps {
  data: PerformancePoint[];
  yMin: number;
  maxGp: number;
  targetCgpa: number;
  precision: number;
}

export function DashboardPerformanceChart({
  data,
  yMin,
  maxGp,
  targetCgpa,
  precision,
}: DashboardPerformanceChartProps) {
  return (
    <ResponsiveContainer width="100%" height="100%">
      <LineChart data={data} margin={{ top: 10, right: 16, left: -6, bottom: 6 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="var(--border-line)" vertical={false} />
        <XAxis
          dataKey="name"
          tick={{ fontSize: 12, fill: 'var(--text-muted)' }}
          tickMargin={6}
          axisLine={{ stroke: 'var(--border-line)' }}
          tickLine={false}
        />
        <YAxis
          domain={[yMin, maxGp]}
          tick={{ fontSize: 12, fill: 'var(--text-muted)', fontFamily: 'var(--font-mono)' }}
          axisLine={false}
          tickLine={false}
        />
        <Tooltip
          contentStyle={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-line)',
            borderRadius: '6px',
            fontSize: '12px',
            color: 'var(--text-primary)',
            boxShadow: '0 4px 12px rgba(0,0,0,0.12)',
          }}
          formatter={(value, name, item) => {
            const meta = item?.payload as { credits?: number; isApproximate?: boolean } | undefined;
            const label = name === 'sgpa' ? 'SGPA' : 'Cumulative CGPA';
            const suffix =
              name === 'sgpa' && meta?.credits
                ? ` (${formatCredits(meta.credits)} cr${meta.isApproximate ? ', est.' : ''})`
                : '';
            return [
              `${typeof value === 'number' ? formatScore(value, precision) : '—'}${suffix}`,
              label,
            ];
          }}
        />
        <ReferenceLine
          y={targetCgpa}
          stroke="var(--text-muted)"
          strokeDasharray="4 4"
          label={{
            value: `Target ${formatScore(targetCgpa, 2)}`,
            position: 'insideBottomRight',
            dy: -3,
            fill: 'var(--text-muted)',
            fontSize: 11,
          }}
        />
        <Line
          type="monotone"
          dataKey="sgpa"
          stroke="var(--accent-primary)"
          strokeWidth={2.2}
          dot={{ r: 3.5, fill: 'var(--accent-primary)' }}
          activeDot={{ r: 5 }}
        />
        <Line
          type="monotone"
          dataKey="cgpa"
          stroke="var(--status-positive)"
          strokeWidth={2}
          dot={{ r: 3, fill: 'var(--status-positive)' }}
          activeDot={{ r: 5 }}
        />
      </LineChart>
    </ResponsiveContainer>
  );
}
