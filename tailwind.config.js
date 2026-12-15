/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        obsidian: '#120F1E',
        dusk: '#1E1A2E',
        slatecard: '#26213B',
        brass: '#D4A84F',
        ember: '#FF7B2E',
      },
      fontFamily: {
        pixel: [
          '"JetBrains Mono"',
          '"Fira Code"',
          '"Noto Sans TC"',
          '"Microsoft JhengHei"',
          'ui-monospace',
          'monospace',
        ],
        sans: [
          '"Noto Sans TC"',
          '"PingFang TC"',
          '"Microsoft JhengHei"',
          'Inter',
          'system-ui',
          'sans-serif',
        ],
      },
    },
  },
  plugins: [],
};
