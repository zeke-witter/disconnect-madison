'use client';

import {
    BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
} from 'recharts';

// Source: Pew Research Center, "Teens, Social Media and Technology 2023"
const data = [
    { platform: 'YouTube', pct: 93 },
    { platform: 'TikTok', pct: 63 },
    { platform: 'Snapchat', pct: 60 },
    { platform: 'Instagram', pct: 59 },
    { platform: 'Facebook', pct: 33 },
    { platform: 'X (Twitter)', pct: 20 },
    { platform: 'WhatsApp', pct: 17 },
    { platform: 'Reddit', pct: 14 },
];

// Static brand tokens (light-only theme, see BRAND.md) — Recharts needs
// literal color values, not CSS custom properties, so these are inlined
// rather than read from globals.css at runtime.
const colors = {
    accent: '#386641', fg: '#386641', muted: '#6A994E',
    gridLine: '#6A994E40', tooltipBg: '#386641', tooltipFg: '#FEF8E8',
};

export default function PlatformUsageChart() {
    return (
        <ResponsiveContainer width="100%" height={300}>
            <BarChart
                data={data}
                layout="vertical"
                margin={{ top: 0, right: 48, left: 0, bottom: 0 }}
            >
                <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke={colors.gridLine} />
                <XAxis
                    type="number"
                    domain={[0, 100]}
                    tickFormatter={(v) => `${v}%`}
                    tick={{ fill: colors.muted, fontSize: 12 }}
                    axisLine={false}
                    tickLine={false}
                />
                <YAxis
                    type="category"
                    dataKey="platform"
                    width={90}
                    tick={{ fill: colors.fg, fontSize: 13 }}
                    axisLine={false}
                    tickLine={false}
                />
                <Tooltip
                    formatter={(value) => [`${value}%`, '% of teens who use it']}
                    contentStyle={{
                        background: colors.tooltipBg,
                        border: 'none',
                        borderRadius: '6px',
                        fontSize: 13,
                    }}
                    labelStyle={{ color: colors.tooltipFg }}
                    itemStyle={{ color: colors.tooltipFg }}
                    cursor={{ fill: colors.accent + '15' }}
                />
                <Bar dataKey="pct" radius={[0, 3, 3, 0]} fill={colors.accent} />
            </BarChart>
        </ResponsiveContainer>
    );
}
