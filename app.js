let socket;
let playerName = '';
let playerIndex = -1;
let currentRoomCode = '';
let isHost = false;

const app = {
    player1: '',
    player2: '',
    currentGame: '',
    
    init() {
        this.connectSocket();
        this.bindEvents();
    },
    
    connectSocket() {
        socket = io();
        
        socket.on('connect', () => {
            console.log('Connected to server');
        });
        
        socket.on('playerJoined', (data) => {
            console.log('Player joined:', data);
            this.updatePlayersDisplay(data.players);
            if (data.players.length === 2) {
                this.showPage('game-select-page');
            }
        });
        
        socket.on('gameSelected', (data) => {
            this.startGame(data.game);
        });
        
        socket.on('rpsUpdate', (data) => {
            rpsGame.syncUpdate(data);
        });
        
        socket.on('rpsRoundResult', (data) => {
            rpsGame.showRoundResult(data);
        });
        
        socket.on('wheelResult', (data) => {
            this.showResult(data.loser);
        });
        
        socket.on('memoryCardRevealed', (data) => {
            memoryGame.syncReveal(data);
        });
        
        socket.on('memoryScoreUpdate', (data) => {
            memoryGame.syncScore(data);
        });
        
        socket.on('diceRolled', (data) => {
            diceGame.syncRoll(data);
        });
        
        socket.on('gameOver', (data) => {
            this.showResult(data.loser);
        });
        
        socket.on('playerLeft', (data) => {
            alert('对方已离开房间');
            this.resetRoom();
        });
    },
    
    bindEvents() {
        document.getElementById('create-room-btn').addEventListener('click', () => this.createRoom());
        document.getElementById('join-room-btn').addEventListener('click', () => this.joinRoom());
        
        document.querySelectorAll('.game-card').forEach(card => {
            card.addEventListener('click', () => this.selectGame(card.dataset.game));
        });
        
        document.getElementById('back-select-rps').addEventListener('click', () => this.showPage('game-select-page'));
        document.getElementById('back-select-wheel').addEventListener('click', () => this.showPage('game-select-page'));
        document.getElementById('back-select-memory').addEventListener('click', () => this.showPage('game-select-page'));
        document.getElementById('back-select-dice').addEventListener('click', () => this.showPage('game-select-page'));
        document.getElementById('play-again-btn').addEventListener('click', () => this.showPage('game-select-page'));
        document.getElementById('home-btn').addEventListener('click', () => this.goHome());
        
        document.querySelectorAll('.rps-btn').forEach(btn => {
            btn.addEventListener('click', () => rpsGame.makeChoice(btn.dataset.choice));
        });
        
        document.getElementById('spin-btn').addEventListener('click', () => wheelGame.spin());
        document.getElementById('roll-btn').addEventListener('click', () => diceGame.roll());
    },
    
    createRoom() {
        playerName = document.getElementById('player-name').value.trim();
        if (!playerName) {
            alert('请输入你的名字');
            return;
        }
        
        isHost = true;
        socket.emit('createRoom', { playerName }, (response) => {
            if (response.success) {
                currentRoomCode = response.roomCode;
                playerIndex = response.playerIndex;
                this.showWaitingRoom(response.roomCode, response.players);
            } else {
                alert(response.message || '创建房间失败');
            }
        });
    },
    
    joinRoom() {
        playerName = document.getElementById('player-name').value.trim();
        const roomCode = document.getElementById('join-room-code').value.trim().toUpperCase();
        
        if (!playerName) {
            alert('请输入你的名字');
            return;
        }
        if (!roomCode) {
            alert('请输入房间号');
            return;
        }
        
        isHost = false;
        socket.emit('joinRoom', { roomCode, playerName }, (response) => {
            if (response.success) {
                currentRoomCode = response.roomCode;
                playerIndex = response.playerIndex;
                this.updatePlayersDisplay(response.players);
                if (response.players.length === 2) {
                    this.showPage('game-select-page');
                } else {
                    this.showWaitingRoom(response.roomCode, response.players);
                }
            } else {
                alert(response.message || '加入房间失败');
            }
        });
    },
    
    showWaitingRoom(roomCode, players) {
        const hint = document.getElementById('room-hint');
        hint.innerHTML = `
            <div class="room-code-display">
                <div class="code">${roomCode}</div>
                <div class="hint">房间号已生成，分享给朋友吧！</div>
            </div>
            <div class="waiting-message">
                <span class="spinner">⏳</span>
                <div>等待对方加入...</div>
            </div>
        `;
        
        this.player1 = players[0]?.name || '';
        this.player2 = players[1]?.name || '';
    },
    
    updatePlayersDisplay(players) {
        if (players.length >= 1) {
            document.getElementById('display-player1').textContent = players[0].name;
            this.player1 = players[0].name;
        }
        if (players.length >= 2) {
            document.getElementById('display-player2').textContent = players[1].name;
            this.player2 = players[1].name;
        }
    },
    
    selectGame(game) {
        this.currentGame = game;
        
        socket.emit('selectGame', { game }, (response) => {
            if (response.success) {
                this.startGame(game);
            }
        });
    },
    
    startGame(game) {
        switch(game) {
            case 'rps':
                rpsGame.init();
                break;
            case 'wheel':
                wheelGame.init();
                break;
            case 'memory':
                memoryGame.init();
                break;
            case 'dice':
                diceGame.init();
                break;
        }
    },
    
    showPage(pageId) {
        document.querySelectorAll('.page').forEach(page => {
            page.classList.remove('active');
        });
        document.getElementById(pageId).classList.add('active');
    },
    
    showResult(loser) {
        document.getElementById('loser-name').textContent = loser;
        
        const messages = [
            '加油洗碗哦~ 💪',
            '洗得干净有奖励哦~ 🍬',
            '记得用洗洁精~ 🧴',
            '碗在等你~ 🥣',
            '下次一定能赢回来！'
        ];
        document.getElementById('result-message').textContent = 
            messages[Math.floor(Math.random() * messages.length)];
        
        this.showPage('result-page');
    },
    
    goHome() {
        this.resetRoom();
        this.showPage('home-page');
    },
    
    resetRoom() {
        currentRoomCode = '';
        playerIndex = -1;
        isHost = false;
        document.getElementById('room-hint').textContent = '创建房间后，将房间号发给朋友一起玩';
    },
    
    getRandomWinner() {
        return Math.random() < 0.5 ? this.player1 : this.player2;
    }
};

const rpsGame = {
    score1: 0,
    score2: 0,
    currentTurn: 0,
    
    init() {
        this.score1 = 0;
        this.score2 = 0;
        this.currentTurn = 0;
        
        document.getElementById('rps-player1').textContent = app.player1;
        document.getElementById('rps-player2').textContent = app.player2;
        document.getElementById('rps-score1').textContent = '0';
        document.getElementById('rps-score2').textContent = '0';
        document.getElementById('rps-hand1').textContent = '❓';
        document.getElementById('rps-hand2').textContent = '❓';
        document.getElementById('rps-turn').textContent = `${app.player1} 出拳`;
        
        this.enableButtons(true);
        
        app.showPage('rps-page');
    },
    
    enableButtons(enable) {
        document.querySelectorAll('.rps-btn').forEach(btn => {
            btn.disabled = !enable;
        });
    },
    
    makeChoice(choice) {
        socket.emit('rpsChoice', { choice }, (response) => {
            if (response.success) {
                this.showMyChoice(choice);
            }
        });
    },
    
    showMyChoice(choice) {
        if (playerIndex === 0) {
            document.getElementById('rps-hand1').textContent = this.getEmoji(choice);
            document.getElementById('rps-turn').textContent = `等待 ${app.player2} 出拳...`;
        } else {
            document.getElementById('rps-hand2').textContent = this.getEmoji(choice);
            document.getElementById('rps-turn').textContent = `等待 ${app.player1} 出拳...`;
        }
        this.enableButtons(false);
    },
    
    syncUpdate(data) {
        if (data.choices[0]) {
            document.getElementById('rps-hand1').textContent = this.getEmoji(data.choices[0]);
        }
        if (data.choices[1]) {
            document.getElementById('rps-hand2').textContent = this.getEmoji(data.choices[1]);
        }
        
        document.getElementById('rps-score1').textContent = data.scores[0];
        document.getElementById('rps-score2').textContent = data.scores[1];
    },
    
    showRoundResult(data) {
        let message;
        if (data.winner === 0) {
            message = `${app.player1} 赢了这局！`;
        } else if (data.winner === 1) {
            message = `${app.player2} 赢了这局！`;
        } else {
            message = '平局！';
        }
        document.getElementById('rps-turn').textContent = message;
        
        this.score1 = data.scores[0];
        this.score2 = data.scores[1];
        
        setTimeout(() => {
            if (this.score1 >= 2 || this.score2 >= 2) {
                return;
            }
            
            document.getElementById('rps-hand1').textContent = '❓';
            document.getElementById('rps-hand2').textContent = '❓';
            document.getElementById('rps-turn').textContent = `${app.player1} 出拳`;
            this.enableButtons(true);
        }, 1500);
    },
    
    getEmoji(choice) {
        const emojis = { rock: '✊', scissors: '✌️', paper: '🖐️' };
        return emojis[choice];
    }
};

const wheelGame = {
    spinning: false,
    
    init() {
        this.spinning = false;
        document.getElementById('wheel-player1').textContent = app.player1;
        document.getElementById('wheel-player2').textContent = app.player2;
        document.getElementById('wheel').style.transform = 'rotate(0deg)';
        document.getElementById('spin-btn').disabled = !isHost;
        document.getElementById('spin-btn').textContent = isHost ? '转动转盘' : '等待房主转动...';
        
        app.showPage('wheel-page');
    },
    
    spin() {
        if (this.spinning || !isHost) return;
        this.spinning = true;
        
        const wheel = document.getElementById('wheel');
        const spinBtn = document.getElementById('spin-btn');
        spinBtn.disabled = true;
        spinBtn.textContent = '转动中...';
        
        const segments = 6;
        const segmentAngle = 360 / segments;
        const result = Math.floor(Math.random() * 2);
        
        const baseRotation = 360 * 5;
        const finalRotation = baseRotation + (result * 2 * segmentAngle) + (segmentAngle / 2);
        
        wheel.style.transform = `rotate(${finalRotation}deg)`;
        
        socket.emit('spinWheel', { result }, (response) => {
            if (response.success) {
                setTimeout(() => {
                    this.spinning = false;
                    spinBtn.disabled = !isHost;
                    spinBtn.textContent = isHost ? '转动转盘' : '等待房主转动...';
                }, 4500);
            }
        });
    }
};

const memoryGame = {
    cards: [],
    flippedCards: [],
    matchedPairs: 0,
    score1: 0,
    score2: 0,
    currentTurn: 0,
    canFlip: true,
    
    emojis: ['🐱', '🐶', '🐰', '🐻', '🦊', '🐼', '🐨', '🐯'],
    
    init() {
        this.cards = [];
        this.flippedCards = [];
        this.matchedPairs = 0;
        this.score1 = 0;
        this.score2 = 0;
        this.currentTurn = 0;
        this.canFlip = true;
        
        document.getElementById('memory-player1').textContent = app.player1;
        document.getElementById('memory-player2').textContent = app.player2;
        document.getElementById('memory-score1').textContent = '0';
        document.getElementById('memory-score2').textContent = '0';
        document.getElementById('memory-turn').textContent = `${app.player1} 的回合`;
        
        this.createCards();
        app.showPage('memory-page');
    },
    
    createCards() {
        const grid = document.getElementById('memory-grid');
        grid.innerHTML = '';
        
        const pairs = [...this.emojis, ...this.emojis];
        this.shuffle(pairs);
        
        pairs.forEach((emoji, index) => {
            const card = document.createElement('div');
            card.className = 'memory-card';
            card.dataset.emoji = emoji;
            card.dataset.index = index;
            card.textContent = '❓';
            card.addEventListener('click', () => this.flipCard(card));
            grid.appendChild(card);
            this.cards.push(card);
        });
    },
    
    shuffle(array) {
        for (let i = array.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [array[i], array[j]] = [array[j], array[i]];
        }
    },
    
    flipCard(card) {
        if (!this.canFlip || card.classList.contains('flipped') || card.classList.contains('matched')) {
            return;
        }
        
        card.classList.add('flipped');
        card.textContent = card.dataset.emoji;
        this.flippedCards.push(card);
        
        socket.emit('memoryCard', { 
            cardIndex: parseInt(card.dataset.index), 
            emoji: card.dataset.emoji 
        }, (response) => {
            if (response.success) {
                if (this.flippedCards.length === 2) {
                    this.canFlip = false;
                    this.checkMatch();
                }
            }
        });
    },
    
    checkMatch() {
        const [card1, card2] = this.flippedCards;
        const match = card1.dataset.emoji === card2.dataset.emoji;
        
        socket.emit('memoryMatch', { 
            isMatch: match, 
            playerIndex: this.currentTurn 
        }, (response) => {
            if (match) {
                card1.classList.add('matched');
                card2.classList.add('matched');
                this.matchedPairs++;
                
                this.currentTurn = this.currentTurn === 0 ? 1 : 0;
                document.getElementById('memory-turn').textContent = 
                    `${this.currentTurn === 0 ? app.player1 : app.player2} 的回合`;
                
                this.flippedCards = [];
                this.canFlip = true;
            } else {
                setTimeout(() => {
                    card1.classList.remove('flipped');
                    card2.classList.remove('flipped');
                    card1.textContent = '❓';
                    card2.textContent = '❓';
                    
                    this.currentTurn = this.currentTurn === 0 ? 1 : 0;
                    document.getElementById('memory-turn').textContent = 
                        `${this.currentTurn === 0 ? app.player1 : app.player2} 的回合`;
                    
                    this.flippedCards = [];
                    this.canFlip = true;
                }, 1000);
            }
        });
    },
    
    syncReveal(data) {
        const card = this.cards[data.cardIndex];
        if (card && !card.classList.contains('flipped')) {
            card.classList.add('flipped');
            card.textContent = data.emoji;
        }
    },
    
    syncScore(data) {
        this.score1 = data.scores[0];
        this.score2 = data.scores[1];
        this.matchedPairs = data.matchedPairs;
        
        document.getElementById('memory-score1').textContent = this.score1;
        document.getElementById('memory-score2').textContent = this.score2;
    }
};

const diceGame = {
    rolling: false,
    
    init() {
        this.rolling = false;
        document.getElementById('dice-player1').textContent = app.player1;
        document.getElementById('dice-player2').textContent = app.player2;
        document.getElementById('dice1').textContent = '🎲';
        document.getElementById('dice2').textContent = '🎲';
        document.getElementById('dice1').classList.remove('rolling');
        document.getElementById('dice2').classList.remove('rolling');
        document.getElementById('dice-result1').textContent = '等待掷骰...';
        document.getElementById('dice-result2').textContent = '等待掷骰...';
        document.getElementById('roll-btn').disabled = false;
        document.getElementById('roll-btn').textContent = '掷骰子';
        
        app.showPage('dice-page');
    },
    
    roll() {
        if (this.rolling) return;
        this.rolling = true;
        
        const rollBtn = document.getElementById('roll-btn');
        rollBtn.disabled = true;
        rollBtn.textContent = '掷骰中...';
        
        const dice1 = document.getElementById('dice1');
        const dice2 = document.getElementById('dice2');
        
        dice1.classList.add('rolling');
        dice2.classList.add('rolling');
        
        const result = Math.floor(Math.random() * 6) + 1;
        
        socket.emit('rollDice', { value: result }, (response) => {
            if (response.success) {
                setTimeout(() => {
                    dice1.classList.remove('rolling');
                    dice2.classList.remove('rolling');
                }, 1500);
            }
        });
    },
    
    syncRoll(data) {
        const dice1 = document.getElementById('dice1');
        const dice2 = document.getElementById('dice2');
        
        dice1.classList.remove('rolling');
        dice2.classList.remove('rolling');
        
        const diceEmojis = ['⚀', '⚁', '⚂', '⚃', '⚄', '⚅'];
        
        if (data.playerIndex === 0) {
            dice1.textContent = diceEmojis[data.value - 1];
            document.getElementById('dice-result1').textContent = `${app.player1}: ${data.value} 点`;
        } else {
            dice2.textContent = diceEmojis[data.value - 1];
            document.getElementById('dice-result2').textContent = `${app.player2}: ${data.value} 点`;
        }
        
        if (data.rolls[0] && data.rolls[1]) {
            this.rolling = false;
            document.getElementById('roll-btn').disabled = false;
            document.getElementById('roll-btn').textContent = '掷骰子';
        }
    }
};

document.addEventListener('DOMContentLoaded', () => {
    app.init();
});
