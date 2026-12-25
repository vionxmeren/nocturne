import type { ComponentType, SVGProps } from 'react';

/** Shared shape of a Keyline icon component (24px grid, currentColor, 2px stroke). */
export type IconComponent = ComponentType<SVGProps<SVGSVGElement> & { size?: number | string }>;
