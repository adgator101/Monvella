const tokens = require('./src/theme/tokens.json');

/** @type {import('tailwindcss').Config} */
module.exports = {
  darkMode: 'class',
  content: [
    './app/**/*.{js,jsx,ts,tsx}',
    './src/**/*.{js,jsx,ts,tsx}',
  ],
  presets: [require('nativewind/preset')],
  theme: {
    extend: {
      colors: {
        base: tokens.bgBase,
        surface: {
          DEFAULT: tokens.surface,
          canvas: tokens.bgBase,
          card: tokens.surface,
        },
        ink: {
          primary: tokens.textPrimary,
          secondary: tokens.textSecondary,
        },
        cobalt: tokens.cobalt,
        sunflower: tokens.sunflower,
        line: tokens.border,
        chart: {
          warm: tokens.chartWarm,
        },
        danger: tokens.danger,
        success: tokens.success,
        warning: tokens.warning,
        brand: {
          50: tokens.sunflower,
          500: tokens.cobalt,
          600: tokens.cobalt,
          900: tokens.textPrimary,
        },
      },
    },
  },
  plugins: [],
};
