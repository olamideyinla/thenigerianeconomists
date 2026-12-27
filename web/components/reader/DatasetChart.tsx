'use client'

import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
} from 'recharts'

interface Point {
  period: string
  value: number | null
}

interface DatasetChartProps {
  data: Point[]
  unit: string
  /** Accessible summary of what the chart shows. */
  ariaLabel: string
}

/**
 * Lightweight line chart for a single economic series.
 * `connectNulls={false}` — missing observations render as a visible GAP,
 * never an interpolated line. The data table beside it is the accessible
 * source of truth; this chart is decorative/supplementary (role="img").
 */
export function DatasetChart({ data, unit, ariaLabel }: DatasetChartProps) {
  return (
    <div className="dataset-chart" role="img" aria-label={ariaLabel}>
      <ResponsiveContainer width="100%" height={300}>
        <LineChart data={data} margin={{ top: 8, right: 16, bottom: 4, left: 4 }}>
          <CartesianGrid stroke="var(--rule)" strokeDasharray="2 4" vertical={false} />
          <XAxis
            dataKey="period"
            tick={{ fontSize: 11, fill: 'var(--ink-soft)' }}
            tickLine={false}
            axisLine={{ stroke: 'var(--rule)' }}
            minTickGap={16}
          />
          <YAxis
            tick={{ fontSize: 11, fill: 'var(--ink-soft)' }}
            tickLine={false}
            axisLine={false}
            width={44}
            tickFormatter={(v) => `${v}${unit === '%' ? '%' : ''}`}
          />
          <Tooltip
            formatter={(v) => [`${v ?? ''}${unit === '%' ? '%' : ` ${unit}`}`, '']}
            contentStyle={{
              fontFamily: 'var(--font-meta)',
              fontSize: 12,
              background: 'var(--bg)',
              border: '1px solid var(--rule)',
              borderRadius: 4,
            }}
            labelStyle={{ color: 'var(--ink)' }}
          />
          <Line
            type="monotone"
            dataKey="value"
            stroke="var(--accent)"
            strokeWidth={2}
            dot={{ r: 2.5, fill: 'var(--accent)' }}
            connectNulls={false}
            isAnimationActive={false}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  )
}
