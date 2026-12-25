# HR Connect Pro

ប្រព័ន្ធគ្រប់គ្រងធនធានមនុស្សឌីជីថលទំនើប (React + TypeScript + Vite + Express + Firebase/Firestore)។

## Run Locally

**Prerequisites:** Node.js `>= 20`

1. Install dependencies:
   ```bash
   npm install --legacy-peer-deps
   ```
2. Configure environment variables (copy `.env.example` to `.env` if needed).
3. Start development server:
   ```bash
   npm run dev
   ```
   Open http://localhost:3000

## Production Build & Start

```bash
npm run build
NODE_ENV=production npm start
```

## Deploy to Render / Railway / Cloud Run

Because this app uses Express API endpoints (`/api/auth/*`, `/api/accounts`, `/api/work-reports`), deploy it as a **Node.js Web Service** (included `render.yaml` Blueprint):

1. Connect the GitHub repository (`main` branch).
2. **Build Command:** `npm install --legacy-peer-deps && npm run build`
3. **Start Command:** `npm start`
4. **Environment Variables:**
   - `NODE_ENV=production`
   - `ADMIN_USERNAME`, `ADMIN_PASSWORD`, `SESSION_SECRET` (at least 32 random chars)
   - `DATA_DIR=/var/data/hr-connect-pro` (with a persistent disk mounted if using Render/Railway)
5. **Firebase Authorized Domains:** Add your deployed domain in **Firebase Console → Authentication → Settings → Authorized domains** so Google Sign-In works on the live URL.
