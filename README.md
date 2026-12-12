# Web Communication System

A real-time web platform for visitor chat, file exchange, audio/video calls, and administrator communication.

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)
[![CI](https://github.com/rosan2004/web-communication-system/actions/workflows/ci.yml/badge.svg)](https://github.com/rosan2004/web-communication-system/actions/workflows/ci.yml)
[![JavaScript](https://img.shields.io/badge/Language-JavaScript-F7DF1E)](https://developer.mozilla.org/en-US/docs/Web/JavaScript)

## Overview

Web Communication System connects website visitors with an administrator through a browser-based chat interface. It solves the need for direct, real-time support by combining persistent text messages, file transfers, visitor presence, call signaling, call history, and Telegram notifications in a small Node.js application.

The project consists of a Socket.IO and Express backend, a MongoDB data layer, a visitor chat page, and an administrator dashboard. Calls use WebRTC after Socket.IO exchanges connection offers, answers, and ICE candidates.

## Key Features

- Real-time visitor-to-administrator text messaging
- Persistent chat history using MongoDB
- Visitor registration with IP and approximate geographic location
- Online, offline, typing, delivered, and seen status events
- Visitor and administrator file uploads with a 50 MB limit
- Global and per-visitor file management
- Browser-based audio and video calls using WebRTC
- Call status tracking and persisted call history
- Telegram notifications for visitor messages and file uploads
- Telegram `/reply <visitorId> <message>` support
- Administrator bearer-token protection for administrative API routes
- Helmet security headers, CORS configuration, and API rate limiting
- Docker Compose setup with MongoDB and a persistent uploads volume
- A separate PDF-to-image utility backend

## Tech Stack

| Area | Technology |
| --- | --- |
| Frontend | HTML5, CSS3, vanilla JavaScript |
| Backend | Node.js, Express |
| Real-time communication | Socket.IO |
| Voice and video | WebRTC and Google STUN |
| Database | MongoDB and Mongoose |
| File uploads | Multer |
| HTTP client | `node-fetch` |
| Security | Helmet, CORS, Express Rate Limit |
| Notifications | Telegram Bot API |
| File utility | Express, Multer, Firebase Admin, `pdf-poppler` |
| Containers | Docker and Docker Compose |
| File utility dependencies | Express, CORS, Multer, Firebase Admin, `pdf-poppler` |

## Project Structure

```text
.
├── admin.html                  # Administrator chat and file dashboard
├── admin.css                   # Administrator dashboard and call-panel styles
├── admin-call.html             # Dedicated incoming-call WebRTC panel
├── chat/
│   ├── chat.html               # Visitor chat entry point
│   ├── chat.js                 # Visitor chat, uploads, and WebRTC logic
│   ├── chat.css                # Visitor chat styles
│   └── config.js               # Optional chat frontend configuration
├── chat-backend/
│   ├── server.js               # Express, Socket.IO, WebRTC signaling, and API routes
│   ├── models/
│   │   ├── Message.js          # Chat message Mongoose model
│   │   └── CallLog.js          # Call history Mongoose model
│   ├── .env.example            # Environment variable template
│   ├── Dockerfile              # Chat backend container image
│   ├── package.json            # Backend dependencies and scripts
│   └── package-lock.json       # Reproducible npm dependency versions
├── Flie Utility/
│   └── file-utility-backend/
│       ├── server.js           # PDF-to-PNG conversion and Firebase upload API
│       ├── package.json        # File utility dependencies
│       ├── package-lock.json   # Utility dependency lock file
│       └── Num.class           # Compiled Java file used by the utility project
├── She/
│   ├── she.html                # Password-protected personal gallery UI
│   ├── she.css                 # Gallery styles
│   └── she.js                 # Gallery content and unlock behavior
├── docs/screenshots/
│   ├── visitor-chat-open.png   # Visitor interface screenshot
│   └── admin-dashboard.png     # Administrator interface screenshot
├── .github/workflows/ci.yml    # Node.js syntax validation workflow
├── docker-compose.yml          # MongoDB and chat backend services
├── .gitignore                 # Ignored dependencies, secrets, uploads, and logs
├── CONTRIBUTING.md             # Contribution setup and pull request guidelines
├── SECURITY.md                 # Vulnerability reporting guidance
└── LICENSE                     # MIT license
```

## Prerequisites

- Node.js 20 or newer
- npm
- MongoDB, either local or hosted
- A modern browser with camera and microphone support
- HTTPS or `localhost` for microphone, camera, and WebRTC features
- Docker and Docker Compose for the containerized chat setup
- Optional: a Telegram bot and chat ID
- Optional for the file utility: Poppler tools, Firebase Admin credentials, and a Firebase Storage bucket

## Installation

### 1. Clone the repository

```bash
git clone https://github.com/rosan2004/web-communication-system.git
cd web-communication-system
```

### 2. Configure the chat backend

```bash
cd chat-backend
npm install
cp .env.example .env
```

Edit `chat-backend/.env` with your values:

```dotenv
MONGO_URI=mongodb://127.0.0.1:27017/web-communication-system
PORT=3000
ADMIN_TOKEN=replace-with-a-long-random-token
ALLOWED_ORIGINS=http://localhost:8080
BOT_TOKEN=
ADMIN_CHAT_ID=
TELEGRAM_WEBHOOK_SECRET=
```

Generate a strong administrator token:

```bash
openssl rand -hex 32
```

### 3. Start MongoDB

Start an existing MongoDB installation, or use Docker Compose as described below.

### 4. Start the chat backend

```bash
cd chat-backend
npm start
```

The backend listens on `http://localhost:3000` by default.

### 5. Serve the frontend

Because the frontend uses same-origin API and Socket.IO paths, serve it behind a reverse proxy or static host that routes `/history`, `/upload`, `/admin-upload`, `/call-history`, `/files`, `/visitor-files`, `/admin`, `/uploads`, `/telegram`, and Socket.IO traffic to port `3000`.

For local static-file development, run:

```bash
cd ..
python3 -m http.server 8080
```

Then open:

- `http://localhost:8080/chat/chat.html`
- `http://localhost:8080/admin.html`

This static setup may not proxy API requests by itself. Configure a reverse proxy or run the frontend and backend through the same origin in production.

## Docker

After creating `chat-backend/.env`:

```bash
docker compose up --build
```

Docker Compose starts MongoDB on its internal network and the chat backend on port `3000`. Uploaded files are stored in the `chat-uploads` named volume.

Stop the services:

```bash
docker compose down
```

Remove MongoDB and upload volumes as well:

```bash
docker compose down -v
```

## Usage

### Visitor Chat

1. Open the visitor chat page.
2. Enter a name containing at least three letters; the name field only accepts letters and spaces.
3. Send text messages or select the attachment button to upload a file.
4. Use the audio or video buttons to initiate a call.
5. Use the chat controls to clear history or change the saved name.

The browser stores a generated visitor ID and visitor name in `localStorage`.

### Administrator Dashboard

1. Open `admin.html`.
2. Enter the `ADMIN_TOKEN` value when prompted.
3. Select a visitor from the left panel.
4. Load chat or call history, reply to messages, or send a file.
5. Open `admin-call.html` to accept or reject incoming calls.

The dashboard stores the entered token in `sessionStorage` and sends it as:

```http
Authorization: Bearer <ADMIN_TOKEN>
```

The Socket.IO connection sends the same token through `auth.token`.

### Telegram Replies

When visitor notifications are configured, Telegram messages contain a visitor ID and a reply command:

```text
/reply <visitorId> <message>
```

Example:

```text
/reply v_a1b2c3d4 Hello! How can I help?
```

The `/telegram` endpoint should be registered with Telegram if webhook delivery is used.

## Configuration

| Variable | Required | Description |
| --- | --- | --- |
| `MONGO_URI` | Yes | MongoDB connection string used for messages and call logs |
| `PORT` | No | Backend port; defaults to `3000` |
| `ADMIN_TOKEN` | Yes for admin access | Long shared token for protected HTTP routes and Socket.IO admin events |
| `ALLOWED_ORIGINS` | Recommended | Comma-separated allowed browser origins |
| `BOT_TOKEN` | No | Telegram bot token |
| `ADMIN_CHAT_ID` | No | Telegram chat ID that receives notifications |
| `TELEGRAM_WEBHOOK_SECRET` | No | Telegram webhook secret-token header value |

When `ALLOWED_ORIGINS` is empty, the current CORS implementation allows all origins. Set it explicitly for production.

Administrative HTTP routes require `Authorization: Bearer <ADMIN_TOKEN>`. If `ADMIN_TOKEN` is not configured, protected routes return `503`.

## Screenshots

### Visitor Chat

![Visitor chat interface](docs/screenshots/visitor-chat-open.png)

### Administrator Dashboard

![Administrator dashboard](docs/screenshots/admin-dashboard.png)

Replace these images with screenshots from your deployed environment if the interface changes.

## API Documentation

All routes are served by `chat-backend/server.js` on the configured port.

### Public HTTP Routes

| Method | Endpoint | Description |
| --- | --- | --- |
| `GET` | `/history/:visitorId` | Load up to 300 messages for a visitor |
| `DELETE` | `/history/:visitorId` | Delete a visitor's chat history |
| `GET` | `/call-history/:visitorId` | Load up to 100 call records for a visitor |
| `DELETE` | `/call-history/:visitorId` | Delete a visitor's call history |
| `POST` | `/upload` | Upload a visitor file; multipart fields: `file`, `visitorId`, `name` |
| `GET` | `/uploads/:filename` | Serve an uploaded file |
| `POST` | `/telegram` | Receive Telegram webhook messages |

### Protected HTTP Routes

Send `Authorization: Bearer <ADMIN_TOKEN>` with these requests.

| Method | Endpoint | Description |
| --- | --- | --- |
| `GET` | `/admin/uploads` | List files in the server uploads directory |
| `DELETE` | `/admin/uploads/:filename` | Delete a file from the uploads directory |
| `GET` | `/files/:visitorId` | List administrator-sent file messages for a visitor |
| `DELETE` | `/files/:messageId` | Delete an administrator file message and local file |
| `GET` | `/visitor-files/:visitorId` | List visitor-uploaded file messages |
| `DELETE` | `/visitor-files/:messageId` | Delete a visitor file message and local file |
| `POST` | `/admin-upload` | Upload a file for a visitor; multipart fields: `file`, `visitorId` |

Example protected request:

```bash
curl \
  -H "Authorization: Bearer $ADMIN_TOKEN" \
  http://localhost:3000/admin/uploads
```

Example visitor file upload:

```bash
curl \
  -F "file=@example.pdf" \
  -F "visitorId=v_example" \
  -F "name=Example Visitor" \
  http://localhost:3000/upload
```

Files with extensions matching `.exe`, `.dll`, `.bat`, `.cmd`, `.com`, `.msi`, `.scr`, `.vbs`, or `.ps1` are rejected.

### Socket.IO Events

| Direction | Event | Purpose |
| --- | --- | --- |
| Visitor to server | `visitor-register` | Register visitor presence |
| Visitor to server | `visitor-message` | Save and broadcast a text message |
| Visitor to server | `typing` | Broadcast a typing event |
| Server to all | `visitor-online` / `visitor-offline` | Broadcast visitor presence |
| Server to all | `visitor-msg` / `admin-msg` | Broadcast chat messages |
| Client to server | `message-delivered` / `message-seen` | Update message receipt status |
| Visitor to server | `call-request` | Request an audio or video call |
| Administrator to server | `call-accept` / `call-reject` | Answer or reject an incoming call |
| Call peers | `webrtc-offer` / `webrtc-answer` / `webrtc-ice-candidate` | Exchange WebRTC call signaling |
| Call peers | `call-status` / `call-ended` / `end-call` | Update and end call state |

The `call-accept`, `call-reject`, and `admin-send` Socket.IO events require `socket.handshake.auth.token` to match `ADMIN_TOKEN`.

## Separate File Utility

`Flie Utility/file-utility-backend` is a separate Express service that listens on port `5000`. It exposes `POST /convert/pdf-to-image`, converts PDF pages to PNG files with `pdf-poppler`, and uploads them to Firebase Storage.

To use it, replace the Firebase placeholder configuration in `server.js` and provide a `serviceAccountKey.json` file outside source control. It is not started by the chat Docker Compose configuration.

```bash
cd "Flie Utility/file-utility-backend"
npm install
node server.js
```

## Testing

The chat backend test script performs Node.js syntax checks for the server and Mongoose models.

```bash
cd chat-backend
npm test
```

GitHub Actions runs the same check on pushes and pull requests using Node.js 20.

The repository currently has syntax validation but no automated unit, integration, or browser test suite. Add tests before relying on call or notification behavior in a production environment.

## Contributing

Contributions are welcome. Please read [CONTRIBUTING.md](CONTRIBUTING.md) before submitting a change.

1. Fork the repository.
2. Create a feature or fix branch.
3. Make focused changes and add tests where applicable.
4. Run `npm test` in `chat-backend`.
5. Open a pull request with setup and validation details.

Do not commit environment files, Firebase credentials, MongoDB credentials, Telegram tokens, runtime uploads, or `node_modules`.

For security issues, follow [SECURITY.md](SECURITY.md).

## License

This project is licensed under the [MIT License](LICENSE).

## Author

**Rosan**

- GitHub: [@rosan2004](https://github.com/rosan2004)
- Repository: [web-communication-system](https://github.com/rosan2004/web-communication-system)
