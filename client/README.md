# 🎨 Opinio Polls — React Frontend Client

This directory contains the React frontend application for **Opinio Polls**. It provides a fully responsive, modern glassmorphic interface built using Tailwind CSS.

## 🚀 Technologies Used
*   **React:** Declarative components and hooks for UI rendering.
*   **Tailwind CSS:** Modern utility classes for glassmorphic styling, dark modes, and animations.
*   **Socket.io-client:** Real-time bi-directional connection to the backend server.
*   **Firebase Auth Client SDK:** Safe, client-side Google Single Sign-on handlers.
*   **Lucide React:** Lightweight and clean SVG iconography.

## 📁 Key Components & Files
*   `src/App.js`: Core routing, authentication state listener, and wrappers for Firebase triggers.
*   `src/CreatePoll.js`: Poll configuration form. Features integrations with the Google Gemini AI backend to generate prompts.
*   `src/PollRoom.js`: Interactive voting screen. Displays live results with SVG-based animations, list of active voters (via presence sockets), and controls.
*   `src/MyPolls.js`: User dashboard display showing previously created polls, and statistics (active state, expirations).
*   `src/firebase.js`: Firebase SDK safety wrapper that automatically handles missing/invalid credential scenarios to prevent page crashes.

## 🛠️ Scripts
To build and run the frontend client independently:

```bash
# Install dependencies
npm install

# Start development server on port 3001
npm start

# Run unit tests
npm test

# Build optimized production bundle to build/
npm run build
```
