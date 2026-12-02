# Verve & Loom — Multi-Vendor Fashion & Lifestyle Marketplace

A complete, production-oriented multi-vendor fashion and lifestyle e-commerce application built with **React, TypeScript, Vite, Tailwind CSS, Redux Toolkit, React Router, Lucide React**, and **Supabase** (PostgreSQL, Auth, Storage, Edge Functions, and Row Level Security) with **Razorpay** and **Cash on Delivery (COD)** payments.

## Storefront

Storefront URL: [https://prernaingale501-bit.github.io/verve_loom/](https://prernaingale501-bit.github.io/verve_loom/)

To publish it the first time, enable **Settings → Pages → Build and deployment → Source: GitHub Actions** in the repository. The deployment workflow then publishes the site on pushes to `main`.

## Quick Setup Guide

1. **Install Dependencies**
   ```bash
   npm install
   ```

2. **Configure Environment Variables**
   Copy `.env.example` to `.env` and fill in your Supabase & Razorpay keys:
   ```bash
   cp .env.example .env
   ```

3. **Run Database Migrations in Supabase**
   Execute the SQL files in `supabase/migrations/` in order (`00001` → `00004`) via Supabase SQL Editor or `supabase db push`.

4. **Deploy Supabase Edge Functions**
   ```bash
   supabase secrets set RAZORPAY_KEY_ID=rzp_test_... RAZORPAY_KEY_SECRET=...
   supabase functions deploy create-order
   supabase functions deploy create-razorpay-order
   supabase functions deploy verify-razorpay-payment
   supabase functions deploy vendor-approval
   supabase functions deploy process-payout
   ```

5. **Seed Demo Users & Fashion Catalog**
   ```bash
   VITE_SUPABASE_URL=https://your-ref.supabase.co SUPABASE_SERVICE_ROLE_KEY=your-service-key npm run seed:demo
   ```

6. **Run the Application**
   ```bash
   npm run dev
   ```
