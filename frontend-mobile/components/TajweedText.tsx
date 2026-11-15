import React, { useMemo } from 'react';
import { View, Text, StyleSheet } from 'react-native';

export interface TajweedRuleInfo {
    id: string;
    labelEn: string;
    labelUr: string;
    lightColor: string;
    darkColor: string;
}

export const TAJWEED_RULES: Record<string, TajweedRuleInfo> = {
    ghunnah: {
        id: 'ghunnah',
        labelEn: 'Ghunnah',
        labelUr: 'غنہ',
        lightColor: '#16A34A', // Soft Green
        darkColor: '#4ADE80',
    },
    ikhfa: {
        id: 'ikhfa',
        labelEn: 'Ikhfa',
        labelUr: 'اخفاء',
        lightColor: '#EA580C', // Coral / Orange-Red
        darkColor: '#FB923C',
    },
    qalqalah: {
        id: 'qalqalah',
        labelEn: 'Qalqalah',
        labelUr: 'قلقلہ',
        lightColor: '#0284C7', // Blue
        darkColor: '#38BDF8',
    },
    madd: {
        id: 'madd',
        labelEn: 'Madd',
        labelUr: 'مد',
        lightColor: '#991B1B', // Deep Maroon
        darkColor: '#F87171',
    },
    idgham: {
        id: 'idgham',
        labelEn: 'Idgham',
        labelUr: 'ادغام',
        lightColor: '#64748B', // Slate / Grey
        darkColor: '#94A3B8',
    },
    silent: {
        id: 'silent',
        labelEn: 'Silent',
        labelUr: 'ساکن / مخفی',
        lightColor: '#94A3B8', // Muted Grey
        darkColor: '#64748B',
    },
};

export const TAJWEED_LEGEND_ITEMS: TajweedRuleInfo[] = [
    TAJWEED_RULES.ghunnah,
    TAJWEED_RULES.ikhfa,
    TAJWEED_RULES.qalqalah,
    TAJWEED_RULES.madd,
    TAJWEED_RULES.idgham,
];

export function getTajweedColor(className: string, isDark: boolean, defaultColor: string): string {
    switch (className) {
        case 'ghunnah':
            return isDark ? TAJWEED_RULES.ghunnah.darkColor : TAJWEED_RULES.ghunnah.lightColor;

        case 'ikhafa':
        case 'ikhafa_shafawi':
        case 'iqlab':
            return isDark ? TAJWEED_RULES.ikhfa.darkColor : TAJWEED_RULES.ikhfa.lightColor;

        case 'qalaqah':
            return isDark ? TAJWEED_RULES.qalqalah.darkColor : TAJWEED_RULES.qalqalah.lightColor;

        case 'madda_normal':
        case 'madda_permissible':
        case 'madda_necessary':
        case 'madda_obligatory':
            return isDark ? TAJWEED_RULES.madd.darkColor : TAJWEED_RULES.madd.lightColor;

        case 'idgham_ghunnah':
        case 'idgham_wo_ghunnah':
        case 'idgham_shafawi':
        case 'idgham_mutajanisayn':
        case 'idgham_mutaqaribayn':
            return isDark ? TAJWEED_RULES.idgham.darkColor : TAJWEED_RULES.idgham.lightColor;

        case 'ham_wasl':
        case 'laam_shamsiyah':
        case 'slnt':
            return isDark ? TAJWEED_RULES.silent.darkColor : TAJWEED_RULES.silent.lightColor;

        default:
            return defaultColor;
    }
}

export interface TajweedNode {
    type: 'text' | 'tag';
    className?: string;
    text?: string;
    children?: TajweedNode[];
}

const AST_CACHE = new Map<string, TajweedNode[]>();

export function parseTajweedString(raw: string): TajweedNode[] {
    if (!raw) return [];
    const cached = AST_CACHE.get(raw);
    if (cached) return cached;

    const tagRegex = /<tajweed\s+class=[\"']?([a-zA-Z0-9_]+)[\"']?>|<\/tajweed>|([^<]+)/gi;
    const root: TajweedNode = { type: 'tag', children: [] };
    const stack: TajweedNode[] = [root];
    let match: RegExpExecArray | null;

    while ((match = tagRegex.exec(raw)) !== null) {
        if (match[1]) {
            // Opening tag
            const newNode: TajweedNode = {
                type: 'tag',
                className: match[1],
                children: [],
            };
            stack[stack.length - 1].children!.push(newNode);
            stack.push(newNode);
        } else if (match[0].toLowerCase().startsWith('</tajweed')) {
            // Closing tag
            if (stack.length > 1) {
                stack.pop();
            }
        } else if (match[2]) {
            // Plain text
            stack[stack.length - 1].children!.push({
                type: 'text',
                text: match[2],
            });
        }
    }

    const result = root.children || [];
    AST_CACHE.set(raw, result);
    return result;
}

interface TajweedSpansProps {
    rawTajweed?: string | null;
    defaultText: string;
    isDark: boolean;
    defaultColor: string;
}

function renderTajweedNode(
    node: TajweedNode,
    index: number,
    isDark: boolean,
    defaultColor: string
): React.ReactNode {
    if (node.type === 'text') {
        return node.text;
    }

    const color = node.className
        ? getTajweedColor(node.className, isDark, defaultColor)
        : defaultColor;

    return (
        <Text key={`tj-node-${index}`} style={{ color }}>
            {node.children?.map((child, cIdx) =>
                renderTajweedNode(child, cIdx, isDark, defaultColor)
            )}
        </Text>
    );
}

/**
 * Renders parsed Tajweed spans inside an existing parent <Text> block.
 * Inherits all parent typography (fontFamily, fontSize, lineHeight, etc.).
 */
export const TajweedSpans = React.memo(function TajweedSpans({
    rawTajweed,
    defaultText,
    isDark,
    defaultColor,
}: TajweedSpansProps) {
    const nodes = useMemo(() => {
        if (!rawTajweed) return null;
        return parseTajweedString(rawTajweed);
    }, [rawTajweed]);

    if (!nodes || nodes.length === 0) {
        return <>{defaultText}</>;
    }

    return (
        <>
            {nodes.map((node, idx) =>
                renderTajweedNode(node, idx, isDark, defaultColor)
            )}
        </>
    );
});

interface TajweedLegendBarProps {
    isDark: boolean;
    isUrdu?: boolean;
    surfaceColor?: string;
    borderColor?: string;
    textColor?: string;
}

/**
 * Compact horizontal color legend key showing Tajweed rules:
 * Ghunnah, Ikhfa, Qalqalah, Madd, Idgham
 */
export function TajweedLegendBar({
    isDark,
    isUrdu = false,
    surfaceColor = 'transparent',
    borderColor,
    textColor,
}: TajweedLegendBarProps) {
    return (
        <View
            style={[
                styles.legendContainer,
                {
                    backgroundColor: surfaceColor,
                    borderColor: borderColor || (isDark ? '#2A3833' : '#E8ECEF'),
                },
            ]}
        >
            {TAJWEED_LEGEND_ITEMS.map((rule) => {
                const dotColor = isDark ? rule.darkColor : rule.lightColor;
                return (
                    <View key={rule.id} style={styles.legendItem}>
                        <View style={[styles.legendDot, { backgroundColor: dotColor }]} />
                        <Text
                            style={[
                                styles.legendText,
                                {
                                    color: textColor || (isDark ? '#9CA3AF' : '#6B7280'),
                                },
                            ]}
                            numberOfLines={1}
                        >
                            {isUrdu ? rule.labelUr : rule.labelEn}
                        </Text>
                    </View>
                );
            })}
        </View>
    );
}

const styles = StyleSheet.create({
    legendContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-around',
        paddingHorizontal: 8,
        paddingVertical: 6,
        borderRadius: 8,
        borderWidth: StyleSheet.hairlineWidth,
        marginTop: 6,
    },
    legendItem: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
    },
    legendDot: {
        width: 8,
        height: 8,
        borderRadius: 4,
    },
    legendText: {
        fontSize: 11,
        includeFontPadding: false,
    },
});

