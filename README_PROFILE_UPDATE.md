# Consultly — Profile, Calendar and Functional Colour Update

Based on the Emergency Integration version of the Consultly portal merged for D4. This is an additive patch, not a fresh project or database dump. If your repository has been updated since that integration, compare the changed files before replacing them.

## Changes
- Separate read-only My Profile and Edit Profile views for student and lecturer, keeping existing profile page URLs and both role-specific menus.
- Real existing account information, role-specific academic/office details, and a personal monthly calendar with date navigation and a daily agenda. The student calendar combines weekly classes and booking records; the lecturer calendar combines published availability, bookings and blocked dates.
- Upload/remove profile photo. The browser creates a 512×512 JPEG; the server validates and re-encodes it before storing it in MySQL. No original photo is stored in Git or an upload folder. Save photo and Save changes are separate actions; account identifiers are read-only.
- Real profile photo in the account dropdown, own profile, lecturer search, consultation requests and booking cards, including a read-only participant profile dialog. Ollie remains the default.
- Photo access is restricted to the signed-in user's own photo and the relevant consultation context: students can see lecturer directory photos; lecturers can see photos of students associated with their bookings. Other users' private account email and calendar are not exposed by participant dialogs. Refresh the page to see updates made in another session.
- Navy and lavender brand retained. Colour semantics: green positive/available, amber waiting/reserved, blue completed/information, red rejected/cancelled/unavailable, purple classes/online/info, slate past/neutral. Text status labels remain visible.

## 1. Prepare a branch
Preserve your local database configuration outside the repository (never commit credentials or local-only names).
In GitHub Desktop, safely put any pending changes aside, switch to main, then Fetch/Pull origin. Create a new branch, e.g. `feature/profile-calendar`, from updated main. If switching/pulling would overwrite outstanding changes, stop and back up those changes first.

## 2. Apply the patch
Extract the ZIP and copy its contents to the existing Consultly repository root. Merge folders; replace matching files from this patch only. Do not delete the existing Testing folder. It reuses the existing Ollie asset, login and database connection configuration. No `db.php` is included.
The new files `database/migrations/001_user_profile_photo.sql` and `tests/profile-portal.test.cjs` should stay outside the hosted Testing folder.

## 3. Migrate the database
1. Start XAMPP Apache and MySQL and back up the local Consultly database privately using phpMyAdmin Export.
2. Open the **database being used by the app** (for Sai this was `consultly_sync_test`, as configured in Testing/api/db.php).
3. Click Import and select `database/migrations/001_user_profile_photo.sql`.
4. Click Go; verify the new `user_profile_photo` table appears (14 tables instead of 13). Existing booking, slot, notification and user tables are unchanged. Do not reimport the baseline SQL or drop any tables.
5. Verify your local db configuration still points to the right database. The patch works without the new table, but uploads are disabled until the migration is applied.

The upload endpoint requires PHP 8.1+ with mysqli and GD (JPEG support). If the app specifically reports GD is missing, in XAMPP open Apache > Config > PHP (php.ini), find `;extension=gd`, remove the leading semicolon if present, save and restart Apache. Do not alter production PHP settings without the hosting owner.

## 4. Test locally, then commit
Open the existing Consultly localhost login URL. Hard refresh (Ctrl+Shift+R) if needed. Use a regular browser session for one role and Incognito for the other. Use demo accounts and non-sensitive test photos.

- TC-P01: View profile shows existing name, ID, role-specific fields; no editing form.
- TC-P02: Select calendar dates and navigate months. Student sees classes/consultations; lecturer sees slots, bookings and unavailability.
- TC-P03: Edit profile, save a permitted information change, refresh and verify the changed value persists.
- TC-P04: Edit profile > choose an image > Save photo. Verify header and profile photo update after refreshing. Inspect that user_profile_photo has a record for the correct userID (do not reveal/export photo bytes).
- TC-P05: Student photo is visible in that student's booking request when viewed by their lecturer, including View profile. Lecturer photo is visible in student Find consultation and View profile.
- TC-P06: Remove photo and confirm Ollie returns. Test an unsupported file and confirm it is rejected.
- TC-P07: Verify previous create-slot / request / approve / cancel workflow, notifications and history still work.
- TC-P08: Verify direct photo URL cannot expose a photo to a logged-out user or an unrelated lecturer.
- TC-P09: Verify calendar and status text remain usable at mobile widths; select dates using keyboard as well as mouse.

Optional automated UI mock checks: run `node tests/profile-portal.test.cjs` at repository root (requires Node.js). These are simulated data/API checks, not a replacement for live PHP/MySQL integration tests.

Suggested meaningful commits after testing:
- `Add shared profile photo storage migration` (migration)
- `Implement authenticated photo uploads and profile data` (consultly-api.php and profile-photo.php)
- `Separate profile views, display shared avatars and add calendar` (portal-live.js, portal-live.css and cache-version HTML updates)
- `Add profile workflow tests and setup notes` (tests and this guide)

Do not stage environment-specific db.php or private database exports. Push your feature branch and create a pull request only after checking the changed files and verifying the workflow.

## 5. Shared deployment
GitHub only shares code; it does not sync separate local databases. A shared server must use the same online database for all users. Once hosting is independently verified safe, its owner should privately back up and import the same additive migration into the hosted database, then deploy the updated Testing files while preserving the correct hosting db configuration. Do not sign in to a site that still displays a dangerous-site warning. Never share DB exports that contain personal profile photos or passwords.

## Verification performed for this patch
JavaScript syntax check, simulated rendering of all 16 existing portal pages, focused mock UI interactions for both profiles/calendars/photo submission/search and fallback, static PHP delimiter checks, and SQL column checks against a SQLite translation of the repository schema. The actual PHP/MySQL/GD runtime, browser visual layout, and hosted environment still need verification locally/on a trusted server.
