// FIX: This config is for Tailwind v3 only
// The app is using Tailwind v4 (see globals.css @import "tailwindcss" and @theme)
// This file is kept for shadcn/ui compatibility but colors are overridden by globals.css
// In Tailwind v4, @theme blocks in CSS take precedence over tailwind.config.ts

import type { Config } from "tailwindcss";
import tailwindcssAnimate from "tailwindcss-animate";

const config: Config = {
    darkMode: "class",
    content: [
    "./pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
  	extend: {
      // Note: Custom colors (zad-*) are defined in globals.css @theme block
      // This extends the shadcn/ui color system for compatibility
      borderRadius: {
  			lg: 'var(--radius)',
  			md: 'calc(var(--radius) - 2px)',
  			sm: 'calc(var(--radius) - 4px)'
  		}
  	}
  },
  plugins: [tailwindcssAnimate],
};
export default config;
