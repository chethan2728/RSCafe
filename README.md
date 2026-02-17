# RS Cafe - MERN Admin Ordering System

Full-stack MERN project for cafe operations with a **single admin interface**.

## What the admin interface does

1. Open a table and create an order number for the day.
2. View today's available items (with slide-in scroll cards).
3. Add items to the selected order.
4. Mark each ordered item as `PENDING` or `DONE`.
5. Keep the order open while items are in progress.
6. Cancel order if needed before completion.
7. Complete order only after all items are `DONE`.
8. Generate bill and print.

## Tech Stack

- MongoDB
- Express.js + Node.js
- React + Vite

## Setup

### Backend

```bash
cd /Users/chethankumarps/nayak/RScafe/server
cp .env.example .env
npm install
npm run dev
```

### Frontend

```bash
cd /Users/chethankumarps/nayak/RScafe/client
cp .env.example .env
npm install
npm run dev
```

## Environment

`/Users/chethankumarps/nayak/RScafe/server/.env`

- `PORT=5001`
- `MONGO_URI=mongodb://127.0.0.1:27017/rscafe`
- `TOTAL_TABLES=12`

`/Users/chethankumarps/nayak/RScafe/client/.env`

- `VITE_API_URL=http://localhost:5001/api`

## API

### Menu

- `GET /api/menu/today` - items available today

### Orders

- `GET /api/orders/summary` - total/occupied/available tables and today's order count
- `GET /api/orders/active` - active open orders
- `GET /api/orders/:id` - fetch single order
- `POST /api/orders/open` - open table and create order number (`tableNumber`)
- `POST /api/orders/:id/items` - add menu item to order (`menuItemId`, optional `quantity`)
- `PATCH /api/orders/:id/items/:itemId/status` - mark `PENDING` or `DONE`
- `PATCH /api/orders/:id/cancel` - cancel active order
- `PATCH /api/orders/:id/complete` - complete order and lock bill generation
