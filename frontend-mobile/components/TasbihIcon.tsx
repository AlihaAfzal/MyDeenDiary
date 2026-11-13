import React from 'react';
import Svg, { Circle, Path, Rect } from 'react-native-svg';

interface TasbihIconProps {
    focused?: boolean;
    color: string;
    size?: number;
    strokeWidth?: number;
}

/**
 * Clean, minimalist Islamic prayer beads (Misbaha / Tasbih) icon:
 * A teardrop loop of hollow circular beads with an elongated head bead (Imam bead)
 * and a straight vertical tassel string. NO arrows, NO arrowheads.
 */
export default function TasbihIcon({
    focused = false,
    color,
    size = 24,
    strokeWidth = 1.75,
}: TasbihIconProps) {
    // 9 hollow circular beads arranged in a graceful teardrop loop
    const beads = [
        { cx: 12, cy: 2.3 },
        { cx: 15.6, cy: 3.8 },
        { cx: 17.8, cy: 7.3 },
        { cx: 17.2, cy: 11.2 },
        { cx: 14.2, cy: 14.3 },
        { cx: 9.8, cy: 14.3 },
        { cx: 6.8, cy: 11.2 },
        { cx: 6.2, cy: 7.3 },
        { cx: 8.4, cy: 3.8 },
    ];

    return (
        <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
            {/* Subtle connecting thread loop */}
            <Path
                d="M12 2.3C18 2.3 19 7 18 11C17 14.5 13.8 16 12 16.2C10.2 16 7 14.5 6 11C5 7 6 2.3 12 2.3Z"
                stroke={color}
                strokeWidth={1}
                strokeOpacity={0.35}
            />

            {/* Hollow Prayer Beads */}
            {beads.map((b, idx) => (
                <Circle
                    key={idx}
                    cx={b.cx}
                    cy={b.cy}
                    r={1.35}
                    fill={focused ? color : 'none'}
                    stroke={color}
                    strokeWidth={strokeWidth}
                />
            ))}

            {/* Elongated Head Bead (Imam Bead) at Bottom Tip */}
            <Rect
                x={10.8}
                y={16.2}
                width={2.4}
                height={3.6}
                rx={1.2}
                fill={focused ? color : 'none'}
                stroke={color}
                strokeWidth={strokeWidth}
            />

            {/* Simple Straight Clean Vertical Tassel String (NO arrows, NO arrowheads) */}
            <Path
                d="M12 19.8V23.2"
                stroke={color}
                strokeWidth={strokeWidth}
                strokeLinecap="round"
            />
        </Svg>
    );
}

export { TasbihIcon as TasbeehIcon };

