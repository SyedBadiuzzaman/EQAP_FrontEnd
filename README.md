# EQAP Frontend

React web app that shows price charts and AI predictions for stocks, cryptocurrencies, and commodities.

## What this does

This is the web interface for EQAP (Equinox Quantitative Analytics and Predictive Platform). You open it in your browser, select a stock or currency pair, pick a timeframe (1 minute, 1 hour, or 1 day), and click "Predict". The app calls the backend API, which returns an AI-generated price prediction. The app then displays the predicted price on an interactive chart.

## Requirements

- [ ] Node.js 18+
- [ ] npm or yarn
- [ ] The EQAP backend must be running (see backend README)
- [ ] Git

## Setup

### 1. Clone the repository

```bash
git clone https://github.com/your-username/eqap-frontend.git
cd eqap-frontend
```

### 2. Install dependencies

```bash
npm install
```

This downloads all React packages needed to run the app.

### 3. Connect to the backend

The frontend needs to know where the backend API is running. Create a file called `.env` in the root folder of the frontend (same level as `package.json`):

```
VITE_API_BASE_URL=http://localhost:8000
VITE_WS_BASE_URL=ws://localhost:8000
```

**Important:** Without this `.env` file, the app will load but predictions will fail with a "Connection refused" error.

If your backend is deployed online (for example, on Railway), replace the URLs:

```
VITE_API_BASE_URL=https://eqap-api.railway.app
VITE_WS_BASE_URL=wss://eqap-api.railway.app
```

### 4. Start the app

```bash
npm run dev
```

You will see output like:

```
  VITE v5.4.10  ready in 450 ms

  ➜  Local:   http://localhost:5173/
```

Open your browser and go to **`http://localhost:5173`**. You should see:
- A dark dashboard with "EQAP" header
- A dropdown to select a stock (AAPL, BTC-USD, EUR/USD, XAU/USD)
- A dropdown to select a timeframe (1 Min, 1 Hour, 1 Day)
- A chart showing price history
- A button to run a prediction

## How to use the app

1. **Select a symbol:** Click the dropdown and pick a stock, crypto, or commodity:
   - AAPL — Apple Inc.
   - BTC-USD — Bitcoin
   - EUR/USD — Euro / US Dollar
   - XAU/USD — Gold Spot

2. **Select a timeframe:** Choose 1 Min, 1 Hour, or 1 Day

3. **View the chart:** The app fetches real price history from the backend and displays it on an interactive candlestick chart

4. **Click "Predict":** The app sends the current price data to the backend ML model

5. **See the prediction:** A blue line appears on the chart showing the predicted price movement over the next 7 candles

6. **View the forecast details:** At the top of the page, you'll see:
   - Predicted direction (UP or DOWN)
   - Confidence level (0-100%)
   - Current price and predicted price

## Building for production

When you're ready to deploy the app online, build it:

```bash
npm run build
```

This creates a `dist/` folder with optimized files ready for deployment. The built app is a static website — you can upload it to any hosting service.

## Deploying to Vercel

Vercel is the easiest way to deploy a React app. Here's how:

1. **Push to GitHub**
   - Create a GitHub repository for this frontend code
   - Push your code to GitHub

2. **Connect Vercel**
   - Go to [vercel.com](https://vercel.com)
   - Click "Import Project" and select your GitHub repository
   - Vercel detects it's a Vite app and shows the correct build settings

3. **Add environment variables**
   - In Vercel, go to Project Settings → Environment Variables
   - Add two variables:
     - `VITE_API_BASE_URL` = your deployed backend URL (example: `https://eqap-api.railway.app`)
     - `VITE_WS_BASE_URL` = same URL but with `https` changed to `wss` (example: `wss://eqap-api.railway.app`)

4. **Deploy**
   - Click "Deploy"
   - Wait 2-3 minutes
   - Vercel gives you a URL like `https://eqap-frontend-xyz.vercel.app`
   - Open it in your browser — it should show the EQAP dashboard

Every time you push to GitHub, Vercel automatically rebuilds and deploys.

## Common problems

**Problem: App loads but predictions show an error**

Most likely causes:
- The backend is not running (see backend README)
- `VITE_API_BASE_URL` in `.env` is wrong (should match your backend URL)
- The backend is behind a firewall and not accessible from your machine

Fix: Double-check the `.env` file and run `curl http://localhost:8000/health` to verify the backend is responding.

**Problem: CORS error in browser console**

You'll see an error like: `Access to XMLHttpRequest has been blocked by CORS policy`

This means the backend is rejecting requests from the frontend. The backend should allow requests from `http://localhost:5173` by default, but it might not be configured for your deployed URL.

Fix: Tell the backend developer to check `CORSMiddleware` in `main.py` and ensure your frontend URL is in the `allow_origins` list.

**Problem: Chart displays but WebSocket connection fails**

You'll see a warning in the browser console about WebSocket connection.

This is usually not a blocker — the chart will still display historical data. But for live price updates to work, make sure:
- `VITE_WS_BASE_URL` is set correctly in `.env`
- The backend is running and the WebSocket port is open

**Problem: `npm install` takes too long or fails**

Try:
- Clear npm cache: `npm cache clean --force`
- Delete `node_modules` folder: `rm -rf node_modules`
- Try again: `npm install`

If it still fails, check your internet connection and Node.js version (`node --version` should show 18 or higher).
