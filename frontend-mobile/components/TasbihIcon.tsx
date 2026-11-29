import React from 'react';
import Svg, { Circle, Path } from 'react-native-svg';

interface TasbihIconProps {
    focused?: boolean;
    color: string;
    size?: number;
    strokeWidth?: number;
}

/**
 * Natural, gracefully curved Islamic prayer beads (Misbaha / Tasbih) icon:
 * A softly draped loop of circular beads meeting at an elegant minaret/imam bead,
 * with a gently curved flowing silk tassel. ZERO arrows, ZERO straight sticks.
 */
export default function TasbihIcon({
    focused = false,
    color,
    size = 24,
    strokeWidth = 1.75,
}: TasbihIconProps) {
    // 11 circular beads placed along a natural gravity-draped loop
    const beads = [
        { cx: 10.8, cy: 3.2 },
        { cx: 13.9, cy: 4.1 },
        { cx: 16.6, cy: 6.5 },
        { cx: 17.8, cy: 9.8 },
        { cx: 16.8, cy: 13.1 },
        { cx: 14.2, cy: 15.0 },
        { cx: 10.8, cy: 14.8 },
        { cx: 7.7, cy: 13.1 },
        { cx: 5.8, cy: 9.9 },
        { cx: 5.7, cy: 6.5 },
        { cx: 7.9, cy: 4.1 },
    ];

    return (
        <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
            {/* Soft draped connecting thread loop */}
            <Path
                d="M 10.8 3.2 C 16.5 3.2, 18.5 7, 17.8 10 C 17 13.8, 14.8 15.5, 12.8 15.6 C 10.8 15.5, 6.8 13.8, 6.0 10 C 5.3 7, 7.5 3.2, 10.8 3.2 Z"
                stroke={color}
                strokeWidth={1}
                strokeOpacity={0.35}
            />

            {/* Prayer Beads */}
            {beads.map((b, idx) => (
                <Circle
                    key={idx}
                    cx={b.cx}
                    cy={b.cy}
                    r={1.3}
                    fill={focused ? color : 'none'}
                    stroke={color}
                    strokeWidth={strokeWidth}
                />
            ))}

            {/* Graceful Minaret / Imam Bead (Tapered Head Bead) */}
            <Path
                d="M 13.0 15.6 C 13.4 16.8, 14.0 18.0, 14.5 18.8"
                stroke={color}
                strokeWidth={2.4}
                strokeLinecap="round"
            />

            {/* Small Tassel Ring Knot */}
            <Circle
                cx={14.7}
                cy={19.5}
                r={0.9}
                fill={color}
            />

            {/* Gracefully Draped Curved Silk Tassel Strands */}
            <Path
                d="M 14.6 20.0 C 14.1 21.2, 14.2 22.2, 14.6 23.2 M 15.0 20.0 C 15.8 21.2, 16.6 22.2, 17.2 23.0"
                stroke={color}
                strokeWidth={1.4}
                strokeLinecap="round"
            />
        </Svg>
    );
}

export { TasbihIcon as TasbeehIcon };

