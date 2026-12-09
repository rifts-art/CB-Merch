# CBMerch — Community-Managed Digital Resource Marketplace

**Parent Community:** Chor Bazzar  
**Tagline:** Your Editing Resources. One Marketplace.

CBMerch is an admin-managed digital editing-resource marketplace for the Chor Bazzar community:
- **Free Twixtors (`/twixtors`)**: Free Twixtor clips with banners, image/video previews, and direct external HTTPS download links (Google Drive, MediaFire, Dropbox, MEGA, etc.).
- **Premium Resources (`/premium`)**: Paid CCs, Shake Presets, Effects, Editing Packs, and Other Editing Resources with INR pricing and a **Contact Admin** purchase flow.
- **Full Admin CMS (`/admin`)**: Authenticated administrators manage products, announcements, homepage content, banners/media HTTPS URLs, website text, and (for the Owner) team invitations and global contact settings.

---

## Architecture & Security

- **Frontend**: React + Vite + TypeScript + Tailwind CSS + Framer Motion (`dist/`)
- **Backend**: Netlify Functions (`netlify/functions/`) wired to `/api/*` via `netlify.toml` (and mirrored locally in `server.ts`)
- **Database**: Free Google Sheets via Google Sheets API v4 (Service Account JWT authentication, zero paid subscriptions)
- **Media**: Verified `https://` image & video URLs (no paid media CDN required)
- **Authentication & RBAC**:
  - Public visitors browse freely with read-only access to published content (`public-catalog` never exposes drafts, admin records, or premium links).
  - Server-side `scrypt` password hashing, timing-safe comparison, `HttpOnly` HMAC-SHA256 signed session cookies, and CSRF origin checks.
  - `OWNER`: Full control including `admin-team` invitations/role changes/removals and `site_settings` (`contact_destination_url`, brand title, maintenance message).
  - `ADMIN`: Manage Twixtors, Premium resources, Announcements, Homepage CMS, Website Text, and Media URLs.

---

## Google Sheets Database Setup (Free)

1. Go to [Google Cloud Console](https://console.cloud.google.com/) and create (or select) a free project.
2. Enable the **Google Sheets API** under **APIs & Services -> Library**.
3. Go to **APIs & Services -> Credentials -> Create Credentials -> Service Account**.
4. Open the Service Account -> **Keys -> Add Key -> Create new key -> JSON** and download the JSON file.
   - Note the `client_email` (`GOOGLE_SERVICE_ACCOUNT_EMAIL`) and `private_key` (`GOOGLE_PRIVATE_KEY`).
5. Create a new blank Google Spreadsheet in [Google Sheets](https://sheets.google.com/).
   - Copy its ID from the URL (`https://docs.google.com/spreadsheets/d/<GOOGLE_SHEET_ID>/edit`).
   - Click **Share** and give your `client_email` **Editor** access.
6. **Tabs & Headers**: On first request, CBMerch automatically creates any missing tabs and header rows:
   - `products`: `id | title | slug | description | category | product_type | price_inr | banner_path | external_download_url | media_json | is_published | created_at | updated_at`
   - `announcements`: `id | title | description | image_path | is_published | created_at | updated_at`
   - `site_content`: `content_key | content_value | content_type | updated_at | updated_by`
   - `site_settings`: `setting_key | setting_value | updated_at`
   - `admins`: `id | email | password_hash | role | invited_by | created_at`
   - `admin_invitations`: `id | email | role | invitation_token_hash | expires_at | accepted_at | invited_by | created_at`
   - `media_library`: `id | label | url | media_type | folder | created_at`

---

## Local Development

```bash
npm install
cp .env.example .env
```

Fill in `.env` with your Google Sheet ID, Service Account credentials, `ADMIN_SESSION_SECRET`, `OWNER_EMAIL`, and `OWNER_PASSWORD`, then run:

```bash
npm run dev
```

---

## Netlify Deployment Instructions (GitHub -> Netlify)

1. Push your repository to GitHub.
2. In **Netlify**, choose **Add new site -> Import an existing project** and connect your GitHub repository.
3. Build settings are auto-detected from `netlify.toml`:
   - **Build command**: `npm run build`
   - **Publish directory**: `dist`
   - **Functions directory**: `netlify/functions`
4. Under **Site configuration -> Environment variables**, add all 6 server-only variables:
   - `GOOGLE_SHEET_ID`
   - `GOOGLE_SERVICE_ACCOUNT_EMAIL`
   - `GOOGLE_PRIVATE_KEY` (paste the PEM string; escaped `\n` newlines are handled automatically)
   - `ADMIN_SESSION_SECRET` (any random 32+ character string)
   - `OWNER_EMAIL` (your primary owner email)
   - `OWNER_PASSWORD` (strong owner login password)
5. Trigger a deploy. Visit `/admin` to sign in with `OWNER_EMAIL` and `OWNER_PASSWORD`, configure your **Website Settings** contact destination, publish Twixtors/Premium resources, and invite additional administrators.
