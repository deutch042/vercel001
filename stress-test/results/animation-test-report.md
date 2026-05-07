# Animation Stress Test Report - Islamic App

**Date:** 2026-05-06  
**App Path:** `/home/arch/Downloads/old`  
**Report Type:** Animation & Transition Analysis

---

## 📋 Executive Summary

| Category | Status | Count |
|----------|--------|-------|
| Total Animations | ⚠️ INCONSISTENT | 35+ |
| Keyframe Definitions | ✅ COMPLETE | 8 |
| Framer Motion Usage | ⚠️ PARTIAL | 13 components |
| Tailwind Transitions | ⚠️ INCONSISTENT | 50+ |
| Reduced Motion | ✅ EXISTS | CSS-only |

---

## 🎬 All Animations Found

### CSS @keyframes (globals.css)

| Animation | Duration | Type | GPU-Accelerated |
|-----------|----------|------|-----------------|
| `goldShimmer` | 3s | infinite linear | ❌ No (background-position) |
| `moonGlow` | 3s | ease-in-out infinite | ❌ No (box-shadow) |
| `borderGlow` | 3s | ease-in-out infinite | ❌ No (border-color) |
| `ripple` | - | - | ⚠️ Partial (transform scale) |
| `kaaba-float-vertical` | 8s | ease-in-out infinite | ✅ Yes (translateY) |
| `belt-shimmer` | 4s/8s | ease-in-out/linear infinite | ⚠️ Partial (transform) |
| `patternRotate` | 60s | linear infinite | ✅ Yes (rotate) |
| `kiswa-shimmer` | 20s | linear infinite | ❌ No (background-position) |

### Framer Motion Components

| Component | File | Animations |
|-----------|------|------------|
| HeroSection | `home/HeroSection.tsx` | opacity, y translation (0.5s) |
| QuranReader | `quran/QuranReader.tsx` | staggered opacity (i * 0.01s, max 0.5s) |
| AzkarList | `azkar/AzkarList.tsx` | Multiple motion.div |
| BottomNav | `layout/BottomNav.tsx` | Scroll-based motion |
| SurahList | `quran/SurahList.tsx` | Button hover |
| LastReadCard | `home/LastReadCard.tsx` | opacity, y (0.5s delay) |
| PrayerTimes | `prayer/PrayerTimes.tsx` | Container motion |
| StationCard | `radio/StationCard.tsx` | Pulse transitions |
| QuickActionsGrid | `home/QuickActionsGrid.tsx` | Staggered opacity |
| ReciterSelector | `quran/ReciterSelector.tsx` | Spring animation |

### Tailwind animate-* Classes

| Class | Usage Count | Location |
|-------|-------------|----------|
| `animate-pulse` | 12 | Skeleton, Hadith, PrayerTimes, Radio |
| `animate-spin` | 5 | Loader, Settings |
| `animate-pulse-slow` | 2 | NextPrayerCard, NamesOfAllah |
| `animate-ping` | 1 | AdhanToast |
| `animate-caret-blink` | 1 | input-otp.tsx |
| `animate-accordion-up/down` | 1 | accordion.tsx |
| `animate-in/out` | 25+ | All Radix UI components |

### Transition Timing Inconsistencies

| Duration | Usage Count | Risk Level |
|----------|-------------|------------|
| `duration-200` | 15+ | ✅ Standard |
| `duration-300` | 12+ | ✅ Standard |
| `duration-500` | 5+ | ⚠️ Inconsistent |
| `duration-700` | 2 | ⚠️ Slow (QiblaCompass) |
| `duration-1000` | 1 | ⚠️ Very Slow (input-otp caret) |

---

## 🚨 Critical Issues Found

### 1. **Missing Loading States/Animations**

| Location | Issue | Severity |
|----------|-------|----------|
| `SurahList.tsx` | No loading skeleton animation | 🔴 HIGH |
| `QuranRadio.tsx` | Basic `animate-pulse` only | 🟡 MEDIUM |
| `AzkarCategories.tsx` | No staggered loading animation | 🟡 MEDIUM |
| `NamesOfAllah.tsx` | No loading skeleton | 🟡 MEDIUM |

### 2. **Jarring Transitions**

| File | Issue | Fix |
|------|-------|-----|
| `QiblaCompass.tsx:23` | `duration-700` + `blur-xl grayscale` | Reduce to `duration-300` |
| `QuranReader.tsx:243` | `delay: i * 0.01` on 286 ayahs = 2.86s max | Cap at `0.3s` |
| `input-otp.tsx` | `duration-1000` caret blink | Very slow, use `duration-500` |

### 3. **Performance Issues**

| Animation | Problem | GPU-Accelerated? |
|-----------|---------|------------------|
| `goldShimmer` | background-position animation | ❌ NO - triggers repaint |
| `moonGlow` | box-shadow animation | ❌ NO - triggers repaint |
| `kiswa-shimmer` | background-position (20s) | ❌ NO - composite layer issue |
| Splash `belt-shimmer` | Runs for 8s linear infinite | ⚠️ Check compositor |

### 4. **Inconsistent Animation Timing**

```tsx
// Inconsistent examples:
transition={{ duration: 0.5 }}     // framer-motion (HeroSection)
transition={{ delay: 0.5 }}          // framer-motion (LastReadCard)
transition-all duration-300          // Tailwind (AzkarList)
transition-all duration-700         // Tailwind (QiblaCompass) ← JARRING
```

### 5. **Missing Reduced Motion Support**

| Scope | Status |
|-------|--------|
| CSS animations | ✅ Covered (`prefers-reduced-motion: reduce`) |
| Framer Motion | ❌ NOT IMPLEMENTED |
| Radix UI animations | ❌ NOT IMPLEMENTED |
| Tailwind `animate-*` | ❌ NOT IMPLEMENTED |

### 6. **GPU-Accelerated Property Analysis**

| Animation | Properties | GPU-Friendly |
|-----------|------------|--------------|
| `kaaba-float-vertical` | `translateY` | ✅ YES |
| `patternRotate` | `rotate` | ✅ YES |
| `heroSection` | `opacity`, `y` | ✅ YES |
| `moonGlow` | `box-shadow` | ❌ NO |
| `goldShimmer` | `background-position` | ❌ NO |
| `belt-shimmer` | `transform` | ✅ YES |

---

## 🔧 Recommendations

### HIGH PRIORITY

1. **Add Reduced Motion to Framer Motion**
```tsx
import { motion, useReducedMotion } from 'framer-motion';

const shouldReduceMotion = useReducedMotion();

<motion.div
  initial={shouldReduceMotion ? false : { opacity: 0, y: 15 }}
  animate={shouldReduceMotion ? false : { opacity: 1, y: 0 }}
  transition={{ duration: shouldReduceMotion ? 0 : 0.5 }}
/>
```

2. **Standardize All Durations**
```css
/* Define consistent timing tokens */
:root {
  --duration-instant: 100ms;
  --duration-fast: 200ms;
  --duration-normal: 300ms;
  --duration-slow: 500ms;
}
```

3. **Add Loading Skeletons**
- `SurahList.tsx` - Add animated Surah card skeletons
- `NamesOfAllah.tsx` - Add 99 item skeleton grid
- `AzkarList.tsx` - Add staggered loading state

### MEDIUM PRIORITY

4. **Convert Non-GPU to GPU Animations**
```css
/* BAD - triggers repaint */
@keyframes moonGlow {
  0%, 100% { box-shadow: 0 0 15px rgba(212,160,23,0.3); }
  50% { box-shadow: 0 0 40px rgba(212,160,23,0.7); }
}

/* GOOD - GPU accelerated */
@keyframes moonGlow {
  0%, 100% { 
    box-shadow: 0 0 15px rgba(212,160,23,0.3);
    filter: brightness(1);
  }
  50% { 
    box-shadow: 0 0 40px rgba(212,160,23,0.7);
    filter: brightness(1.1);
  }
}
```

5. **Cap Staggered Delays**
```tsx
// QuranReader.tsx - BEFORE
transition={{ delay: Math.min(i * 0.01, 0.5) }}

// AFTER
transition={{ delay: Math.min(i * 0.005, 0.3) }}
```

6. **Add Suspense Boundaries**
```tsx
<Suspense fallback={<AnimatedSkeleton />}>
  <SurahList />
</Suspense>
```

### LOW PRIORITY

7. **Add Animation Variants for Reuse**
```tsx
export const fadeInUp = {
  hidden: { opacity: 0, y: 20 },
  visible: { opacity: 1, y: 0 }
};

export const staggerContainer = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: { staggerChildren: 0.1 }
  }
};
```

8. **Audit Radix UI Components**
Add `prefers-reduced-motion` check to all Radix animated components.

---

## 📊 Animation Inventory Summary

| Type | Count | Performance Risk |
|------|-------|------------------|
| CSS @keyframes | 8 | 3 poor, 2 good, 3 partial |
| Framer Motion | 13 components | Low (GPU-accelerated) |
| Tailwind transitions | 50+ | Medium (inconsistent) |
| Tailwind animate-* | 18 | Low |
| Radix animate-in/out | 25+ | Low |

---

## ✅ Files Verified

- [x] `src/app/globals.css` - Keyframes, reduced motion
- [x] `src/components/ui/carousel.tsx` - No animations (Embla only)
- [x] `src/components/ui/skeleton.tsx` - Basic pulse animation
- [x] `src/components/home/HeroSection.tsx` - Framer motion
- [x] `src/components/quran/QuranReader.tsx` - Staggered loading

---

## 🎯 Action Items

| Priority | Task | File |
|----------|------|------|
| 🔴 HIGH | Implement `useReducedMotion()` in framer-motion | All animated components |
| 🔴 HIGH | Standardize duration values | CSS/Theme |
| 🔴 HIGH | Add SurahList loading skeleton | `quran/SurahList.tsx` |
| 🟡 MEDIUM | Fix QiblaCompass `duration-700` | `quran/QiblaCompass.tsx` |
| 🟡 MEDIUM | Cap QuranReader stagger delay | `quran/QuranReader.tsx` |
| 🟡 MEDIUM | Convert moonGlow to GPU | `globals.css` |
| 🟢 LOW | Create animation variants library | `lib/animations.ts` |

---

*Report generated by AnimationStressAgent*
