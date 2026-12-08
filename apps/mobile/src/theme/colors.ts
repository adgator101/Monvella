import tokens from './tokens.json';

/**
 * Design tokens mapped 1:1 from Figma variables (Monvella — App Design).
 */
export const ThemeTokens = {
  bgBase: tokens.bgBase,
  surface: tokens.surface,
  textPrimary: tokens.textPrimary,
  textSecondary: tokens.textSecondary,
  cobalt: tokens.cobalt,
  sunflower: tokens.sunflower,
  border: tokens.border,
  chartWarm: tokens.chartWarm,
  success: tokens.success,
  warning: tokens.warning,
  danger: tokens.danger,
} as const;

/**
 * Semantic color aliases used across navigation and shared components.
 */
export const Colors = {
  brand: ThemeTokens.cobalt,
  brandMuted: ThemeTokens.sunflower,
  canvas: ThemeTokens.bgBase,
  card: ThemeTokens.surface,
  textPrimary: ThemeTokens.textPrimary,
  textMuted: ThemeTokens.textSecondary,
  border: ThemeTokens.border,
  success: ThemeTokens.success,
  warning: ThemeTokens.warning,
  danger: ThemeTokens.danger,
} as const;
