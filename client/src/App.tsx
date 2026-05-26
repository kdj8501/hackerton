import React, { useState, useEffect, useRef } from 'react';
import { io, Socket } from 'socket.io-client';
import './App.css';

interface Message {
  username: string;
  content: string;
  timestamp: string;
}

const socket: Socket = io(`http://${window.location.hostname}:3001`);

function App() {
  const [username, setUsername] = useState('');
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [rooms, setRooms] = useState<string[]>([]);
  const [currentRoom, setCurrentRoom] = useState('');
  const [messages, setMessages] = useState<Message[]>([]);
  const [newMessage, setNewMessage] = useState('');
  const [newRoomName, setNewRoomName] = useState('');
  const [showSidebar, setShowSidebar] = useState(true);
  
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    socket.on('rooms_list', (roomsList: string[]) => {
      setRooms(roomsList);
      if (!currentRoom && roomsList.length > 0) {
        joinRoom(roomsList[0]);
      }
    });

    socket.on('chat_history', (history: Message[]) => {
      setMessages(history);
    });

    socket.on('receive_message', (message: Message) => {
      setMessages((prev) => [...prev, message]);
    });

    socket.emit('get_rooms');

    return () => {
      socket.off('rooms_list');
      socket.off('chat_history');
      socket.off('receive_message');
    };
  }, [currentRoom]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    if (username.trim()) {
      setIsLoggedIn(true);
    }
  };

  const joinRoom = (roomName: string) => {
    setCurrentRoom(roomName);
    setMessages([]);
    socket.emit('join_room', roomName);
    if (window.innerWidth <= 768) {
      setShowSidebar(false);
    }
  };

  const handleCreateRoom = (e: React.FormEvent) => {
    e.preventDefault();
    if (newRoomName.trim()) {
      socket.emit('create_room', newRoomName);
      setNewRoomName('');
    }
  };

  const handleSendMessage = (e: React.FormEvent) => {
    e.preventDefault();
    if (newMessage.trim() && currentRoom) {
      socket.emit('send_message', {
        room_name: currentRoom,
        username,
        content: newMessage
      });
      setNewMessage('');
    }
  };

  if (!isLoggedIn) {
    return (
      <div className="login-screen">
        <form className="login-card" onSubmit={handleLogin}>
          <h1>Demo Chat</h1>
          <input
            type="text"
            placeholder="Enter your nickname..."
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            required
          />
          <button type="submit">Join Chat</button>
        </form>
      </div>
    );
  }

  return (
    <div className="app-container">
      {/* Sidebar */}
      <div className={`sidebar ${!showSidebar ? 'hidden' : ''}`}>
        <div className="sidebar-header">
          <h3>Chat Rooms</h3>
          <span style={{ fontSize: '0.8rem', color: '#666' }}>User: {username}</span>
        </div>
        <div className="room-list">
          {rooms.map((room) => (
            <div
              key={room}
              className={`room-item ${currentRoom === room ? 'active' : ''}`}
              onClick={() => joinRoom(room)}
            >
              # {room}
            </div>
          ))}
        </div>
        <form className="create-room" onSubmit={handleCreateRoom}>
          <input
            type="text"
            placeholder="New room..."
            value={newRoomName}
            onChange={(e) => setNewRoomName(e.target.value)}
          />
          <button type="submit">+</button>
        </form>
      </div>

      {/* Main Chat Area */}
      <div className="chat-area">
        <div className="chat-header">
          <button className="back-button" onClick={() => setShowSidebar(true)}>←</button>
          <h2>{currentRoom ? `# ${currentRoom}` : 'Select a Room'}</h2>
        </div>
        
        <div className="messages-container">
          {messages.map((msg, index) => (
            <div
              key={index}
              className={`message ${msg.username === username ? 'mine' : 'others'}`}
            >
              {msg.username !== username && (
                <div className="message-info">{msg.username}</div>
              )}
              <div className="message-content">{msg.content}</div>
              <div className="message-time">
                {new Date(msg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
              </div>
            </div>
          ))}
          <div ref={messagesEndRef} />
        </div>

        <form className="input-area" onSubmit={handleSendMessage}>
          <input
            type="text"
            placeholder="Type a message..."
            value={newMessage}
            onChange={(e) => setNewMessage(e.target.value)}
          />
          <button type="submit">Send</button>
        </form>
      </div>
    </div>
  );
}

export default App;
