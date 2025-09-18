// server.js
const express = require('express');
const http = require('http');
const socketIo = require('socket.io');
const path = require('path');

const app = express();
const server = http.createServer(app);
const io = socketIo(server, {
    cors: {
        origin: "*",
        methods: ["GET", "POST"]
    }
});

// Serve static files from the public directory
app.use(express.static(path.join(__dirname, 'public')));

// Store room data
const rooms = new Map();

// Socket.io connection handling
io.on('connection', (socket) => {
    console.log('User connected:', socket.id);
    
    // Handle joining a room
    socket.on('join-room', (data) => {
        const { roomId, userName } = data;
        
        // Join the room
        socket.join(roomId);
        
        // Store user info
        socket.roomId = roomId;
        socket.userName = userName;
        
        // Initialize room if it doesn't exist
        if (!rooms.has(roomId)) {
            rooms.set(roomId, new Map());
        }
        
        // Add user to room
        rooms.get(roomId).set(socket.id, { userName });
        
        // Notify others in the room
        socket.to(roomId).emit('user-joined', {
            userId: socket.id,
            name: userName
        });
        
        console.log(`${userName} joined room: ${roomId}`);
    });
    
    // Handle WebRTC offer
    socket.on('offer', (data) => {
        socket.to(data.to).emit('offer', {
            offer: data.offer,
            from: socket.id
        });
    });
    
    // Handle WebRTC answer
    socket.on('answer', (data) => {
        socket.to(data.to).emit('answer', {
            answer: data.answer,
            from: socket.id
        });
    });
    
    // Handle ICE candidates
    socket.on('ice-candidate', (data) => {
        socket.to(data.to).emit('ice-candidate', {
            candidate: data.candidate,
            from: socket.id
        });
    });
    
    // Handle leaving a room
    socket.on('leave-room', (data) => {
        const { roomId, userName } = data;
        
        // Notify others in the room
        socket.to(roomId).emit('user-left', {
            userId: socket.id,
            name: userName
        });
        
        // Remove user from room
        if (rooms.has(roomId)) {
            rooms.get(roomId).delete(socket.id);
            
            // Clean up room if empty
            if (rooms.get(roomId).size === 0) {
                rooms.delete(roomId);
            }
        }
        
        // Leave the room
        socket.leave(roomId);
        
        console.log(`${userName} left room: ${roomId}`);
    });
    
    // Handle disconnection
    socket.on('disconnect', () => {
        const roomId = socket.roomId;
        const userName = socket.userName;
        
        if (roomId) {
            // Notify others in the room
            socket.to(roomId).emit('user-left', {
                userId: socket.id,
                name: userName
            });
            
            // Remove user from room
            if (rooms.has(roomId)) {
                rooms.get(roomId).delete(socket.id);
                
                // Clean up room if empty
                if (rooms.get(roomId).size === 0) {
                    rooms.delete(roomId);
                }
            }
        }
        
        console.log('User disconnected:', socket.id);
    });
});

// Start server
const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
});