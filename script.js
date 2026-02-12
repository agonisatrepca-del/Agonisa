// Get DOM elements
const basket = document.getElementById('basket');
const gameContainer = document.getElementById('game-container');
const scoreElement = document.getElementById('score');
const timerElement = document.getElementById('timer');
const levelElement = document.getElementById('level');
const messageOverlay = document.getElementById('message-overlay');
const messageTitle = document.getElementById('message-title');
const messageText = document.getElementById('message-text');
const restartBtn = document.getElementById('restart-btn');

// --- SOUND SYSTEM (Web Audio API) ---
const audioCtx = new (window.AudioContext || window.webkitAudioContext)();

function playSound(type) {
    if (audioCtx.state === 'suspended') { audioCtx.resume(); }
    const oscillator = audioCtx.createOscillator();
    const gainNode = audioCtx.createGain();
    oscillator.connect(gainNode);
    gainNode.connect(audioCtx.destination);

    if (type === 'good') {
        oscillator.type = 'sine';
        oscillator.frequency.setValueAtTime(500, audioCtx.currentTime);
        oscillator.frequency.exponentialRampToValueAtTime(1000, audioCtx.currentTime + 0.1);
        gainNode.gain.setValueAtTime(0.3, audioCtx.currentTime);
        gainNode.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.1);
        oscillator.start();
        oscillator.stop(audioCtx.currentTime + 0.1);
    } else if (type === 'bad') {
        oscillator.type = 'sawtooth';
        oscillator.frequency.setValueAtTime(150, audioCtx.currentTime);
        oscillator.frequency.linearRampToValueAtTime(100, audioCtx.currentTime + 0.3);
        gainNode.gain.setValueAtTime(0.3, audioCtx.currentTime);
        gainNode.gain.linearRampToValueAtTime(0.01, audioCtx.currentTime + 0.3);
        oscillator.start();
        oscillator.stop(audioCtx.currentTime + 0.3);
    } else if (type === 'monster') {
        oscillator.type = 'square';
        oscillator.frequency.setValueAtTime(100, audioCtx.currentTime);
        gainNode.gain.setValueAtTime(0.2, audioCtx.currentTime);
        gainNode.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.2);
        oscillator.start();
        oscillator.stop(audioCtx.currentTime + 0.2);
    }
}

// Game Configuration per Level
let currentLevel = 1;
// Testing: Monsters start at Level 5
function getTargetScore() { return 10 + (currentLevel - 1) * 5; }
function getFallSpeed() { return 3 + (currentLevel - 1); }
function getSpawnRate() { return Math.max(400, 1000 - (currentLevel - 1) * 100); }
function monstersEnabled() { return currentLevel >= 5; }

// Game State
let score = 0;
let timeLeft = 120; // 2 Minutes
let gameActive = false;
let spawnInterval;
let gameTimer;
let globalItems = [];
let basketLeft = 165;
const basketSpeed = 30;

// Initialize UI
messageOverlay.classList.remove('hidden');
messageTitle.innerText = "Candy Catcher 🍬";
messageText.innerText = "Level 1: Score " + getTargetScore() + " points to win!";
restartBtn.innerText = "Start Game";

// Listen for key presses
document.addEventListener('keydown', function (event) {
    if (!gameActive) return;
    if (event.key === 'ArrowLeft') {
        if (basketLeft > 0) basketLeft -= basketSpeed;
    }
    if (event.key === 'ArrowRight') {
        if (basketLeft < (400 - 70)) basketLeft += basketSpeed;
    }
    basket.style.left = basketLeft + 'px';
});

// --- MAIN GAME FUNCTIONS ---

function startGame() {
    if (audioCtx.state === 'suspended') { audioCtx.resume(); }

    // Reset State
    gameActive = true;
    score = 0;
    timeLeft = 120; // Reset Timer
    scoreElement.innerText = score;
    levelElement.innerText = currentLevel;
    messageOverlay.classList.add('hidden');

    // Clear old items
    const oldItems = document.querySelectorAll('.candy, .broccoli, .monster');
    oldItems.forEach(item => item.remove());
    globalItems = [];

    // Start Loops
    startTimer();
    clearInterval(spawnInterval);
    spawnInterval = setInterval(spawnItem, getSpawnRate());
}

function startTimer() {
    clearInterval(gameTimer);
    gameTimer = setInterval(function () {
        if (!gameActive) return;
        timeLeft--;
        updateTimerDisplay();

        if (timeLeft <= 0) {
            gameOver(false);
        }
    }, 1000);
}

function updateTimerDisplay() {
    const minutes = Math.floor(timeLeft / 60);
    const seconds = timeLeft % 60;
    const formattedSeconds = seconds < 10 ? '0' + seconds : seconds;
    timerElement.innerText = minutes + ':' + formattedSeconds;
}

function gameOver(won) {
    gameActive = false;
    clearInterval(gameTimer);
    clearInterval(spawnInterval);

    messageOverlay.classList.remove('hidden');

    if (won) {
        messageTitle.innerText = "LEVEL " + currentLevel + " COMPLETE! 🎉";
        messageTitle.style.color = "green";
        messageText.innerText = "You reached " + score + " points! Next is Level " + (currentLevel + 1) + (currentLevel === 4 ? "\nPrepare for Monsters!" : "");
        restartBtn.innerText = "Next Level >>";
        currentLevel++;
    } else {
        messageTitle.innerText = "GAME OVER 😞";
        messageTitle.style.color = "red";
        messageText.innerText = "Time's up! You needed " + getTargetScore() + " points.";
        restartBtn.innerText = "Try Again";
    }
}

// --- SPAWNING LOGIC ---

function spawnItem() {
    if (!gameActive) return;

    const item = document.createElement('div');
    const randomVal = Math.random();
    let type = 'candy';

    if (monstersEnabled() && randomVal < 0.1) {
        type = 'monster';
    } else if (randomVal < 0.4) {
        type = 'broccoli';
    }

    if (type === 'monster') {
        item.innerText = '👾';
        item.classList.add('monster');
        // Click to kill
        item.onmousedown = function () {
            if (!gameActive) return;
            playSound('good');
            item.classList.add('dead');
            setTimeout(() => {
                if (item.parentNode) item.remove();
                const idx = globalItems.indexOf(item);
                if (idx > -1) globalItems.splice(idx, 1);
            }, 200);
        };
    } else if (type === 'broccoli') {
        item.innerText = '🥦';
        item.classList.add('broccoli');
    } else {
        item.innerText = '🍬';
        item.classList.add('candy');
    }

    // Start Position
    let startX = Math.floor(Math.random() * 370);
    let currentX = startX;
    item.style.left = startX + 'px';
    item.style.top = '0px';

    gameContainer.appendChild(item);
    globalItems.push(item);

    let itemTop = 0;
    const fallSpeed = type === 'monster' ? getFallSpeed() * 1.5 : getFallSpeed();
    let tick = 0; // For sine wave animation

    const fallInterval = setInterval(function () {
        if (!gameActive) {
            clearInterval(fallInterval);
            if (item.parentNode) item.parentNode.removeChild(item);
            return;
        }

        if (item.classList.contains('dead')) {
            clearInterval(fallInterval);
            return;
        }

        // --- ZIG ZAG FALLING for Monster ---
        if (type === 'monster') {
            tick += 0.1;
            // Oscillate +/- 50px
            currentX = startX + Math.sin(tick) * 50;

            // Keep in bounds
            if (currentX < 0) currentX = 0;
            if (currentX > 370) currentX = 370;

            item.style.left = currentX + 'px';
        }

        itemTop += fallSpeed;
        item.style.top = itemTop + 'px';

        const itemRect = item.getBoundingClientRect();

        // --- MONSTER EAT CANDY ---
        if (type === 'monster') {
            globalItems.forEach(otherItem => {
                if (otherItem !== item && otherItem.classList.contains('candy') && !otherItem.classList.contains('dead')) {
                    const otherRect = otherItem.getBoundingClientRect();
                    if (
                        itemRect.left < otherRect.right &&
                        itemRect.right > otherRect.left &&
                        itemRect.top < otherRect.bottom &&
                        itemRect.bottom > otherRect.top
                    ) {
                        playSound('monster');
                        otherItem.remove();
                        const idx = globalItems.indexOf(otherItem);
                        if (idx > -1) globalItems.splice(idx, 1);
                    }
                }
            });
        }

        // --- COLLISION WITH BASKET ---
        const basketRect = basket.getBoundingClientRect();

        if (
            itemRect.left < basketRect.right &&
            itemRect.right > basketRect.left &&
            itemRect.top < basketRect.bottom &&
            itemRect.bottom > basketRect.top
        ) {
            if (type === 'monster') {
                score -= 5;
                playSound('bad');
            } else if (type === 'broccoli') {
                score -= 2;
                playSound('bad');
            } else {
                score += 1;
                playSound('good');
            }
            scoreElement.innerText = score;

            if (score >= getTargetScore()) {
                gameOver(true);
            }

            clearInterval(fallInterval);
            item.remove();
            const idx = globalItems.indexOf(item);
            if (idx > -1) globalItems.splice(idx, 1);
            return;
        }

        // --- MISSED ---
        if (itemTop > 580) {
            clearInterval(fallInterval);
            item.remove();
            const idx = globalItems.indexOf(item);
            if (idx > -1) globalItems.splice(idx, 1);
        }

    }, 20);
}

window.startGame = startGame;
