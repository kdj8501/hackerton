const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const sqlite3 = require('sqlite3').verbose();
const cors = require('cors');
const path = require('path');

const app = express();
app.use(cors());
const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: "*",
    methods: ["GET", "POST"]
  }
});

// Database Setup
const dbPath = path.join(__dirname, 'database.sqlite');
const db = new sqlite3.Database(dbPath);

db.serialize(() => {
  db.run(`CREATE TABLE IF NOT EXISTS rooms (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT UNIQUE NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS messages (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    room_name TEXT NOT NULL,
    username TEXT NOT NULL,
    content TEXT NOT NULL,
    timestamp DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);

  // Default room
  db.run(`INSERT OR IGNORE INTO rooms (name) VALUES ('General')`);
});

// Socket.io Logic
io.on('connection', (socket) => {
  console.log('A user connected:', socket.id);

  // Get all rooms
  socket.on('get_rooms', () => {
    db.all("SELECT name FROM rooms", [], (err, rows) => {
      if (err) return console.error(err.message);
      socket.emit('rooms_list', rows.map(r => r.name));
    });
  });

  // Create room
  socket.on('create_room', (roomName) => {
    db.run("INSERT OR IGNORE INTO rooms (name) VALUES (?)", [roomName], function(err) {
      if (err) return console.error(err.message);
      db.all("SELECT name FROM rooms", [], (err, rows) => {
        if (err) return console.error(err.message);
        io.emit('rooms_list', rows.map(r => r.name));
      });
    });
  });

  // Join room
  socket.on('join_room', (roomName) => {
    socket.join(roomName);
    console.log(`User ${socket.id} joined room: ${roomName}`);

    // Send chat history
    db.all("SELECT username, content, timestamp FROM messages WHERE room_name = ? ORDER BY timestamp ASC", [roomName], (err, rows) => {
      if (err) return console.error(err.message);
      socket.emit('chat_history', rows);
    });
  });

  // Send message
  socket.on('send_message', (data) => {
    const { room_name, username, content } = data;
    db.run("INSERT INTO messages (room_name, username, content) VALUES (?, ?, ?)", [room_name, username, content], function(err) {
      if (err) return console.error(err.message);
      const newMessage = {
        username,
        content,
        timestamp: new Date().toISOString()
      };
      io.to(room_name).emit('receive_message', newMessage);
    });
  });

  socket.on('disconnect', () => {
    console.log('User disconnected');
  });
});

const PORT = process.env.PORT || 3001;
server.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
