'use client';

import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell } from 'recharts';

// Source: NHTSA, "Distracted Driving in 2023" (DOT HS 813 703)
const data = [
    { label: 'All fatal crashes', pct: 9 },
    { label: 'Phone-distracted crashes', pct: 15 },
];

// Static brand tokens (light-only theme, see BRAND.md) — Recharts needs
// literal color values, not CSS custom properties, so these are inlined
// rather than read from globals.css at runtime.
const colors = {
    accent: '#386641', color: '#6A994E', fg: '#386641', muted: '#6A994E',
    gridLine: '#6A994E40', tooltipBg: '#386641', tooltipFg: '#FEF8E8',
};

export default function DistractedDrivingChart() {
    return (
        <div className="mb-4">
            <p className="text-sm font-semibold mb-1">Teen drivers (ages 15–20) as a share of:</p>
            <ResponsiveContainer width="100%" height={120}>
                <BarChart
                    data={data}
                    layout="vertical"
                    margin={{ top: 0, right: 40, left: 0, bottom: 0 }}
                    barSize={22}
                >
                    <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke={colors.gridLine} />
                    <XAxis
                        type="number"
                        domain={[0, 20]}
                        tickFormatter={(v) => `${v}%`}
                        tick={{ fill: colors.muted, fontSize: 11 }}
                        axisLine={false}
                        tickLine={false}
                    />
                    <YAxis
                        type="category"
                        dataKey="label"
                        width={148}
                        tick={{ fill: colors.fg, fontSize: 12 }}
                        axisLine={false}
                        tickLine={false}
                    />
                    <Tooltip
                        formatter={(value) => [`${value}%`, 'Teen drivers']}
                        contentStyle={{
                            background: colors.tooltipBg,
                            border: 'none',
                            borderRadius: '6px',
                            fontSize: 12,
                        }}
                        labelStyle={{ color: colors.tooltipFg }}
                        itemStyle={{ color: colors.tooltipFg }}
                        cursor={{ fill: colors.accent + '15' }}
                    />
                    <Bar dataKey="pct" radius={[0, 3, 3, 0]}>
                        <Cell fill={colors.color} />
                        <Cell fill={colors.accent} />
                    </Bar>
                </BarChart>
            </ResponsiveContainer>
            <p className="text-xs text-(--muted) mt-1">Source: NHTSA, DOT HS 813 703 (2025)</p>
        </div>
    );
}
