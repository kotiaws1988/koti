# React frontend structure

- `src/main.jsx`: React entry point.
- `src/App.jsx`: master layout, sidebar navigation, and screen routing.
- `src/components/Dashboard.jsx`: main business dashboard.
- `src/components/Common.jsx`: reusable table, status, and action components.
- `src/pages/Project/Project.jsx`: project and float management.
- `src/pages/Booking/Booking.jsx`: booking management and cancellation.
- `src/pages/Receipt/Receipt.jsx`: receipt entry and receipt management.
- `src/services/api.js`: shared backend API helper and formatting utilities.

Run:
1. `npm install`
2. `npm run dev`

The backend remains the Spring Boot + PostgreSQL project in `../backend`.
