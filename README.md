# CBMerch — Community-Managed Digital Resource Marketplace

**Parent Community:** Chor Bazzar  
**Tagline:** Your Editing Resources. One Marketplace.

CBMerch is an admin-managed digital editing-resource library for the Chor Bazzar community:
- **Free Twixtors (`/twixtors`)**: Free Twixtor clips with admin-uploaded banners, image/video previews, and direct external cloud-storage download links (Google Drive, MediaFire, Dropbox, MEGA, etc.).
- **Premium Resources (`/premium`)**: Paid CCs, Shake Presets, Effects, Editing Packs, and Other Editing Resources with INR pricing and a **Contact Admin** purchase flow.
- **Full Admin CMS (`/admin`)**: Authenticated administrators control homepage headings, banners, background images, announcements, website text, resource listings, and (for the Owner) team invitations and global contact settings.

---

## Security & Architecture

- **No Customer Accounts or Checkout**: Visitors browse freely without registering or logging in.
- **Protected Admin Dashboard (`/admin`)**: Authentication is handled by Supabase Auth and verified against `public.admins` (`OWNER` or `ADMIN`). Public administrator sign-up is disabled.
- **Role-Based Permissions (RLS)**:
  - `OWNER`: Full access including inviting/removing admins (`admin_invitations`, `admins`) and updating `site_settings` (contact destination, brand title, maintenance message).
  - `ADMIN`: Manage products, announcements, website CMS content (`site_content`), and media buckets (`product-banners`, `product-previews`, `site-media`).
- **Clean Public Failure Handling**: If Supabase credentials are omitted in a public deployment, visitors see a neutral unavailable-content message rather than technical configuration errors or fake demo products.

---

## Local Installation

```bash
npm install
cp .env.example .env
```

Set your Supabase project values in `.env`:

```env
VITE_SUPABASE_URL="https://YOUR_PROJECT_REF.supabase.co"
VITE_SUPABASE_ANON_KEY="YOUR_SUPABASE_ANON_KEY"
```

Start the development server:

```bash
npm run dev
```

---

## Supabase Backend Setup

### 1. Push Database Migrations & Storage Buckets

```bash
supabase link --project-ref YOUR_PROJECT_REF
supabase db push
```

This provisions:
- Tables: `products`, `product_media`, `announcements`, `site_content`, `admins`, `admin_invitations`, `site_settings`, `admin_audit_logs`
- Row Level Security policies on every table
- Storage buckets: `product-banners`, `product-previews`, `site-media`

### 2. Deploy the Admin Invitation Edge Function

```bash
supabase secrets set ADMIN_INVITE_SECRET="$(openssl rand -hex 32)"
supabase secrets set ALLOWED_ORIGIN="https://your-production-domain.com"
supabase functions deploy invite-admin
```

### 3. Provision the Initial Owner Account

Create your first owner user in **Supabase Dashboard -> Authentication -> Users**, then promote that user's UUID in the SQL Editor:

```sql
INSERT INTO public.admins (auth_user_id, email, role)
VALUES ('YOUR_AUTH_USER_UUID', 'owner@yourdomain.com', 'OWNER');
```

Sign in at `/admin` to configure your Discord/contact destination under **Website Settings** and invite additional administrators under **Admin Management**.

---

## Frontend Deployment (Cloudflare Pages or Vercel)

- **Build command:** `npm run build`
- **Output directory:** `dist`
- **Environment variables:** `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`
- SPA fallback routing is preconfigured via `public/_redirects` (Cloudflare Pages) and `vercel.json` (Vercel).
