# 📷 Fotos do Evento – Event Photo Capture App

A mobile-first web application that lets event guests take photos with a custom **moldura** (frame) overlay, auto-uploads them to **Firebase**, and shows a **real-time gallery** so everyone can see every photo the moment it is taken.

---

## ✨ Features

| Feature | Details |
|---|---|
| 📷 Camera with frame | Custom PNG moldura overlaid on live camera feed |
| 📸 Capture with countdown | 3-second countdown + flash effect |
| 📤 Auto-upload | Photos uploaded to Firebase Storage automatically |
| 👀 Real-time gallery | Gallery updates live via Firebase Realtime Database |
| ⬇️ Download | Every photo has a download button |
| 🔗 Unique event URL | Each event has its own URL and frame |
| 📱 Responsive | Mobile-first design, works on any device |

---

## 🗂️ File Structure

```
/
├── index.html   — Main page (camera + gallery)
├── app.js       — Camera logic, Firebase integration, gallery
├── style.css    — Responsive design
├── config.js    — Firebase config + event frame mapping
└── README.md    — This file
```

---

## 🚀 Quick Start

### 1. Create a Firebase project

1. Go to [https://console.firebase.google.com](https://console.firebase.google.com)
2. Click **Add project** and follow the wizard.
3. In **Project settings → Your apps**, click **Web** (`</>`), register the app and copy the `firebaseConfig` object.

### 2. Enable Firebase services

Inside your Firebase project:

- **Storage** → Build → Storage → Get started (choose a region, start in test mode for now)
- **Realtime Database** → Build → Realtime Database → Create database (start in test mode)

### 3. Configure `config.js`

Open `config.js` and replace the placeholder values with your real Firebase credentials:

```js
const firebaseConfig = {
  apiKey:            "YOUR_API_KEY",
  authDomain:        "YOUR_PROJECT_ID.firebaseapp.com",
  databaseURL:       "https://YOUR_PROJECT_ID-default-rtdb.firebaseio.com",
  projectId:         "YOUR_PROJECT_ID",
  storageBucket:     "YOUR_PROJECT_ID.firebasestorage.app",
  messagingSenderId: "YOUR_MESSAGING_SENDER_ID",
  appId:             "YOUR_APP_ID",
};
```

### 4. Upload molduras (frames) to Firebase Storage

For each event:

1. Prepare a **PNG file with a transparent background** (e.g. `casamento-2025.png`).
2. Go to **Firebase Console → Storage → Upload file** and place it inside a `molduras/` folder.
3. Click the file → **Copy download URL**.
4. Add it to `eventFrames` in `config.js`:

```js
const eventFrames = {
  "casamento-2025": "https://firebasestorage.googleapis.com/v0/b/YOUR_PROJECT_ID.appspot.com/o/molduras%2Fcasamento-2025.png?alt=media&token=...",
  "festa-joao":     "https://firebasestorage.googleapis.com/.../molduras%2Ffesta-joao.png?alt=media&token=...",
};
```

> **Tip:** If an event ID is not found in `eventFrames`, a decorative CSS border is used as a fallback frame.

### 5. Deploy

You can host these four static files on any hosting platform:

| Platform | How |
|---|---|
| **Firebase Hosting** | `firebase deploy` |
| **GitHub Pages** | Push to `gh-pages` branch |
| **Vercel / Netlify** | Drag-and-drop the folder |

This repository already includes static-hosting configs for the most common options:

- `firebase.json` → rewrite `/foto/**` to `index.html`
- `netlify.toml` → Netlify redirect for `/foto/*`
- `vercel.json` → Vercel rewrite for `/foto/*`
- `404.html` → GitHub Pages fallback redirect for direct event links

---

## 🔗 URL Structure

```
https://yourdomain.com/foto/<eventId>
```

| Example URL | Event |
|---|---|
| `/foto/casamento-2025` | Wedding 2025 |
| `/foto/festa-joao` | João's party |
| `/foto/formatura-engenharia` | Engineering graduation |

The `<eventId>` in the URL is used to:
- Look up the correct moldura in `config.js → eventFrames`
- Store / read photos in Firebase at `eventos/<eventId>/fotos`

If your host serves static files directly, make sure `/foto/<eventId>` rewrites to `index.html` (or uses the included fallback files/configs above), otherwise opening an event link directly may return 404.

---

## 🔒 Firebase Security Rules (recommended before going live)

### Storage rules

```
rules_version = '2';
service firebase.storage {
  match /b/{bucket}/o {
    match /eventos/{eventId}/{allPaths=**} {
      allow read: if true;
      allow write: if request.resource.size < 10 * 1024 * 1024
                   && request.resource.contentType.matches('image/.*');
    }
    match /molduras/{allPaths=**} {
      allow read: if true;
      allow write: if false;
    }
  }
}
```

### Realtime Database rules

```json
{
  "rules": {
    "eventos": {
      "$eventId": {
        "fotos": {
          ".read": true,
          ".write": true
        }
      }
    }
  }
}
```

---

## 🎨 Customising the design

All styles are in `style.css`. Key areas you can tweak:

| Selector / property | Purpose |
|---|---|
| `header` gradient | Brand colours |
| `#e94560` (accent red) | Button / accent colour |
| `#camera-wrapper` aspect-ratio | Frame shape (default 3:4 portrait) |
| `.gallery-item` aspect-ratio | Gallery thumbnail shape |

---

## ❓ FAQ

**Q: The camera doesn't open.**
A: The browser requires HTTPS (or `localhost`) to access the camera. Make sure your site is served over HTTPS.

**Q: The moldura PNG doesn't appear.**
A: Check that the file is publicly accessible in Firebase Storage and that the URL in `config.js` is correct.

**Q: Photos don't appear in the gallery.**
A: Verify that Realtime Database is enabled and the rules allow reads/writes for `eventos/<eventId>/fotos`.

**Q: How do I add a new event?**
A: Upload the moldura PNG → copy its URL → add an entry to `eventFrames` in `config.js` → share the URL `/foto/<eventId>` with guests. That's it!
