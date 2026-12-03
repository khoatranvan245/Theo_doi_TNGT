# Frontend

React + Vite frontend. Development mode proxies `/api` to the Node.js backend at `http://127.0.0.1:3000`.

The API endpoint is configured with `VITE_API_URL` in `frontend/.env`. It defaults to `/api`; for the deployed backend, set it to `https://theo-doi-tngt.vercel.app/api`. Vite reads this value at build time, so add the same variable in the frontend Vercel project's Environment Variables before deploying.

The TNGT tabs are separate React page components under `src/components/tabs`, each with its own markup fragment. Shared shell markup and styles are split into their own components/assets. Existing DOM-based behavior remains in `public/scripts/runtime.js`; application state has not yet been converted to React state. Excel imports require the backend and save incidents, monthly report metadata, companies, and route sheets to PostgreSQL.

The application requires a backend login. The **Quản trị viên** role can manage users in **Cài đặt → Quản lý tài khoản**; the **Khách** role has read-only access. Configure the initial administrator credentials in `backend\.env` as described in the backend README.

```powershell
npm install
npm run dev
```

Open the Vite URL printed in the terminal. In another terminal, run the backend from `..\backend` with `npm start`.

For production on Vercel, the root `vercel.json` deploys this Vite app as the `frontend` service and routes all non-`/api` paths to it. When the frontend calls a separately deployed backend, set `FRONTEND_ORIGIN` in the backend Vercel project's Environment Variables to the frontend's exact origin (for example, `https://your-frontend.vercel.app`) to enable credentialed CORS and cross-origin login cookies.
