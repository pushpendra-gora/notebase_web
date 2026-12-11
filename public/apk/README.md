# NoteBase Android APKs

Place both Android APK files inside this folder (`public/apk/`), commit, and push to GitHub:

1. **Student App APK**: e.g. `NoteBase-v1.0.0.apk` (any `.apk` without `coordinator` or `admin` in its name)
2. **Coordinator App APK**: e.g. `NoteBase-Coordinator-v1.0.0.apk` (any `.apk` containing `coordinator` or `admin` in its name)

## Automatic Latest-APK Detection (Zero Code Edits)

Whenever you commit a new APK to `public/apk/` and Vercel redeploys:

- **Replace the existing APK** OR **commit a new version filename** (for example `NoteBase-v1.2.0.apk` or `NoteBase-Coordinator-v1.2.0.apk`).
- During the build, `/apk/latest.json` is automatically generated with the newest Student APK, newest Coordinator APK, real file size, version label, and a SHA-256 content hash.
- Browser and CDN caches are bypassed automatically (`Cache-Control: no-cache, no-store, must-revalidate` + content hash query string), so clicking **Download APK** always downloads the newly committed file.
