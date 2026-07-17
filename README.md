# 📊 Opinio Polls — Real-Time AI-Powered Polling Platform

Opinio Polls is a full-stack, real-time polling application designed with a sleek, modern glassmorphism UI. It enables users to create customizable polls, generate titles/options dynamically using Google Gemini AI, share private rooms secured by passcodes, and view live results updating instantly on clean bar charts.

---

## 🌟 Key Features

*   **⚡ Real-Time Voting:** Powered by **Socket.io**—watch votes, percentages, and charts update in real-time as users cast votes.
*   **🤖 AI-Powered Poll Generation:** Integrated with **Google Gemini AI (`gemini-1.5-flash`)**—describe a topic and automatically generate engaging poll titles and choices.
*   **🔒 Secure Room Control:** Share custom room codes. Optionally secure rooms with a passcode to prevent unauthorized voting.
*   **👥 Live Presence & Activity:** Real-time visibility into who is currently active in the poll room, including custom usernames and random avatars.
*   **🔑 Secure Authentication:** User sign-in powered by **Google Firebase Auth** to view personal history on a private dashboard.
*   **💾 Lightweight Storage:** Powered by a local **SQLite** database requiring zero external service setup.
*   **🎨 Glassmorphic Interface:** Exquisite UI built with Tailwind CSS, supporting dark modes, animations, toast alerts, and responsive layouts.

---

## 🏗️ Architecture & Stack

### Frontend (Client)
*   **Framework:** React (Create React App)
*   **Styling:** Tailwind CSS (Modern Glassmorphic styling)
*   **Icons:** Lucide React
*   **Charts:** Responsive SVG-based real-time progress bars

### Backend (Server)
*   **Runtime:** Node.js
*   **Framework:** Express.js
*   **Real-time engine:** Socket.io
*   **Database:** SQLite (SQLite3)
*   **AI Integration:** Google Gen AI SDK (Gemini REST client)

---

## 📂 Folder Structure

```text
polling-app/
├── client/              # React frontend application
│   ├── public/          # Static assets & index.html
│   └── src/             # Component source code
│       ├── App.js       # Main application routing and auth context
│       ├── CreatePoll.js# Poll creation form with Gemini AI generation
│       ├── MyPolls.js   # Personal user dashboard
│       ├── PollRoom.js  # Live poll voting and real-time Socket.io charts
│       └── firebase.js  # Safe Firebase auth initialization & wrappers
├── server/              # Node.js backend application
│   ├── routes/          # Express REST API routes (polls.js)
│   ├── db.js            # SQLite database initialization
│   ├── server.js        # Express & Socket.io server core
│   └── database.sqlite  # Local database storage (automatically created)
├── .gitignore           # Ignored folders (node_modules, builds, database)
├── package.json         # Root package configurations (useful for monorepos)
└── README.md            # Project documentation (this file)
```

---

## 🚀 Local Development Setup

To run the application locally on your machine, follow these steps:

### Prerequisites
Make sure you have [Node.js](https://nodejs.org/) installed (v18 or higher recommended).

### 1. Clone the Repository
```bash
git clone https://github.com/tejassalunkhe2806/Polling-App.git
cd Polling-App
```

### 2. Configure Environment Variables

#### Backend Server
Create a `.env` file inside the `server/` directory:
```env
PORT=5001
GEMINI_API_KEY=your_gemini_api_key_here
```

#### Frontend Client
Create a `.env` file inside the `client/` directory:
```env
PORT=3001
REACT_APP_FIREBASE_API_KEY=your_firebase_api_key
REACT_APP_FIREBASE_AUTH_DOMAIN=your_project.firebaseapp.com
REACT_APP_FIREBASE_PROJECT_ID=your_project_id
REACT_APP_FIREBASE_STORAGE_BUCKET=your_project.firebasestorage.app
REACT_APP_FIREBASE_MESSAGING_SENDER_ID=your_messaging_sender_id
REACT_APP_FIREBASE_APP_ID=your_app_id
REACT_APP_FIREBASE_MEASUREMENT_ID=your_measurement_id
```

### 3. Run the Application

You can start both client and server from the root directory or run them individually:

#### Run from Root Directory (using npm workspaces)
Install all dependencies:
```bash
npm install
```
Then run the server and client in separate terminals:
```bash
# In terminal 1 (start server):
npm run start --prefix server

# In terminal 2 (start client):
npm run start --prefix client
```

#### Run Individually

**Start Backend Server:**
```bash
cd server
npm install
npm run dev
```
*(Server will start running on http://localhost:5001)*

**Start Frontend Client:**
```bash
cd client
npm install
npm start
```
*(Client will start running on http://localhost:3001)*

---

## 🔒 Security & Safe Fallbacks
*   **Database safety:** DB configuration, `.env` files, and local SQLite data files are completely excluded from GitHub commits via `.gitignore`.
*   **Graceful fallback:** If Firebase API keys are missing or invalid, the app falls back to an "Authentication Disabled" state, allowing the rest of the application (anonymous poll creation, real-time voting, and custom URL joining) to run perfectly.
*   **AI fallback:** If the Gemini API key is missing, the AI prompt falls back to generating instant pre-defined sample options, ensuring the UI remains robust.

---

## 📄 License
This project is open-source and available under the ISC License.
