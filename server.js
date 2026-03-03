const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const path = require('path');

const app = express();
const server = http.createServer(app);
const io = new Server(server);

app.use(express.static(path.join(__dirname)));

const rooms = new Map();

function generateRoomCode() {
    return Math.random().toString(36).substring(2, 8).toUpperCase();
}

io.on('connection', (socket) => {
    console.log('用户连接:', socket.id);

    socket.on('createRoom', ({ playerName }, callback) => {
        const roomCode = generateRoomCode();
        const room = {
            code: roomCode,
            players: [{ id: socket.id, name: playerName, ready: false }],
            gameState: null,
            currentGame: null
        };
        rooms.set(roomCode, room);
        socket.join(roomCode);
        socket.roomCode = roomCode;
        socket.playerIndex = 0;
        
        console.log(`房间创建: ${roomCode} by ${playerName}`);
        callback({ success: true, roomCode, playerIndex: 0, players: room.players });
    });

    socket.on('joinRoom', ({ roomCode, playerName }, callback) => {
        const room = rooms.get(roomCode.toUpperCase());
        
        if (!room) {
            callback({ success: false, message: '房间不存在' });
            return;
        }
        
        if (room.players.length >= 2) {
            callback({ success: false, message: '房间已满' });
            return;
        }
        
        const playerIndex = room.players.length;
        room.players.push({ id: socket.id, name: playerName, ready: false });
        socket.join(roomCode);
        socket.roomCode = roomCode;
        socket.playerIndex = playerIndex;
        
        console.log(`玩家加入: ${playerName} 加入房间 ${roomCode}`);
        
        io.to(roomCode).emit('playerJoined', { 
            players: room.players,
            playerIndex 
        });
        
        callback({ success: true, roomCode, playerIndex, players: room.players });
    });

    socket.on('selectGame', ({ game }, callback) => {
        const roomCode = socket.roomCode;
        if (!roomCode) return;
        
        const room = rooms.get(roomCode);
        if (!room) return;
        
        room.currentGame = game;
        
        io.to(roomCode).emit('gameSelected', { game });
        console.log(`房间 ${roomCode} 选择了游戏: ${game}`);
        
        if (callback) callback({ success: true });
    });

    socket.on('rpsChoice', ({ choice }, callback) => {
        const roomCode = socket.roomCode;
        if (!roomCode) return;
        
        const room = rooms.get(roomCode);
        if (!room) return;
        
        const playerIndex = socket.playerIndex;
        
        if (!room.gameState) {
            room.gameState = {
                type: 'rps',
                round: 1,
                choices: [null, null],
                scores: [0, 0],
                currentTurn: 0
            };
        }
        
        room.gameState.choices[playerIndex] = choice;
        
        io.to(roomCode).emit('rpsUpdate', {
            choices: room.gameState.choices,
            scores: room.gameState.scores,
            currentTurn: room.gameState.currentTurn
        });
        
        if (room.gameState.choices[0] && room.gameState.choices[1]) {
            const result = calculateRPS(room.gameState.choices[0], room.gameState.choices[1]);
            
            if (result === 1) room.gameState.scores[0]++;
            else if (result === 2) room.gameState.scores[1]++;
            
            setTimeout(() => {
                io.to(roomCode).emit('rpsRoundResult', {
                    winner: result,
                    scores: room.gameState.scores,
                    choices: room.gameState.choices
                });
                
                room.gameState.choices = [null, null];
                
                if (room.gameState.scores[0] >= 2 || room.gameState.scores[1] >= 2) {
                    const loser = room.gameState.scores[0] > room.gameState.scores[1] ? 1 : 0;
                    const loserName = room.players[loser].name;
                    io.to(roomCode).emit('gameOver', { loser: loserName });
                    room.gameState = null;
                } else {
                    room.gameState.round++;
                    room.gameState.currentTurn = 0;
                }
            }, 1500);
        }
        
        if (callback) callback({ success: true });
    });

    socket.on('spinWheel', ({ result }, callback) => {
        const roomCode = socket.roomCode;
        if (!roomCode) return;
        
        const room = rooms.get(roomCode);
        if (!room) return;
        
        const loser = result === 0 ? room.players[0].name : room.players[1].name;
        
        io.to(roomCode).emit('wheelResult', { loser });
        
        if (callback) callback({ success: true });
    });

    socket.on('memoryCard', ({ cardIndex, emoji }, callback) => {
        const roomCode = socket.roomCode;
        if (!roomCode) return;
        
        const room = rooms.get(roomCode);
        if (!room) return;
        
        io.to(roomCode).emit('memoryCardRevealed', { 
            cardIndex, 
            emoji,
            playerIndex: socket.playerIndex 
        });
        
        if (callback) callback({ success: true });
    });

    socket.on('memoryMatch', ({ isMatch, playerIndex }, callback) => {
        const roomCode = socket.roomCode;
        if (!roomCode) return;
        
        const room = rooms.get(roomCode);
        if (!room) return;
        
        if (!room.gameState) {
            room.gameState = {
                type: 'memory',
                scores: [0, 0],
                matchedPairs: 0
            };
        }
        
        if (isMatch) {
            room.gameState.scores[playerIndex]++;
            room.gameState.matchedPairs++;
        }
        
        io.to(roomCode).emit('memoryScoreUpdate', {
            scores: room.gameState.scores,
            matchedPairs: room.gameState.matchedPairs
        });
        
        if (room.gameState.matchedPairs >= 8) {
            const loser = room.gameState.scores[0] > room.gameState.scores[1] ? 1 : 0;
            const loserName = room.players[loser].name;
            io.to(roomCode).emit('gameOver', { loser: loserName });
            room.gameState = null;
        }
        
        if (callback) callback({ success: true });
    });

    socket.on('rollDice', ({ value }, callback) => {
        const roomCode = socket.roomCode;
        if (!roomCode) return;
        
        const room = rooms.get(roomCode);
        if (!room) return;
        
        if (!room.gameState) {
            room.gameState = {
                type: 'dice',
                rolls: [null, null]
            };
        }
        
        room.gameState.rolls[socket.playerIndex] = value;
        
        io.to(roomCode).emit('diceRolled', {
            playerIndex: socket.playerIndex,
            value: value,
            rolls: room.gameState.rolls
        });
        
        if (room.gameState.rolls[0] && room.gameState.rolls[1]) {
            setTimeout(() => {
                const v1 = room.gameState.rolls[0];
                const v2 = room.gameState.rolls[1];
                
                let loserIndex;
                if (v1 < v2) loserIndex = 0;
                else if (v2 < v1) loserIndex = 1;
                else loserIndex = Math.random() < 0.5 ? 0 : 1;
                
                const loserName = room.players[loserIndex].name;
                io.to(roomCode).emit('gameOver', { loser: loserName });
                room.gameState = null;
            }, 500);
        }
        
        if (callback) callback({ success: true });
    });

    socket.on('playerReady', ({ ready }, callback) => {
        const roomCode = socket.roomCode;
        if (!roomCode) return;
        
        const room = rooms.get(roomCode);
        if (!room) return;
        
        room.players[socket.playerIndex].ready = ready;
        
        io.to(roomCode).emit('playerReadyUpdate', {
            playerIndex: socket.playerIndex,
            ready: ready
        });
        
        if (callback) callback({ success: true });
    });

    socket.on('disconnect', () => {
        console.log('用户断开:', socket.id);
        
        const roomCode = socket.roomCode;
        if (!roomCode) return;
        
        const room = rooms.get(roomCode);
        if (!room) return;
        
        const playerIndex = socket.playerIndex;
        room.players = room.players.filter(p => p.id !== socket.id);
        
        if (room.players.length === 0) {
            rooms.delete(roomCode);
            console.log(`房间 ${roomCode} 已删除`);
        } else {
            io.to(roomCode).emit('playerLeft', { 
                playerIndex,
                players: room.players 
            });
        }
    });
});

function calculateRPS(choice1, choice2) {
    if (choice1 === choice2) return 0;
    if (
        (choice1 === 'rock' && choice2 === 'scissors') ||
        (choice1 === 'scissors' && choice2 === 'paper') ||
        (choice1 === 'paper' && choice2 === 'rock')
    ) {
        return 1;
    }
    return 2;
}

const PORT = process.env.PORT || 3000;
server.listen(PORT, '0.0.0.0', () => {
    console.log(`服务器运行在 http://localhost:${PORT}`);
    console.log(`局域网访问: http://192.168.31.57:${PORT}`);
});
