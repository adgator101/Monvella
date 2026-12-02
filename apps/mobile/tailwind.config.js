/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    './app/**/*.{js,jsx,ts,tsx}',
    './src/**/*.{js,jsx,ts,tsx}',
  ],
  presets: [require('nativewind/preset')],
  theme: {
    extend: {
      colors: {
        brand: {
          50: '#EEF2FF',
          500: '#4F46E5',
          600: '#4338CA',
          900: '#1E1B4B',
        },
        surface: {
          canvas: '#F8FAFC',
          card: '#FFFFFF',
        },
      },
    },
  },
  plugins: [],
};
