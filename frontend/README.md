# Frontend

React + Vite frontend. Development mode proxies `/api` to the Node.js backend at `http://127.0.0.1:3000`.

The TNGT tabs are separate React page components under `src/components/tabs`, each with its own markup fragment. Shared shell markup and styles are split into their own components/assets. Existing DOM-based behavior remains in `public/scripts/runtime.js`; application state has not yet been converted to React state. Excel imports require the backend and save incidents, monthly report metadata, companies, and route sheets to PostgreSQL.

The application requires a backend login. Admin accounts can manage users in **Cài đặt → Quản lý tài khoản**; employee accounts have read-only access. Configure the initial admin credentials in `backend\.env` as described in the backend README.

```powershell
npm install
npm run dev
```

Open the Vite URL printed in the terminal. In another terminal, run the backend from `..\backend` with `npm start`.

For production on Vercel, the root `vercel.json` deploys this Vite app as the `frontend` service and routes all non-`/api` paths to it. Requests to `/api` are routed to the separate `backend` service.
