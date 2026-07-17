const express = require('express');
const router = express.Router();
const db = require('../db');

// Generate a random 6-character room code
function generateRoomCode() {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return code;
}

// POST /api/polls/generate-ai
router.post('/generate-ai', async (req, res) => {
  const { topic } = req.body;
  if (!topic || !topic.trim()) {
    return res.status(400).json({ error: 'Topic is required' });
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return res.json({
      title: `What is your primary choice when building a new project around "${topic.trim()}"?`,
      options: [
        `Option A: Speed & Ease of Use`,
        `Option B: Scalability & Customization`,
        `Option C: Cost & Open Source`,
        `Option D: Modern UI Design`
      ],
      notice: 'Using demo generator. Set GEMINI_API_KEY in server/.env for live Gemini AI generation.'
    });
  }

  try {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.1-flash-lite:generateContent?key=${apiKey}`;
    const payload = {
      contents: [{
        parts: [{
          text: `Suggest a single poll question and 2 to 4 options on the topic "${topic.trim()}". Respond ONLY with a valid JSON object matching this schema: {"title": "Question string", "options": ["Option 1", "Option 2"]}. Do not include markdown code block formatting (like \`\`\`json) in your response, just return the raw JSON.`
        }]
      }]
    };

    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(payload)
    });

    if (!response.ok) {
      throw new Error(`Gemini API returned status ${response.status}`);
    }

    const data = await response.json();
    const rawText = data.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!rawText) {
      throw new Error('Invalid response structure from Gemini API');
    }

    const cleanedText = rawText.replace(/```json/g, '').replace(/```/g, '').trim();
    const result = JSON.parse(cleanedText);

    if (!result.title || !result.options || !Array.isArray(result.options)) {
      throw new Error('Parsed response does not match the schema');
    }

    res.json({
      title: result.title,
      options: result.options
    });
  } catch (err) {
    console.error('Gemini AI Generation Error:', err.message);
    res.json({
      title: `What is your primary concern regarding "${topic.trim()}"?`,
      options: ['Performance', 'Ease of Integration', 'Security', 'User Adoption'],
      notice: 'Gemini API call failed, fell back to mock generation: ' + err.message
    });
  }
});

// POST /api/polls/create
router.post('/create', (req, res) => {
  const { title, options, voterId, expiresAt, allowMultiple, password } = req.body;

  if (!title || !options || !Array.isArray(options) || options.length < 2 || options.length > 6) {
    return res.status(400).json({ error: 'Title and 2-6 options are required' });
  }

  if (!voterId) {
    return res.status(400).json({ error: 'voterId is required' });
  }

  let expiresDate = null;
  if (expiresAt && !isNaN(expiresAt) && expiresAt > 0) {
    expiresDate = new Date(Date.now() + parseFloat(expiresAt) * 60 * 60 * 1000).toISOString();
  }

  const insertPoll = (code) => {
    db.run(
      'INSERT INTO polls (title, room_code, created_by, expires_at, allow_multiple, password) VALUES (?, ?, ?, ?, ?, ?)',
      [title, code, voterId, expiresDate, allowMultiple ? 1 : 0, password || null],
      function(err) {
        if (err) {
          if (err.message.includes('UNIQUE')) {
            return insertPoll(generateRoomCode());
          }
          return res.status(500).json({ error: err.message });
        }

        const pollId = this.lastID;
        let completed = 0;
        let errorOccurred = false;

        options.forEach((opt) => {
          db.run(
            'INSERT INTO options (poll_id, option_text) VALUES (?, ?)',
            [pollId, opt],
            function(err2) {
              if (errorOccurred) return;
              if (err2) {
                errorOccurred = true;
                db.run('DELETE FROM polls WHERE id = ?', [pollId]);
                return res.status(500).json({ error: err2.message });
              }
              completed++;
              if (completed === options.length) {
                res.status(201).json({
                  success: true,
                  pollId: pollId,
                  roomCode: code,
                  shareLink: `/poll/${code}`
                });
              }
            }
          );
        });
      }
    );
  };

  insertPoll(generateRoomCode());
});

// GET /api/polls/:roomCode
router.get('/:roomCode', (req, res) => {
  const { roomCode } = req.params;
  const { password } = req.query;

  db.get(
    'SELECT id, title, room_code, is_active, created_by, created_at, expires_at, allow_multiple, password FROM polls WHERE room_code = ?',
    [roomCode],
    (err, poll) => {
      if (err) {
        return res.status(500).json({ error: err.message });
      }
      if (!poll) {
        return res.status(404).json({ error: 'Poll not found' });
      }

      // Verify password protection
      if (poll.password && poll.password !== password) {
        return res.status(403).json({ error: 'ROOM_PROTECTED', roomCode: poll.room_code });
      }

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
            return res.status(500).json({ error: err2.message });
          }

          res.json({
            id: poll.id,
            title: poll.title,
            roomCode: poll.room_code,
            isActive: poll.is_active === 1,
            createdBy: poll.created_by,
            expiresAt: poll.expires_at,
            allowMultiple: poll.allow_multiple === 1,
            isProtected: !!poll.password,
            options: options.map(opt => ({
              id: opt.id,
              text: opt.option_text,
              votes: opt.votes || 0
            }))
          });
        }
      );
    }
  );
});

// GET /api/polls/user/:voterId
router.get('/user/:voterId', (req, res) => {
  const { voterId } = req.params;

  db.all(
    `
    SELECT 
      p.id, 
      p.title, 
      p.room_code, 
      p.is_active, 
      p.created_at,
      p.expires_at,
      p.allow_multiple,
      COUNT(DISTINCT v.id) as total_votes
    FROM polls p
    LEFT JOIN options o ON o.poll_id = p.id
    LEFT JOIN votes v ON v.option_id = o.id
    WHERE p.created_by = ?
    GROUP BY p.id
    ORDER BY p.created_at DESC
    `,
    [voterId],
    (err, polls) => {
      if (err) {
        return res.status(500).json({ error: err.message });
      }
      res.json(polls.map(p => ({
        ...p,
        is_active: p.is_active === 1,
        allow_multiple: p.allow_multiple === 1,
        total_votes: p.total_votes || 0
      })));
    }
  );
});

// DELETE /api/polls/:roomCode (Closes the poll)
router.delete('/:roomCode', (req, res) => {
  const { roomCode } = req.params;
  const voterId = req.headers['x-voter-id'] || req.query.voterId;

  if (!voterId) {
    return res.status(400).json({ error: 'voterId is required' });
  }

  db.get('SELECT id, created_by FROM polls WHERE room_code = ?', [roomCode], (err, poll) => {
    if (err) return res.status(500).json({ error: err.message });
    if (!poll) return res.status(404).json({ error: 'Poll not found' });

    if (poll.created_by !== voterId) {
      return res.status(403).json({ error: 'Unauthorized: Only the creator can close this poll' });
    }

    db.run(
      'UPDATE polls SET is_active = 0 WHERE room_code = ?',
      [roomCode],
      function(err2) {
        if (err2) {
          return res.status(500).json({ error: err2.message });
        }

        // Broadcast status update
        if (req.io) {
          req.io.to(roomCode).emit('poll_status_update', { isActive: false });
        }

        res.json({ success: true, message: 'Poll closed successfully' });
      }
    );
  });
});

// POST /api/polls/:roomCode/toggle-active (Pauses/Resumes voting)
router.post('/:roomCode/toggle-active', (req, res) => {
  const { roomCode } = req.params;
  const { voterId, isActive } = req.body;

  if (!voterId) {
    return res.status(400).json({ error: 'voterId is required' });
  }

  db.get('SELECT id, created_by FROM polls WHERE room_code = ?', [roomCode], (err, poll) => {
    if (err) return res.status(500).json({ error: err.message });
    if (!poll) return res.status(404).json({ error: 'Poll not found' });

    if (poll.created_by !== voterId) {
      return res.status(403).json({ error: 'Unauthorized: Only the creator can change status' });
    }

    const newActiveState = isActive ? 1 : 0;
    db.run(
      'UPDATE polls SET is_active = ? WHERE room_code = ?',
      [newActiveState, roomCode],
      function(err2) {
        if (err2) {
          return res.status(500).json({ error: err2.message });
        }

        // Broadcast status update
        if (req.io) {
          req.io.to(roomCode).emit('poll_status_update', { isActive: newActiveState === 1 });
        }

        res.json({ success: true, isActive: newActiveState === 1 });
      }
    );
  });
});

// DELETE /api/polls/:roomCode/delete (Deletes the poll completely)
router.delete('/:roomCode/delete', (req, res) => {
  const { roomCode } = req.params;
  const voterId = req.headers['x-voter-id'] || req.query.voterId;

  if (!voterId) {
    return res.status(400).json({ error: 'voterId is required' });
  }

  db.get('SELECT id, created_by FROM polls WHERE room_code = ?', [roomCode], (err, poll) => {
    if (err) return res.status(500).json({ error: err.message });
    if (!poll) return res.status(404).json({ error: 'Poll not found' });

    if (poll.created_by !== voterId) {
      return res.status(403).json({ error: 'Unauthorized: Only the creator can delete this poll' });
    }

    db.run(
      'DELETE FROM polls WHERE room_code = ?',
      [roomCode],
      function(err2) {
        if (err2) {
          return res.status(500).json({ error: err2.message });
        }

        // Broadcast deletion update
        if (req.io) {
          req.io.to(roomCode).emit('poll_deleted');
        }

        res.json({ success: true, message: 'Poll deleted successfully' });
      }
    );
  });
});

module.exports = router;