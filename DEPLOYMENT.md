# STEAV_AI — Public Hosting & Free GitHub Deployment Guide

## Important Note About "GitHub Free Hosting"
- **GitHub Pages alone** can only host static HTML/CSS/JS websites; it **cannot** run Node.js, MySQL, or store large MP4 video uploads (GitHub blocks files over 100 MB).
- To host **STEAV_AI** **100% FREE ($0/month)** from your GitHub repository so viewers can watch **24/7 even when your computer is turned off**, connect **GitHub** to free cloud tiers:
  1. **GitHub** — stores your source code (`render.yaml` + `Dockerfile` included).
  2. **Render.com (Free Web Service)** — builds from GitHub and runs the Website + API 24/7.
  3. **Aiven.io or TiDB Cloud (Free MySQL)** — free managed MySQL database (`DB_SSL=true`).
  4. **Cloudflare R2 (Free 10 GB storage + unlimited free bandwidth)** — stores your uploaded thumbnails & MP4 videos permanently so free Render restarts never erase your movies.

---

## Step-by-Step: Free 24/7 GitHub + Render + MySQL + Cloudflare R2

### Step 1: Push Code to GitHub
```powershell
cd c:\Movie
git init
git add .
git commit -m "STEAV_AI ready for free cloud hosting"
git branch -M main
git remote add origin https://github.com/YOUR_USERNAME/steav-ai.git
git push -u origin main
```

### Step 2: Create Free Managed MySQL Database
- Sign up free at **https://aiven.io** (Free MySQL plan) or **https://tidbcloud.com** (Free Serverless MySQL).
- Copy your **Host**, **Port**, **User**, **Password**, and **Database name**.

### Step 3: Create Free Video & Thumbnail Bucket (Cloudflare R2)
- Sign up free at **https://dash.cloudflare.com** → **R2 Object Storage** → **Create Bucket** (e.g. `steav-ai-media`).
- Enable **Public Development URL** (`https://pub-xxxx.r2.dev`) in bucket **Settings**.
- Go to **Manage R2 API Tokens → Create API Token** (`Object Read & Write`) and copy:
  - `S3_ENDPOINT`: `https://<ACCOUNT_ID>.r2.cloudflarestorage.com`
  - `S3_ACCESS_KEY_ID`
  - `S3_SECRET_ACCESS_KEY`
  - `S3_PUBLIC_BASE_URL`: `https://pub-xxxx.r2.dev`

### Step 4: Deploy Free on Render from GitHub
1. Sign up free at **https://render.com** with your GitHub account.
2. Click **New → Blueprint** (or **New → Web Service**), select your `steav-ai` GitHub repo (Render reads `render.yaml` and `Dockerfile` automatically).
3. Fill in the MySQL (`DB_*`), Cloudflare R2 (`S3_*`), and `ADMIN_PASSWORD` environment variables.
4. Deploy! On first startup, `STEAV_AI` automatically creates all MySQL tables and sample data, and serves your public `https://....onrender.com` URL **24/7 even when your PC is off**.

---

## Alternative: Instant Link From Your PC (While PC Is On)
```powershell
npm run start:public
ngrok http 5000
```

## Alternative: 24/7 Paid VPS with Docker ($4–$6/month, All-in-One)
```bash
docker compose up -d --build
```
