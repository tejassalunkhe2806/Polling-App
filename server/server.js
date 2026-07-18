require('dotenv').config();
const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');
const db = require('./db');
const roomPresence = {}; // { roomCode: { socketId: { voterId, userName, userAvatar } } }

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: "*",
    methods: ["GET", "POST"]
  }
});

const PORT = process.env.PORT || 5000;

// Middleware
app.use(cors());
app.use(express.json());
app.use((req, res, next) => {
  req.io = io;
  next();
});

// Routes
const pollRoutes = require('./routes/polls');
app.use('/api/polls', pollRoutes);

// Serve React frontend (production build)
const path = require('path');
const clientBuild = path.join(__dirname, '..', 'client', 'build');
app.use(express.static(clientBuild));

// All non-API routes return the React app
app.get('*all', (req, res) => {
  res.sendFile(path.join(clientBuild, 'index.html'));
});

// Create tables
db.exec(`
  CREATE TABLE IF NOT EXISTS polls (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    room_code TEXT UNIQUE NOT NULL,
    is_active INTEGER DEFAULT 1,
    created_by TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    expires_at DATETIME,
    allow_multiple INTEGER DEFAULT 0
  );

  CREATE TABLE IF NOT EXISTS options (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    poll_id INTEGER REFERENCES polls(id) ON DELETE CASCADE,
    option_text TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS votes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    poll_id INTEGER REFERENCES polls(id) ON DELETE CASCADE,
    option_id INTEGER REFERENCES options(id) ON DELETE CASCADE,
    voter_id TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(poll_id, option_id, voter_id)
  );
`, (err) => {
  if (err) {
    console.error('❌ DB Error:', err.message);
  } else {
    console.log('✅ Database ready');
    // Run schema migrations for existing databases
    db.run("ALTER TABLE polls ADD COLUMN created_by TEXT DEFAULT 'unknown'", (errAlter0) => {
      if (errAlter0 && !errAlter0.message.includes("duplicate column")) {
        console.error('❌ Migration Error (created_by):', errAlter0.message);
      }
    });
    db.run("ALTER TABLE polls ADD COLUMN expires_at DATETIME", (errAlter1) => {
      if (errAlter1 && !errAlter1.message.includes("duplicate column")) {
        console.error('❌ Migration Error (expires_at):', errAlter1.message);
      }
    });
    db.run("ALTER TABLE polls ADD COLUMN allow_multiple INTEGER DEFAULT 0", (errAlter2) => {
      if (errAlter2 && !errAlter2.message.includes("duplicate column")) {
        console.error('❌ Migration Error (allow_multiple):', errAlter2.message);
      }
    });
    db.run("ALTER TABLE polls ADD COLUMN password TEXT", (errAlter3) => {
      if (errAlter3 && !errAlter3.message.includes("duplicate column")) {
        console.error('❌ Migration Error (password):', errAlter3.message);
      }
    });
    // Check if votes table needs reconstruction (to replace UNIQUE(poll_id, voter_id) with UNIQUE(poll_id, option_id, voter_id))
    db.get("SELECT sql FROM sqlite_master WHERE type='table' AND name='votes'", (errGet, row) => {
      if (row && !row.sql.includes('option_id, voter_id')) {
        console.log('⚠️ Old votes table detected. Recreating to support multiple choice...');
        db.serialize(() => {
          db.run('DROP TABLE IF EXISTS votes');
          db.run(`
            CREATE TABLE votes (
              id INTEGER PRIMARY KEY AUTOINCREMENT,
              poll_id INTEGER REFERENCES polls(id) ON DELETE CASCADE,
              option_id INTEGER REFERENCES options(id) ON DELETE CASCADE,
              voter_id TEXT NOT NULL,
              created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
              UNIQUE(poll_id, option_id, voter_id)
            );
          `, (errRecreate) => {
            if (errRecreate) console.error('❌ Recreating votes table failed:', errRecreate.message);
            else console.log('✅ Recreated votes table successfully.');
          });
        });
      }
    });
  }
});

// ---------- SOCKET.IO ----------
io.on('connection', (socket) => {
  console.log('🔌 User connected:', socket.id);
  let currentRoom = null;

  // 1. Join Room
  socket.on('join_room', async (data) => {
    const { roomCode, voterId, userName, userAvatar, password } = data;
    if (!roomCode || !voterId) return;

    db.get(
      'SELECT id, title, room_code, is_active, created_by, created_at, expires_at, allow_multiple, password FROM polls WHERE room_code = ?',
      [roomCode],
      (err, poll) => {
        if (err || !poll) {
          socket.emit('error', { message: 'Poll not found' });
          return;
        }

        // Verify password protection
        if (poll.password && poll.password !== password) {
          socket.emit('error', { message: 'Access denied: Invalid password.' });
          return;
        }

        currentRoom = roomCode;
        socket.join(roomCode);
        console.log(`📥 ${socket.id} (${voterId}) joined ${roomCode}`);

        socket.data.voterId = voterId;

        // Track presence details
        if (!roomPresence[roomCode]) {
          roomPresence[roomCode] = {};
        }
        roomPresence[roomCode][socket.id] = {
          voterId,
          userName: userName || 'Anonymous ' + voterId.substring(5, 9),
          userAvatar: userAvatar || null
        };

        // Auto-expiry check
        if (poll.expires_at && poll.is_active === 1) {
          const now = new Date();
          const expires = new Date(poll.expires_at);
          if (now > expires) {
            db.run('UPDATE polls SET is_active = 0 WHERE id = ?', [poll.id]);
            poll.is_active = 0;
          }
        }

        db.all(
          `
          SELECT o.id, o.option_text, COUNT(v.id) as votes 
          FROM options o
          LEFT JOIN votes v ON o.id = v.option_id
          WHERE o.poll_id = ?
          GROUP BY o.id
          ORDER BY o.id
          `,
          [poll.id],
          (err2, options) => {
            if (err2) {
              socket.emit('error', { message: err2.message });
              return;
            }

            socket.emit('poll_state', {
              pollId: poll.id,
              title: poll.title,
              roomCode: poll.room_code,
              isActive: poll.is_active === 1,
              allowMultiple: poll.allow_multiple === 1,
              createdBy: poll.created_by,
              expiresAt: poll.expires_at,
              options: options.map(o => ({
                id: o.id,
                text: o.option_text,
                votes: o.votes || 0
              }))
            });

            broadcastActiveUsers(roomCode);
          }
        );
      }
    );
  });

  // 2. Submit Vote
  socket.on('submit_vote', (data) => {
    const { roomCode, optionIds, voterId } = data; // optionIds can be an array or single ID
    if (!roomCode || !optionIds || !voterId) {
      socket.emit('error', { message: 'Missing data' });
      return;
    }

    const optionIdsArray = Array.isArray(optionIds) ? optionIds : [optionIds];
    if (optionIdsArray.length === 0) {
      socket.emit('error', { message: 'Please select at least one option' });
      return;
    }

    db.get('SELECT id, is_active, allow_multiple FROM polls WHERE room_code = ?', [roomCode], (err, poll) => {
      if (err || !poll) {
        socket.emit('error', { message: 'Poll not found' });
        return;
      }

      if (poll.is_active === 0) {
        socket.emit('error', { message: 'Poll is closed' });
        return;
      }

      const pollId = poll.id;

      if (poll.allow_multiple === 0 && optionIdsArray.length > 1) {
        socket.emit('error', { message: 'Multiple choices are not allowed for this poll' });
        return;
      }

      // Check if user has already voted for this poll
      db.get('SELECT id FROM votes WHERE poll_id = ? AND voter_id = ? LIMIT 1', [pollId, voterId], (errCheck, hasVoted) => {
        if (errCheck) {
          socket.emit('error', { message: errCheck.message });
          return;
        }

        if (hasVoted) {
          socket.emit('error', { message: 'You already voted' });
          return;
        }

        // Validate options
        const placeholders = optionIdsArray.map(() => '?').join(',');
        db.all(
          `SELECT id, option_text FROM options WHERE poll_id = ? AND id IN (${placeholders})`,
          [pollId, ...optionIdsArray],
          (errOpts, validOptions) => {
            if (errOpts || !validOptions || validOptions.length !== optionIdsArray.length) {
              socket.emit('error', { message: 'One or more invalid options selected' });
              return;
            }

            let completedInserts = 0;
            let errorOccurred = false;

            db.serialize(() => {
              optionIdsArray.forEach((optId) => {
                db.run(
                  'INSERT INTO votes (poll_id, option_id, voter_id) VALUES (?, ?, ?)',
                  [pollId, optId, voterId],
                  (errInsert) => {
                    if (errorOccurred) return;
                    if (errInsert) {
                      errorOccurred = true;
                      socket.emit('error', { message: errInsert.message });
                      return;
                    }

                    completedInserts++;
                    if (completedInserts === optionIdsArray.length) {
                      // Fetch updated scores
                      db.all(
                        `
                        SELECT o.id, o.option_text, COUNT(v.id) as votes 
                        FROM options o
                        LEFT JOIN votes v ON o.id = v.option_id
                        WHERE o.poll_id = ?
                        GROUP BY o.id
                        ORDER BY o.id
                        `,
                        [pollId],
                        (errFetch, updatedOptions) => {
                          if (errFetch) {
                            socket.emit('error', { message: errFetch.message });
                            return;
                          }

                          io.to(roomCode).emit('vote_update', {
                            pollId: pollId,
                            options: updatedOptions.map(o => ({
                              id: o.id,
                              text: o.option_text,
                              votes: o.votes || 0
                            }))
                          });

                          // Broadcast live ticker message
                          const optionTexts = validOptions.map(vo => vo.option_text).join(', ');
                          io.to(roomCode).emit('new_vote_event', {
                            voterId: voterId,
                            optionsText: optionTexts,
                            timestamp: new Date().toISOString()
                          });

                          console.log(`🗳️ ${voterId} voted in ${roomCode} for options: ${optionIdsArray.join(', ')}`);
                        }
                      );
                    }
                  }
                );
              });
            });
          }
        );
      });
    });
  });

  // 3. Disconnect
  socket.on('disconnect', () => {
    console.log('🔌 Disconnected:', socket.id);
    if (currentRoom) {
      if (roomPresence[currentRoom] && roomPresence[currentRoom][socket.id]) {
        delete roomPresence[currentRoom][socket.id];
        if (Object.keys(roomPresence[currentRoom]).length === 0) {
          delete roomPresence[currentRoom];
        }
      }
      broadcastActiveUsers(currentRoom);
    }
  });
});

// Helper: Broadcast active user count and presence updates
async function broadcastActiveUsers(roomCode) {
  try {
    const sockets = await io.in(roomCode).fetchSockets();
    const count = sockets.length;
    
    const list = Object.values(roomPresence[roomCode] || {});
    // Filter duplicates by voterId
    const unique = [];
    const seen = new Set();
    for (const u of list) {
      if (!seen.has(u.voterId)) {
        seen.add(u.voterId);
        unique.push(u);
      }
    }
    
    io.to(roomCode).emit('active_users', { count });
    io.to(roomCode).emit('presence_update', { users: unique });
  } catch (err) {
    console.error('Error fetching sockets:', err);
  }
}

server.listen(PORT, () => {
  console.log(`✅ Server running on http://localhost:${PORT}`);
});