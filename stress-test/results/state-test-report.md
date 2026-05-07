# State Management Stress Test Report

**Date:** 2026-05-06
**Project:** /home/arch/Downloads/old
**Agent:** StateStressAgent

---

## Store Inventory

| Store | Persistence | Size Risk | Subscriptions |
| useAppStore | None | Low | 173 usages |
| useSettingsStore | localStorage | Medium | High |
| useQuranStore | localStorage | HIGH | Medium |
| useSalawatStore | localStorage | Low | Low |
| useQuranCache | localStorage | CRITICAL | Low |
| React Query | In-Memory | Medium | - |

## State Flow Analysis

### useAppStore (UNPERSISTED)
- activeTab, activeView, viewHistory (max 20)
- quranView, quranMode, isAppReady, isSplashComplete

ISSUES: No persistence, viewHistory grows unboundedly, .getState() calls bypass re-renders

### useSettingsStore (PERSISTED)
- theme, language, prayerMethod, madhab, reciterId
- location, adhan, salawat, prayerReminder settings

ISSUES: HYDRATION BUG - onRehydrateStorage calls setState() outside React lifecycle, .getState() used in hooks

### useQuranStore (PERSISTED)
- currentSurah, currentAyah, lastRead positions
- bookmarks[] max 100 entries

ISSUES: Bookmarks with timestamps bloat localStorage, isBookmarked() O(n) scan

### useSalawatStore (PERSISTED)
- count, todayCount, target, totalSessions, streak

ISSUES: Relatively clean

### useQuranCache (PERSISTED - CRITICAL)
- pages Record, surahs, MAX_PAGES=50

ISSUES: CRITICAL - Each page ~5KB full text, MAX_PAGES only in-memory, NO localStorage eviction, will cause QuotaExceededError

## Direct State Access Violations

.getState() calls found in:
- QuickActionsGrid.tsx, useAdhanPlayer.ts, usePrayerReminder.ts, useQuranAudio.ts

Impact: Components wont re-render when state changes from other sources.

## Performance Concerns

CRITICAL: QuranCache localStorage unbounded growth, settings hydration race condition

HIGH: Missing selectors causes universal re-renders, bookmarks persistence no debouncing, QueryClient in useState

## Memory Leak Risks

Low: QuranCache Object.keys(), AppStore viewHistory
Medium: Settings no unsubscribe, React Query not cleaned

## Recommendations

Priority 1: Fix QuranCache storage eviction, fix hydration race, replace .getState() with selectors

Priority 2: Add selectors, fix QueryClient singleton, add bookmark debouncing

Priority 3: Use IndexedDB for Quran data, add devtools, split stores

## Summary Score

Persistence Safety: 2/5
Performance: 3/5
Memory Safety: 3/5
Re-render Optimization: 1/5
Type Safety: 4/5
Overall: 2.6/5 - ATTENTION NEEDED

Key Priority: Fix QuranCache overflow and hydration race immediately.
