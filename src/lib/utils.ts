export type ClassValue =
  | string
  | number
  | boolean
  | undefined
  | null
  | ClassValue[];

/**
 * Combines class names and deduplicates conflicting Tailwind sizing/padding/rounding utilities
 * so caller className overrides always win over component defaults.
 */
export function cn(...inputs: ClassValue[]): string {
  const tokens = inputs
    .flat(Infinity as 1)
    .filter((x): x is string | number => typeof x === 'string' || typeof x === 'number')
    .join(' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean);

  const getGroupKey = (token: string): string | null => {
    const clean = token.replace(/^!/, '');
    if (/^h-/.test(clean)) return 'height';
    if (/^w-/.test(clean)) return 'width';
    if (/^px-/.test(clean)) return 'px';
    if (/^py-/.test(clean)) return 'py';
    if (/^p-/.test(clean)) return 'p';
    if (/^text-\[(?:\d+|\d+\.\d+)(?:px|rem|em)\]/.test(clean) || /^text-(?:xs|sm|base|lg|xl|2xl)$/.test(clean)) {
      return 'font-size';
    }
    if (/^font-(?:thin|extralight|light|normal|medium|semibold|bold)$/.test(clean)) {
      return 'font-weight';
    }
    if (/^rounded(?:-|$)/.test(clean)) return 'rounded';
    return null;
  };

  const latestByGroup = new Map<string, number>();
  tokens.forEach((token, idx) => {
    const group = getGroupKey(token);
    if (group) {
      latestByGroup.set(group, idx);
    }
  });

  return tokens
    .filter((token, idx) => {
      const group = getGroupKey(token);
      if (!group) return true;
      return latestByGroup.get(group) === idx;
    })
    .join(' ');
}
