# ⚙️ Opinio Polls — Node.js Backend Server

This directory contains the Node.js/Express API and Socket.io server configuration for **Opinio Polls**.

## 🚀 Technologies Used
*   **Node.js & Express.js:** Fast, minimalist web framework for REST API endpoints.
*   **Socket.io:** Real-time event-driven communication for live voting and user presence indicators.
*   **SQLite3:** Lightweight local relational database storage.
*   **Google Gen AI SDK:** Gemini API client for AI poll generation.
*   **CORS:** Configured to secure resource sharing across domains.

## 📁 Key Files & Routes
*   `server.js`: Server core. Handles middleware initialization, Socket.io event connections, database setup, and static React file routing.
*   `db.js`: Initializes the SQLite file connection.
*   `routes/polls.js`: RESTful CRUD routes:
    *   `POST /api/polls`: Create a poll.
    *   `GET /api/polls/room/:code`: Fetch details of a specific poll room.
    *   `POST /api/polls/room/:code/vote`: Register a vote (with multiple choice or passcode validation).
    *   `POST /api/polls/generate-ai`: Calls Google Gemini models to generate option sets.
    *   `GET /api/polls/user/:email`: Retrieve created poll history for the dashboard.

## 🛠️ Scripts
To build and run the backend server independently:

```bash
# Install dependencies
npm install

# Start production server
npm start

# Start development server with automatic reloads (nodemon)
npm run dev
```
