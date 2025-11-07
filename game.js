// Canvas setup
const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');
canvas.width = 800;
canvas.height = 600;

// Game state
let gameState = 'start'; // 'start', 'playing', 'gameOver'
let score = 0;
let lives = 3;
let bossActive = false;
let lastBossScore = 0;

// Player
const player = {
    x: canvas.width / 2,
    y: canvas.height - 80,
    width: 50,
    height: 50,
    speed: 5,
    color: '#00ffff',
    shield: false,
    shieldTimer: 0,
    fastShooting: false,
    fastShootingTimer: 0,
    godMode: false
};

// Bullets
const bullets = [];
let shootCooldown = 0;
const normalShootCooldown = 10;
const fastShootCooldown = 3;

// Enemies
const enemies = [];
let enemySpawnTimer = 0;
const enemySpawnInterval = 60;

// Boss
let boss = null;
const bossBullets = [];
let bossShootTimer = 0;
const bossShootInterval = 90;

// Power-ups
const powerUps = [];
let powerUpSpawnTimer = 0;
const powerUpSpawnInterval = 300; // Spawn every ~5 seconds at 60fps
const SHIELD_DURATION = 600; // 10 seconds at 60fps
const FAST_SHOOTING_DURATION = 600; // 10 seconds at 60fps

// Input handling
const keys = {};
const mouse = {
    x: 0,
    y: 0,
    clicked: false
};

// Event listeners
document.addEventListener('keydown', (e) => {
    // Don't process game keys if console is open and input is focused
    if (consoleOpen && document.activeElement === consoleInput) {
        return;
    }
    
    keys[e.key.toLowerCase()] = true;
    if (e.key === ' ' || e.code === 'Space') {
        e.preventDefault();
        shoot();
    }
});

document.addEventListener('keyup', (e) => {
    keys[e.key.toLowerCase()] = false;
});

canvas.addEventListener('mousemove', (e) => {
    const rect = canvas.getBoundingClientRect();
    mouse.x = e.clientX - rect.left;
    mouse.y = e.clientY - rect.top;
});

canvas.addEventListener('click', () => {
    if (gameState === 'playing') {
        shoot();
    }
});

document.getElementById('startButton').addEventListener('click', startGame);
document.getElementById('restartButton').addEventListener('click', startGame);

// Console system
let consoleOpen = false;
const consoleContainer = document.getElementById('consoleContainer');
const consoleInput = document.getElementById('consoleInput');
const consoleOutput = document.getElementById('consoleOutput');
const consoleClose = document.getElementById('consoleClose');

function addConsoleLine(text) {
    const line = document.createElement('div');
    line.className = 'console-line';
    line.textContent = text;
    consoleOutput.appendChild(line);
    consoleOutput.scrollTop = consoleOutput.scrollHeight;
}

function toggleConsole() {
    consoleOpen = !consoleOpen;
    if (consoleOpen) {
        consoleContainer.style.display = 'flex';
        consoleInput.focus();
    } else {
        consoleContainer.style.display = 'none';
        consoleInput.blur();
    }
}

function processCheatCode(code) {
    const lowerCode = code.toLowerCase().trim();
    
    if (lowerCode === 'god') {
        player.godMode = !player.godMode;
        if (player.godMode) {
            addConsoleLine('God mode ENABLED - You are now invincible!');
            playPowerUpSound();
        } else {
            addConsoleLine('God mode DISABLED');
        }
        return true;
    }
    
    return false;
}

// Console event listeners
document.addEventListener('keydown', (e) => {
    // Toggle console with ` key (backtick)
    if (e.key === '`' || e.key === '~') {
        e.preventDefault();
        toggleConsole();
    }
    
    // Handle console input
    if (consoleOpen && e.key === 'Enter') {
        e.preventDefault();
        const code = consoleInput.value;
        if (code.trim()) {
            addConsoleLine(`> ${code}`);
            if (!processCheatCode(code)) {
                addConsoleLine('Unknown command. Type "god" to enable god mode.');
            }
            consoleInput.value = '';
        }
    }
    
    // Close console with Escape
    if (consoleOpen && e.key === 'Escape') {
        e.preventDefault();
        toggleConsole();
    }
});

consoleClose.addEventListener('click', () => {
    toggleConsole();
});

// Prevent console input from triggering game actions
consoleInput.addEventListener('keydown', (e) => {
    e.stopPropagation();
});

// Sound system using Web Audio API
let audioContext = null;

function getAudioContext() {
    if (!audioContext) {
        audioContext = new (window.AudioContext || window.webkitAudioContext)();
    }
    // Resume audio context if suspended (required for some browsers)
    if (audioContext.state === 'suspended') {
        audioContext.resume();
    }
    return audioContext;
}

function playSound(frequency, duration, type = 'sine', volume = 0.3) {
    try {
        const ctx = getAudioContext();
        const oscillator = ctx.createOscillator();
        const gainNode = ctx.createGain();
        
        oscillator.connect(gainNode);
        gainNode.connect(ctx.destination);
        
        oscillator.frequency.value = frequency;
        oscillator.type = type;
        gainNode.gain.setValueAtTime(volume, ctx.currentTime);
        gainNode.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + duration);
        
        oscillator.start(ctx.currentTime);
        oscillator.stop(ctx.currentTime + duration);
    } catch (e) {
        // Silently fail if audio context is not available
        console.log('Audio not available');
    }
}

function playShootSound() {
    playSound(800, 0.1, 'square', 0.2);
}

function playExplosionSound() {
    playSound(200, 0.3, 'sawtooth', 0.3);
}

function playBossHitSound() {
    playSound(150, 0.2, 'sawtooth', 0.4);
}

function playBossDefeatSound() {
    // Multi-tone victory sound
    playSound(400, 0.2, 'sine', 0.3);
    setTimeout(() => playSound(600, 0.2, 'sine', 0.3), 100);
    setTimeout(() => playSound(800, 0.3, 'sine', 0.3), 200);
}

function playPlayerHitSound() {
    playSound(100, 0.4, 'sawtooth', 0.4);
}

function playBossSpawnSound() {
    // Low ominous sound
    playSound(80, 0.5, 'sawtooth', 0.5);
    setTimeout(() => playSound(120, 0.3, 'sawtooth', 0.4), 200);
}

function playBossShootSound() {
    playSound(300, 0.15, 'square', 0.25);
}

function playPowerUpSound() {
    // Pleasant ascending sound
    playSound(400, 0.2, 'sine', 0.3);
    setTimeout(() => playSound(600, 0.2, 'sine', 0.3), 100);
    setTimeout(() => playSound(800, 0.2, 'sine', 0.3), 200);
}

// Background music (looping low tone)
let backgroundMusicInterval = null;
function startBackgroundMusic() {
    if (backgroundMusicInterval) return;
    let noteIndex = 0;
    const notes = [200, 220, 240, 220];
    backgroundMusicInterval = setInterval(() => {
        if (gameState === 'playing') {
            playSound(notes[noteIndex], 0.3, 'sine', 0.1);
            noteIndex = (noteIndex + 1) % notes.length;
        }
    }, 600);
}

function stopBackgroundMusic() {
    if (backgroundMusicInterval) {
        clearInterval(backgroundMusicInterval);
        backgroundMusicInterval = null;
    }
}

// Game functions
function startGame() {
    gameState = 'playing';
    score = 0;
    lives = 3;
    bullets.length = 0;
    enemies.length = 0;
    bossBullets.length = 0;
    powerUps.length = 0;
    enemySpawnTimer = 0;
    bossShootTimer = 0;
    powerUpSpawnTimer = 0;
    shootCooldown = 0;
    boss = null;
    bossActive = false;
    lastBossScore = 0;
    player.x = canvas.width / 2;
    player.y = canvas.height - 80;
    player.shield = false;
    player.shieldTimer = 0;
    player.fastShooting = false;
    player.fastShootingTimer = 0;
    player.godMode = false;
    
    document.getElementById('startScreen').style.display = 'none';
    document.getElementById('gameOverScreen').style.display = 'none';
    document.getElementById('bossHealthContainer').style.display = 'none';
    updateUI();
    startBackgroundMusic();
    gameLoop();
}

function updateUI() {
    document.getElementById('score').textContent = score;
    document.getElementById('lives').textContent = lives;
    
    // Update boost indicators
    if (player.shield) {
        document.getElementById('shieldBoost').style.display = 'flex';
    } else {
        document.getElementById('shieldBoost').style.display = 'none';
    }
    
    if (player.fastShooting) {
        document.getElementById('fastShootingBoost').style.display = 'flex';
    } else {
        document.getElementById('fastShootingBoost').style.display = 'none';
    }
    
    // Update god mode indicator (add to boost indicators if needed)
    // God mode is shown visually on the player itself
}

function shoot() {
    if (gameState !== 'playing' || shootCooldown > 0) return;
    
    const cooldown = player.fastShooting ? fastShootCooldown : normalShootCooldown;
    shootCooldown = cooldown;
    
    bullets.push({
        x: player.x + player.width / 2,
        y: player.y,
        width: 5,
        height: 15,
        speed: 8,
        color: '#ffff00'
    });
    playShootSound();
}

function updatePlayer() {
    // Movement
    if ((keys['a'] || keys['arrowleft']) && player.x > 0) {
        player.x -= player.speed;
    }
    if ((keys['d'] || keys['arrowright']) && player.x < canvas.width - player.width) {
        player.x += player.speed;
    }
    if ((keys['w'] || keys['arrowup']) && player.y > 0) {
        player.y -= player.speed;
    }
    if ((keys['s'] || keys['arrowdown']) && player.y < canvas.height - player.height) {
        player.y += player.speed;
    }
    
    // Continuous shooting when spacebar is held
    if (keys[' '] || keys['space']) {
        shoot();
    }
    
    // Update shoot cooldown
    if (shootCooldown > 0) {
        shootCooldown--;
    }
    
    // Update shield timer
    if (player.shield) {
        player.shieldTimer--;
        if (player.shieldTimer <= 0) {
            player.shield = false;
        }
    }
    
    // Update fast shooting timer
    if (player.fastShooting) {
        player.fastShootingTimer--;
        if (player.fastShootingTimer <= 0) {
            player.fastShooting = false;
        }
    }
}

function updateBullets() {
    for (let i = bullets.length - 1; i >= 0; i--) {
        bullets[i].y -= bullets[i].speed;
        
        // Remove bullets that are off screen
        if (bullets[i].y < 0) {
            bullets.splice(i, 1);
        }
    }
}

function spawnBoss() {
    if (boss || bossActive) return;
    
    boss = {
        x: canvas.width / 2 - 60,
        y: 50,
        width: 120,
        height: 80,
        speed: 2,
        health: 50,
        maxHealth: 50,
        direction: 1,
        color: '#ff0080'
    };
    bossActive = true;
    document.getElementById('bossHealthContainer').style.display = 'block';
    playBossSpawnSound();
}

function updateBoss() {
    if (!boss) return;
    
    // Boss movement (side to side)
    boss.x += boss.speed * boss.direction;
    if (boss.x <= 0 || boss.x >= canvas.width - boss.width) {
        boss.direction *= -1;
    }
    
    // Boss shooting
    bossShootTimer++;
    if (bossShootTimer >= bossShootInterval) {
        bossShootTimer = 0;
        // Shoot 3 bullets in a spread
        bossBullets.push({
            x: boss.x + boss.width / 2,
            y: boss.y + boss.height,
            width: 8,
            height: 15,
            speed: 4,
            color: '#ff0080'
        });
        playBossShootSound();
    }
    
    // Update boss health bar
    const healthPercent = (boss.health / boss.maxHealth) * 100;
    document.getElementById('bossHealthFill').style.width = healthPercent + '%';
}

function updateBossBullets() {
    for (let i = bossBullets.length - 1; i >= 0; i--) {
        bossBullets[i].y += bossBullets[i].speed;
        
        // Remove bullets that are off screen
        if (bossBullets[i].y > canvas.height) {
            bossBullets.splice(i, 1);
        }
    }
}

function spawnPowerUp() {
    const types = ['health', 'shield', 'fastShooting'];
    const type = types[Math.floor(Math.random() * types.length)];
    
    powerUps.push({
        x: Math.random() * (canvas.width - 30),
        y: -30,
        width: 30,
        height: 30,
        speed: 2,
        type: type,
        rotation: 0
    });
}

function updatePowerUps() {
    // Spawn power-ups
    powerUpSpawnTimer++;
    if (powerUpSpawnTimer >= powerUpSpawnInterval && !bossActive) {
        powerUpSpawnTimer = 0;
        spawnPowerUp();
    }
    
    // Update power-up positions
    for (let i = powerUps.length - 1; i >= 0; i--) {
        powerUps[i].y += powerUps[i].speed;
        powerUps[i].rotation += 0.1;
        
        // Remove power-ups that are off screen
        if (powerUps[i].y > canvas.height) {
            powerUps.splice(i, 1);
        }
    }
}

function updateEnemies() {
    // Spawn enemies (but not when boss is active)
    if (!bossActive) {
        enemySpawnTimer++;
        if (enemySpawnTimer >= enemySpawnInterval) {
            enemySpawnTimer = 0;
            enemies.push({
                x: Math.random() * (canvas.width - 40),
                y: -40,
                width: 40,
                height: 40,
                speed: 2 + Math.random() * 2,
                color: '#ff0080'
            });
        }
    }
    
    // Update enemy positions
    for (let i = enemies.length - 1; i >= 0; i--) {
        enemies[i].y += enemies[i].speed;
        
        // Remove enemies that are off screen
        if (enemies[i].y > canvas.height) {
            enemies.splice(i, 1);
        }
    }
    
    // Check for boss spawn (every 500 points)
    if (score - lastBossScore >= 500 && !bossActive) {
        spawnBoss();
        lastBossScore = score;
    }
}

function checkCollisions() {
    // Bullet-Enemy collisions
    for (let i = bullets.length - 1; i >= 0; i--) {
        for (let j = enemies.length - 1; j >= 0; j--) {
            if (
                bullets[i].x < enemies[j].x + enemies[j].width &&
                bullets[i].x + bullets[i].width > enemies[j].x &&
                bullets[i].y < enemies[j].y + enemies[j].height &&
                bullets[i].y + bullets[i].height > enemies[j].y
            ) {
                // Collision detected
                bullets.splice(i, 1);
                enemies.splice(j, 1);
                score += 10;
                playExplosionSound();
                updateUI();
                break;
            }
        }
    }
    
    // Bullet-Boss collisions
    if (boss) {
        for (let i = bullets.length - 1; i >= 0; i--) {
            if (
                bullets[i].x < boss.x + boss.width &&
                bullets[i].x + bullets[i].width > boss.x &&
                bullets[i].y < boss.y + boss.height &&
                bullets[i].y + bullets[i].height > boss.y
            ) {
                bullets.splice(i, 1);
                boss.health--;
                playBossHitSound();
                updateBoss();
                
                if (boss.health <= 0) {
                    // Boss defeated
                    score += 200;
                    playBossDefeatSound();
                    boss = null;
                    bossActive = false;
                    document.getElementById('bossHealthContainer').style.display = 'none';
                    updateUI();
                }
            }
        }
    }
    
    // Player-Enemy collisions
    for (let i = enemies.length - 1; i >= 0; i--) {
        if (
            player.x < enemies[i].x + enemies[i].width &&
            player.x + player.width > enemies[i].x &&
            player.y < enemies[i].y + enemies[i].height &&
            player.y + player.height > enemies[i].y
        ) {
            // Collision detected
            enemies.splice(i, 1);
            if (!player.shield && !player.godMode) {
                lives--;
                playPlayerHitSound();
                updateUI();
                
                if (lives <= 0) {
                    gameOver();
                }
            }
        }
    }
    
    // Player-Boss collisions
    if (boss) {
        if (
            player.x < boss.x + boss.width &&
            player.x + player.width > boss.x &&
            player.y < boss.y + boss.height &&
            player.y + player.height > boss.y
        ) {
            if (!player.shield && !player.godMode) {
                lives--;
                playPlayerHitSound();
                updateUI();
                
                if (lives <= 0) {
                    gameOver();
                }
            }
        }
    }
    
    // Player-BossBullet collisions
    for (let i = bossBullets.length - 1; i >= 0; i--) {
        if (
            player.x < bossBullets[i].x + bossBullets[i].width &&
            player.x + player.width > bossBullets[i].x &&
            player.y < bossBullets[i].y + bossBullets[i].height &&
            player.y + player.height > bossBullets[i].y
        ) {
            bossBullets.splice(i, 1);
            if (!player.shield && !player.godMode) {
                lives--;
                playPlayerHitSound();
                updateUI();
                
                if (lives <= 0) {
                    gameOver();
                }
            }
        }
    }
    
    // Player-PowerUp collisions
    for (let i = powerUps.length - 1; i >= 0; i--) {
        if (
            player.x < powerUps[i].x + powerUps[i].width &&
            player.x + player.width > powerUps[i].x &&
            player.y < powerUps[i].y + powerUps[i].height &&
            player.y + player.height > powerUps[i].y
        ) {
            const powerUp = powerUps[i];
            powerUps.splice(i, 1);
            playPowerUpSound();
            
            if (powerUp.type === 'health') {
                lives++;
                updateUI();
            } else if (powerUp.type === 'shield') {
                player.shield = true;
                player.shieldTimer = SHIELD_DURATION;
            } else if (powerUp.type === 'fastShooting') {
                player.fastShooting = true;
                player.fastShootingTimer = FAST_SHOOTING_DURATION;
            }
        }
    }
}

function gameOver() {
    gameState = 'gameOver';
    stopBackgroundMusic();
    document.getElementById('finalScore').textContent = score;
    document.getElementById('gameOverScreen').style.display = 'block';
    document.getElementById('bossHealthContainer').style.display = 'none';
}

function drawPlayer() {
    // Draw god mode effect (golden glow)
    if (player.godMode) {
        ctx.strokeStyle = '#ffd700';
        ctx.lineWidth = 4;
        ctx.shadowBlur = 30;
        ctx.shadowColor = '#ffd700';
        ctx.beginPath();
        ctx.arc(
            player.x + player.width / 2,
            player.y + player.height / 2,
            player.width / 2 + 15,
            0,
            Math.PI * 2
        );
        ctx.stroke();
        ctx.shadowBlur = 0;
    }
    
    // Draw shield if active
    if (player.shield) {
        ctx.strokeStyle = '#00ffff';
        ctx.lineWidth = 3;
        ctx.shadowBlur = 20;
        ctx.shadowColor = '#00ffff';
        ctx.beginPath();
        ctx.arc(
            player.x + player.width / 2,
            player.y + player.height / 2,
            player.width / 2 + 10,
            0,
            Math.PI * 2
        );
        ctx.stroke();
        ctx.shadowBlur = 0;
    }
    
    ctx.fillStyle = player.godMode ? '#ffd700' : player.color;
    ctx.beginPath();
    // Draw a triangle (spaceship)
    ctx.moveTo(player.x + player.width / 2, player.y);
    ctx.lineTo(player.x, player.y + player.height);
    ctx.lineTo(player.x + player.width, player.y + player.height);
    ctx.closePath();
    ctx.fill();
    
    // Glow effect
    ctx.shadowBlur = 15;
    ctx.shadowColor = player.godMode ? '#ffd700' : player.color;
    ctx.fill();
    ctx.shadowBlur = 0;
}

function drawPowerUps() {
    powerUps.forEach(powerUp => {
        ctx.save();
        ctx.translate(powerUp.x + powerUp.width / 2, powerUp.y + powerUp.height / 2);
        ctx.rotate(powerUp.rotation);
        
        let color = '#00ff00';
        if (powerUp.type === 'health') {
            color = '#ff0000';
            // Draw heart shape
            ctx.fillStyle = color;
            ctx.shadowBlur = 10;
            ctx.shadowColor = color;
            ctx.beginPath();
            ctx.moveTo(0, 5);
            ctx.bezierCurveTo(0, -5, -10, -5, -10, 0);
            ctx.bezierCurveTo(-10, 5, 0, 10, 0, 15);
            ctx.bezierCurveTo(0, 10, 10, 5, 10, 0);
            ctx.bezierCurveTo(10, -5, 0, -5, 0, 5);
            ctx.fill();
        } else if (powerUp.type === 'shield') {
            color = '#00ffff';
            // Draw shield shape
            ctx.fillStyle = color;
            ctx.shadowBlur = 10;
            ctx.shadowColor = color;
            ctx.beginPath();
            ctx.arc(0, 0, 12, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.arc(0, 0, 8, 0, Math.PI * 2);
            ctx.stroke();
        } else if (powerUp.type === 'fastShooting') {
            color = '#ffff00';
            // Draw lightning bolt
            ctx.fillStyle = color;
            ctx.shadowBlur = 10;
            ctx.shadowColor = color;
            ctx.beginPath();
            ctx.moveTo(0, -12);
            ctx.lineTo(-6, 0);
            ctx.lineTo(0, 0);
            ctx.lineTo(6, 12);
            ctx.lineTo(0, 12);
            ctx.lineTo(-6, 0);
            ctx.lineTo(0, 0);
            ctx.closePath();
            ctx.fill();
        }
        ctx.shadowBlur = 0;
        ctx.restore();
    });
}

function drawBullets() {
    bullets.forEach(bullet => {
        ctx.fillStyle = bullet.color;
        ctx.shadowBlur = 10;
        ctx.shadowColor = bullet.color;
        ctx.fillRect(bullet.x - bullet.width / 2, bullet.y, bullet.width, bullet.height);
        ctx.shadowBlur = 0;
    });
}

function drawEnemies() {
    enemies.forEach(enemy => {
        ctx.fillStyle = enemy.color;
        ctx.shadowBlur = 10;
        ctx.shadowColor = enemy.color;
        ctx.fillRect(enemy.x, enemy.y, enemy.width, enemy.height);
        ctx.shadowBlur = 0;
    });
}

function drawBoss() {
    if (!boss) return;
    
    ctx.fillStyle = boss.color;
    ctx.shadowBlur = 20;
    ctx.shadowColor = boss.color;
    // Draw boss as a larger, more menacing shape
    ctx.beginPath();
    ctx.moveTo(boss.x + boss.width / 2, boss.y);
    ctx.lineTo(boss.x, boss.y + boss.height / 2);
    ctx.lineTo(boss.x + boss.width / 4, boss.y + boss.height);
    ctx.lineTo(boss.x + boss.width * 3 / 4, boss.y + boss.height);
    ctx.lineTo(boss.x + boss.width, boss.y + boss.height / 2);
    ctx.closePath();
    ctx.fill();
    ctx.shadowBlur = 0;
}

function drawBossBullets() {
    bossBullets.forEach(bullet => {
        ctx.fillStyle = bullet.color;
        ctx.shadowBlur = 10;
        ctx.shadowColor = bullet.color;
        ctx.fillRect(bullet.x - bullet.width / 2, bullet.y, bullet.width, bullet.height);
        ctx.shadowBlur = 0;
    });
}

function drawStars() {
    // Simple starfield effect
    ctx.fillStyle = '#ffffff';
    for (let i = 0; i < 50; i++) {
        const x = (i * 37) % canvas.width;
        const y = (i * 53 + Date.now() * 0.1) % canvas.height;
        ctx.fillRect(x, y, 2, 2);
    }
}

function draw() {
    // Clear canvas
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    
    // Draw stars
    drawStars();
    
    if (gameState === 'playing') {
        drawPlayer();
        drawBullets();
        drawEnemies();
        drawBoss();
        drawBossBullets();
        drawPowerUps();
    }
}

function update() {
    if (gameState === 'playing') {
        updatePlayer();
        updateBullets();
        updateEnemies();
        updateBoss();
        updateBossBullets();
        updatePowerUps();
        checkCollisions();
        updateUI(); // Update UI to refresh boost indicators
    }
}

function gameLoop() {
    if (gameState === 'gameOver') return;
    
    update();
    draw();
    
    requestAnimationFrame(gameLoop);
}

// Initial draw
draw();

