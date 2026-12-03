# STEAV_AI — 100% Free Hosting Guide (No Credit Card / No PayPal Required)

## Recommended $0 / No-Card Stack
1. **GitHub** — Hosts your source code (`chongyean742-arch/STEAV_AI`).
2. **TiDB Cloud Serverless** (`https://tidbcloud.com`) — Free 5 GB MySQL database (**no credit card required**).
3. **Render Free Web Service** (`https://render.com`) — Builds from GitHub via `render.yaml` + `Dockerfile` (**no credit card required**).
4. **Media Storage (2 Card-Free Options):**
   - **Option 1 (Default `STORAGE_DRIVER=local` + External Video/Image URLs):**
     Upload your MP4 videos (up to 2 GB each!) to **GitHub Releases** (on a public repo) or **Internet Archive (`archive.org`)** / any direct `.mp4` link and paste the URL right into **Admin → Add Story / Upload Episode**. Because the URLs are saved in TiDB Cloud MySQL, your movies never disappear even when Render Free restarts!
   - **Option 2 (File Upload directly in Admin):**
     Direct file upload in Admin also works with `STORAGE_DRIVER=local` while the Render container is awake (note: Render Free local disk resets on sleep/redeploy unless you paste external URLs or configure `STORAGE_DRIVER=s3` with an S3/R2/B2 bucket later).

---

## Step-by-Step Setup

### Step 1: Create TiDB Cloud Free MySQL
1. Sign up at **https://tidbcloud.com** → click **Create Resource** → choose **Starter / Serverless ($0)**.
2. Choose **Singapore (`ap-southeast-1`)** → click **Create**.
3. Click **Connect** → **Generate Password** and save:
   - `DB_HOST` (e.g. `gateway01.ap-southeast-1.prod.aws.tidbcloud.com`)
   - `DB_PORT` = `4000`
   - `DB_USER` (e.g. `xxxx.root`)
   - `DB_PASSWORD`
   - `DB_NAME` = `test` (or create `story_hub`)

### Step 2: Deploy Free on Render from GitHub
1. Sign in at **https://render.com** using your **GitHub** account.
2. Click **New + → Blueprint** and select **`chongyean742-arch/STEAV_AI`**.
3. Fill in `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME`, and `ADMIN_PASSWORD`.
4. Click **Apply** and wait ~3–5 minutes for Docker build & startup.
5. Open your generated `https://....onrender.com` URL!

---

## Alternative: Instant Link From Your PC (While PC Is On)
```powershell
npm run start:public
ngrok http 5000
```

## Alternative: 24/7 VPS with Docker
```bash
docker compose up -d --build
```
