# UX Audit & Fix Plan — زاد مسلم (Zad Muslim)

## Audit Summary

4 subagents tested the app across all features by tracing user flows through the code:

| Agent | Area | Critical | Major | Minor |
|-------|------|----------|-------|-------|
| 1 | Prayer, Location & Notifications | 9 | 24 | 7 |
| 2 | Quran, Audio & Reading | 5 | 12 | 15 |
| 3 | Azkar, Hadith, Goals & Tasbeeh | 6 | 24 | 10 |
| 4 | Settings, PWA, Navigation & Overall | 8 | 18 | 12 |
| **Total** | | **28** | **78** | **44** |

---

## P0 — CRITICAL FIXES (Do First — Broken Features)

### P0-1: Wrong Prayer Times Silently Shown
**Agent 1** | Default location Mansoura loaded with zero warning. Users in other cities/countries see completely wrong times and trust them.
- `src/store/settings-store.ts` defaults to `31.0421, 31.3428` (Mansoura) with no visual indicator
- API fallback returns Jan 1, 2025 / Ramadan with `isFallback: true` but nothing checks it
- **Fix**: Show prominent "📍 Default Location" badge on hero. Add banner: "Prayer times may not be accurate for your area. Tap to set your location." Make fallback data clearly marked with "Estimated times" label.

### P0-2: Location Detection Dead Code
**Agent 1** | `useGeolocation.ts:282` checks for Cairo coordinates (`30.0444`) but store defaults to Mansoura (`31.0421`). The `isDefaultLocation` check is always `false` — auto-detect never triggers.
- **Fix**: Align the check with actual default coordinates, or remove the dead code entirely.

### P0-3: Azkar Counter Counts BACKWARDS
**Agent 3** | `AzkarList.tsx:42-54` decrements from `item.count` → 0. Progress ring starts at 100% and shrinks to 0%. Visually, "full" = "nothing done".
- **Fix**: Count UP from 0 → `item.count`. Progress ring: `(currentCount / item.count) * 100`.

### P0-4: Azkar & Tasbeeh Progress Not Persisted
**Agent 3** | Counters reset on every navigation. `AzkarList` re-initializes on remount. `TasbeehCounter` uses bare `useState(0)`.
- **Fix**: Persist azkar counters to localStorage (keyed by category + date). Persist tasbeeh count/rounds to zustand store with localStorage persistence.

### P0-5: Daily Goals Data Lost on Server Restart
**Agent 3** | `goals/route.ts:31` uses in-memory `Map`. Vercel serverless = cold start = all goals lost.
- **Fix**: Use Prisma SQLite for goals persistence (already has `DailyGoal` model in schema). Or switch to client-side IndexedDB like the rest of the app.

### P0-6: Qibla Compass — User Trapped
**Agent 3** | `QiblaCompass.tsx:219` uses `fixed inset-0 z-[999]` with no close button, no back handler, no escape key.
- **Fix**: Add close button (X), escape key handler, and respect the `SubViewWrapper` back button.

### P0-7: Hadith English Translations Are Placeholders
**Agent 3** | `bukhari-150.json` has `"Sahih Al-Bukhari Hadith 1"`, `"Sahih Al-Bukhari Hadith 2"` — not real translations.
- **Fix**: Either remove English toggle for hadith ("English coming soon") or source real translations.

### P0-8: Adhan Audio Blocked by Browser Autoplay Policy
**Agent 1** | Worker-triggered adhan fires without user gesture. Audio silently fails in backgrounded tabs.
- **Fix**: Pre-unlock audio on first user interaction. Show visible fallback notification when audio fails: "Tap to hear Adhan". Never rely solely on autoplay.

### P0-9: Countdown Progress Bar Visually Broken
**Agent 1** | Hardcoded 5-hour window (`5 * 60 * 60 * 1000`) for progress bar. Fajr→Dhuhr is 7+ hours in summer. Bar shows 100% or negative.
- **Fix**: Use actual time difference between current prayer and next prayer as the total window.

### P0-10: `prayerReminderBody` Translation Crash
**Agent 1** | `usePrayerReminder.ts:119` does `t.prayerReminderBody.replace(...)` but `prayerReminderBody` doesn't exist in TRANSLATIONS — runtime crash.
- **Fix**: Add missing translation keys to `constants.ts`.

### P0-11: Bookmark & Last-Read Track Wrong Ayah
**Agent 2** | `MushafView.tsx:612` bookmarks `data.ayahs[0]` (first on page), not where user is. Last-read always records first ayah of surah.
- **Fix**: Bookmark the last-viewed ayah or the ayah at the center of viewport. Last-read should save exact ayah, not surah start.

### P0-12: Quran Tab Dead Code — SurahList & QuranReader Unreachable
**Agent 2** | `page.tsx:175` renders only `MushafView`. `SurahList` and `QuranReader` are entire components that can never be reached.
- **Fix**: Either wire them into the tab flow or remove them. If keeping, add a `quranView` state switch in the tab.

### P0-13: iOS Notifications Never Fire
**Agent 4** | `periodicSync` (sw.ts) is Chromium-only. No fallback for iOS Safari. Cron endpoint (`/api/push/cron`) is never called automatically.
- **Fix**: Add client-side `setInterval` check when tab is open as fallback. Document that Vercel cron must be configured for push notifications.

### P0-14: `maximumScale: 1` Violates WCAG
**Agent 4** | `layout.tsx:27` prevents users from zooming. WCAG 2.1 Level AA violation.
- **Fix**: Change to `maximumScale: 5` or remove entirely.

### P0-15: No Error Boundary — Single Crash Whitescreens App
**Agent 4** | Zero `<ErrorBoundary>` anywhere. Any component error = full white screen.
- **Fix**: Add React Error Boundary at the top of `page.tsx` and around major feature sections.

---

## P1 — MAJOR FIXES (High Impact UX)

### P1-1: Location Overlay Disappears Forever After Dismiss
**Agent 1** | Once "Later" is tapped, overlay never returns. No visible way to set location from prayer/home tabs.
- **Fix**: Add "📍 Set Location" button to hero section and prayer tab header.

### P1-2: IP Geolocation Uses HTTP (Blocked on HTTPS)
**Agent 1** | `http://ip-api.com/json/` — mixed content blocked on Vercel (HTTPS).
- **Fix**: Use `https://ip-api.com/json/` or a HTTPS-compatible fallback.

### P1-3: Popular Cities Are All Egyptian
**Agent 1** | 8 cities in `LocationPrompt.tsx` — all in Egypt. Global app with no global cities.
- **Fix**: Add at least 15-20 major Muslim cities worldwide (Mecca, Medina, Istanbul, Jakarta, Kuala Lumpur, Dhaka, Cairo, London, etc.).

### P1-4: Prayer Names Always Arabic Even in English Mode
**Agent 1** | `PrayerTimes.tsx:127` always shows Arabic names. The `name` (English) field from `PRAYER_META` is never used.
- **Fix**: Use `language === 'ar' ? nameAr : name` for prayer labels.

### P1-5: Adhan Falls Back to Synth Tones Silently
**Agent 1** | If audio files don't exist, plays C5/E5/G5 sine waves — NOT a real adhan. No user notification.
- **Fix**: Show banner "Adhan audio unavailable — using notification sound instead" if fallback triggers.

### P1-6: No Adhan Volume Control
**Agent 1** | Volume hardcoded at 90% in `useAdhanPlayer.ts:167`.
- **Fix**: Add volume slider to Settings > Prayer section. Persist to settings store.

### P1-7: Notification Permission Requested at Trigger Time
**Agent 1** | Browser permission prompt fires exactly when reminder should trigger. If denied, reminder lost.
- **Fix**: Request permission proactively on first app load or when user enables reminders in settings.

### P1-8: Prayer Tab Has No Actions
**Agent 1** | Only shows countdown + 5 times. No location change, refresh, settings, or notification toggle.
- **Fix**: Add action buttons: refresh, change location, toggle adhan, view monthly calendar.

### P1-9: Two Independent Countdown Timers Desync
**Agent 1** | `CountdownTimer.tsx` and `NextPrayerCard.tsx` each run their own `setInterval`. Can show different values.
- **Fix**: Use a shared countdown hook that both components subscribe to.

### P1-10: Quran No Translation in Primary Reading Mode
**Agent 2** | `MushafView` has zero translation support. Only `QuranReader` (unreachable) shows translations.
- **Fix**: Add translation toggle to MushafView toolbar. Fetch translation alongside Arabic text.

### P1-11: Quran No Font-Size Control in UI
**Agent 2** | Font size setting exists but no way to change it from the Quran tab. Must go to Settings.
- **Fix**: Add font-size +/- buttons to MushafView toolbar.

### P1-12: Audio Stops on Page Navigation
**Agent 2** | `goNextPage` and `goPrevPage` call `stop()` — kills audio on every page turn.
- **Fix**: Continue audio playback across page turns. Only stop if user navigates away from Quran tab.

### P1-13: No Mini-Player When Audio Plays on Other Tabs
**Agent 2** | Audio continues but zero UI indication if user leaves Quran tab.
- **Fix**: Add a mini-player bar at the bottom (above bottom nav) when audio is playing.

### P1-14: Audio Silently Skips Failed Ayahs
**Agent 2** | `useQuranAudio.ts:97-101` skips ayahs on error with no user notification. After 3 errors, stops entirely.
- **Fix**: Show toast "Audio unavailable for some ayahs" when errors occur.

### P1-15: No Bookmarks Browser
**Agent 2** | Store supports bookmarks but no component renders a bookmarks list.
- **Fix**: Add a bookmarks view accessible from MushafView toolbar or More menu.

### P1-16: Hadith "Daily" Changes Every Load
**Agent 3** | `hadith/route.ts:108` picks random hadith on every fetch. Label "حديث اليوم" is misleading.
- **Fix**: Seed random with today's date so it stays consistent for 24 hours.

### P1-17: 5 of 6 Hadith Collections Are Empty
**Agent 3** | Muslim, Abu Dawud, Tirmidhi, Nasa'i, Ibn Majah show hadith counts but return `notAvailable: true`.
- **Fix**: Remove counts from UI for unavailable collections. Show "Coming Soon" badge on the cards instead of showing numbers.

### P1-18: Hadith Wall-of-Text Rendering
**Agent 3** | 2000+ character hadiths render with no line breaks on mobile.
- **Fix**: Add `max-lines` truncation with "Read more" expand button.

### P1-19: Goals RTL Hardcoded in English Mode
**Agent 3** | `DailyGoals.tsx:492` has `dir="rtl"` hardcoded. English users see right-aligned UI.
- **Fix**: Use `dir={language === 'ar' ? 'rtl' : 'ltr'}`.

### P1-20: Goals Save Errors Silently Swallowed
**Agent 3** | `.catch(() => { /* ignore */ })` — user changes lost with no notification.
- **Fix**: Show toast "Failed to save changes" on error. Retry on reconnect.

### P1-21: Goals & Salawat Counter Not Connected
**Agent 3** | Separate tracking — salawat count in Daily Goals never updates from SalawatCounter.
- **Fix**: Sync salawat store `todayCount` with goals `salawatCount` field.

### P1-22: Settings Sections All Expanded by Default
**Agent 4** | Wall of settings with no structure.
- **Fix**: Collapse all sections except "Language" by default.

### P1-23: Reset Settings Has No Confirmation
**Agent 4** | One tap = all settings lost. No toast, no undo.
- **Fix**: Add confirmation dialog with "Are you sure? This cannot be undone."

### P1-24: Adhan Preview Keeps Playing After Leaving Settings
**Agent 4** | No cleanup when user navigates away from settings.
- **Fix**: Stop preview audio on component unmount.

### P1-25: `maximumScale: 1` Blocks Text Zoom
**Agent 4** | WCAG 2.1 AA violation at `layout.tsx:27`.
- **Fix**: Set `maximumScale: 5`.

### P1-26: Navigation State Lost on Tab Switch
**Agent 4** | `app-store.ts:37-44` resets `viewHistory` and sub-views on tab change.
- **Fix**: Preserve sub-view state per tab. Don't reset `moreView` when switching away.

### P1-27: No Offline Indicator
**Agents 1, 4** | User has no idea when data is stale or when app is offline.
- **Fix**: Add a persistent offline banner at the top of the app when `navigator.onLine === false`.

### P1-28: Browser History Doesn't Work for Sub-Views
**Agent 4** | `setMoreView` doesn't update URL. Browser back button does nothing.
- **Fix**: Use URL query params for sub-views (`?view=settings`) and listen to `popstate`.

---

## P2 — MINOR / NICE-TO-HAVE

| ID | Issue | Area |
|----|-------|------|
| P2-1 | Sunrise missing from prayer tab list | Prayer |
| P2-2 | Past prayers too dim (30% opacity) | Prayer |
| P2-3 | Reminder toast has hardcoded English in Arabic mode | Prayer |
| P2-4 | No per-prayer reminder control | Prayer |
| P2-5 | Adhan toast dismisses while audio continues | Prayer |
| P2-6 | No haptic feedback on counting features | Azkar/Tasbeeh |
| P2-7 | Azkar reset button has no confirmation | Azkar |
| P2-8 | Tasbeeh tap target too small (80×80px) | Tasbeeh |
| P2-9 | Tasbeeh target change resets progress | Tasbeeh |
| P2-10 | No summary when all adhkar in category complete | Azkar |
| P2-11 | Hadith narrator field wrong (compiler not narrator) | Hadith |
| P2-12 | Hadith share silently falls back to clipboard | Hadith |
| P2-13 | Names of Allah share button does nothing | Names |
| P2-14 | Names of Allah fake 1s loading delay | Names |
| P2-15 | Hijri calendar 30-day month drift | Calendar |
| P2-16 | Radio share sends wrong URL | Radio |
| P2-17 | Quick actions use unnecessary dynamic imports | Home |
| P2-18 | Language toggle direction is inverted vs standard | Settings |
| P2-19 | Settings version string hardcoded in Arabic | Settings |
| P2-20 | City search race condition (no AbortController) | Settings |
| P2-21 | Splash screen has no skip button | Splash |
| P2-22 | Skip navigation link is Arabic-only | Accessibility |
| P2-23 | Focus outline invisible on gold elements | Accessibility |
| P2-24 | BottomNav tabs not keyboard-navigable | Accessibility |
| P2-25 | Duplicate CSS blocks in globals.css | Styling |
| P2-26 | Web Worker ticks every second for once-daily event | Performance |
| P2-27 | `ignoreBuildErrors: true` in next.config | Build |
| P2-28 | `images.remotePatterns` allows all origins | Security |
| P2-29 | Settings store has no versioning/migration | State |
| P2-30 | No bookmarks browser in Quran | Quran |
| P2-31 | No ayah search | Quran |
| P2-32 | No repeat/replay for memorization | Quran |
| P2-33 | No word-by-word translation | Quran |
| P2-34 | No audio download for offline | Quran |

---

## Recommended Fix Order

### Phase 1: Broken → Working (P0 items, 1-2 weeks)
1. P0-3 Azkar counter direction + P0-4 persistence (quick fix, high visibility)
2. P0-1 Wrong prayer times warning + P0-2 location dead code
3. P0-6 Qibla compass close button (1-line fix)
4. P0-10 Translation crash (1-line fix)
5. P0-14 `maximumScale` (1-line fix)
6. P0-8 Adhan autoplay fallback
7. P0-9 Progress bar total window
8. P0-5 Goals persistence (Prisma migration)
9. P0-11 Bookmark/last-read fix
10. P0-12 Quran dead code cleanup
11. P0-7 Hadith English placeholder
12. P0-13 iOS notification fallback
13. P0-15 Error boundary

### Phase 2: Major UX Improvements (P1 items, 2-3 weeks)
Grouped by feature:
- **Prayer/Location**: P1-1, P1-2, P1-3, P1-4, P1-8, P1-9, P1-27
- **Quran**: P1-10, P1-11, P1-12, P1-13, P1-14, P1-15
- **Hadith/Goals**: P1-16, P1-17, P1-18, P1-19, P1-20, P1-21
- **Settings/Nav**: P1-22, P1-23, P1-24, P1-26, P1-28
- **Audio**: P1-5, P1-6, P1-7

### Phase 3: Polish (P2 items, ongoing)
Pick high-impact ones first: P2-21 (splash skip), P2-18 (language toggle), P2-27 (build errors), P2-6 (haptic feedback)
