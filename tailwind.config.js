/**
 * Colours, type and depth follow the NSOffice.AI Hive, so Audit Bee looks
 * like every other Bee: electric blue as the one accent, ink and muted greys,
 * solid white surfaces with soft cool shadows, DM Sans throughout.
 *
 * `primary` and `lavender` keep their old names so existing class names still
 * work; they now carry Hive values.
 *
 * @type {import('tailwindcss').Config}
 */
module.exports = {
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        primary: {
          DEFAULT: '#2424FF',
          hover: '#0000EF',
          light: '#5B5BFF',
          50: '#EEEEFF',
        },
        // Page and quiet fills, formerly lavender
        lavender: {
          50: '#F8F8FD',
          100: '#F2F2FA',
          200: '#E9E9F6',
          300: '#D9D9EE',
        },
        ink: '#16161E',
        body: '#323232',
        muted: '#696969',
        page: '#F8F8FD',
        graphite: '#121320',
        pink: '#FF74BD',
        // Verdicts, kept inside the Hive palette: blue met, pink gap, deep red missing
        verdict: {
          provided: '#2424FF',
          'provided-soft': '#EEEEFF',
          partial: '#C2378A',
          'partial-soft': '#FFEAF5',
          missing: '#B01E45',
          'missing-soft': '#FFF1F4',
        },
        sidebar: '#16161E',
      },
      fontFamily: {
        sans: ['var(--font-dm-sans)', 'DM Sans', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        tile: '0 1px 2px rgba(20,20,60,.06), 0 12px 30px -16px rgba(20,20,90,.3)',
        control: '0 1px 2px rgba(20,20,60,.08), 0 8px 20px -10px rgba(20,20,60,.3)',
        menu: '0 0 0 1px rgba(20,20,60,.09), 0 24px 60px -18px rgba(20,20,80,.35)',
        hairline: 'inset 0 0 0 1px rgba(20,20,60,.15)',
      },
      borderColor: {
        DEFAULT: 'rgba(20,20,60,.09)',
      },
      transitionTimingFunction: {
        hive: 'cubic-bezier(.22,1,.36,1)',
      },
    },
  },
  plugins: [],
};
