(() => {
    'use strict';

    // ===== DOM Elements =====
    const sky = document.querySelector('.sky');
    const player = document.getElementById('player');
    const scoreValue = document.getElementById('scoreValue');
    const hpValue = document.getElementById('hpValue');
    const healthFill = document.getElementById('healthFill');
    const warning = document.getElementById('warning');
    const gameOverScreen = document.getElementById('gameOver');
    const finalScore = document.getElementById('finalScore');
    const restartBtn = document.getElementById('restartBtn');

    const birds = [
        document.getElementById('bird1'),
        document.getElementById('bird2'),
        document.getElementById('bird3')
    ];

    // ===== Game State =====
    const SKY_WIDTH = 900;
    const SKY_HEIGHT = 600;
    const GROUND_HEIGHT = 120;
    const PLAYER_WIDTH = 40;
    const PLAYER_SPEED = 5;
    const BIRD_WIDTH = 70;
    const BIRD_HEIGHT = 50;

    let state = {
        playerX: SKY_WIDTH / 2 - PLAYER_WIDTH / 2,
        hp: 100,
        score: 0,
        gameOver: false,
        keys: {},
        birdData: [],
        animFrameId: null,
        scoreInterval: null,
        difficultyInterval: null,
        difficulty: 1
    };

    // ===== Bird AI =====
    function initBirdData() {
        state.birdData = birds.map((el, i) => ({
            el,
            x: -BIRD_WIDTH - (i * 200),
            y: 50 + Math.random() * 200,
            speedX: 2 + Math.random() * 2,
            speedY: 0,
            phase: 'fly',       // 'fly' | 'dive' | 'retreat'
            diveTarget: 0,
            cooldown: 0,
            sinOffset: Math.random() * Math.PI * 2,
            active: i === 0     // only first bird active initially
        }));
    }

    function resetBird(bird) {
        const fromLeft = Math.random() > 0.5;
        bird.x = fromLeft ? -BIRD_WIDTH - 20 : SKY_WIDTH + 20;
        bird.y = 40 + Math.random() * 180;
        bird.speedX = (2 + Math.random() * 2 + state.difficulty * 0.3) * (fromLeft ? 1 : -1);
        bird.speedY = 0;
        bird.phase = 'fly';
        bird.cooldown = 120 + Math.floor(Math.random() * 120);
        bird.el.classList.remove('diving');

        // Flip bird direction
        const scaleX = bird.speedX < 0 ? -1 : 1;
        bird.el.style.transform = `translate(${bird.x}px, ${bird.y}px) scaleX(${scaleX})`;
    }

    function updateBird(bird, dt) {
        if (!bird.active) return;

        bird.sinOffset += 0.03;

        switch (bird.phase) {
            case 'fly':
                bird.x += bird.speedX;
                bird.y += Math.sin(bird.sinOffset) * 1.2;
                bird.cooldown--;

                // Decide to dive at player
                if (bird.cooldown <= 0 && bird.y < SKY_HEIGHT - GROUND_HEIGHT - 80) {
                    bird.phase = 'dive';
                    bird.diveTarget = state.playerX + PLAYER_WIDTH / 2;
                    bird.el.classList.add('diving');
                    warning.classList.add('active');
                    setTimeout(() => warning.classList.remove('active'), 800);
                }

                // Reset if off screen
                if (bird.x > SKY_WIDTH + 100 || bird.x < -BIRD_WIDTH - 100) {
                    resetBird(bird);
                }
                break;

            case 'dive':
                // Swoop down toward player
                const targetX = state.playerX + PLAYER_WIDTH / 2 - BIRD_WIDTH / 2;
                const targetY = SKY_HEIGHT - GROUND_HEIGHT - 30;
                const dx = targetX - bird.x;
                const dy = targetY - bird.y;
                const dist = Math.sqrt(dx * dx + dy * dy);

                const diveSpeed = 3.5 + state.difficulty * 0.5;
                if (dist > 5) {
                    bird.x += (dx / dist) * diveSpeed;
                    bird.y += (dy / dist) * diveSpeed;
                }

                // Check collision with player
                if (checkCollision(bird)) {
                    damagePlayer(10 + state.difficulty * 2);
                    bird.phase = 'retreat';
                    bird.el.classList.remove('diving');
                    bird.el.classList.add('hit');
                    setTimeout(() => bird.el.classList.remove('hit'), 300);
                }

                // If reached bottom, retreat
                if (bird.y >= targetY - 10) {
                    bird.phase = 'retreat';
                    bird.el.classList.remove('diving');
                }
                break;

            case 'retreat':
                bird.y -= 3;
                bird.x += bird.speedX > 0 ? 3 : -3;

                if (bird.y < 50) {
                    resetBird(bird);
                }
                break;
        }

        // Update visual position
        const scaleX = bird.speedX < 0 ? -1 : 1;
        bird.el.style.transform = `translate(${bird.x}px, ${bird.y}px) scaleX(${scaleX})`;
    }

    function checkCollision(bird) {
        const playerLeft = state.playerX;
        const playerRight = state.playerX + PLAYER_WIDTH;
        const playerTop = SKY_HEIGHT - GROUND_HEIGHT - 70;
        const playerBottom = SKY_HEIGHT - GROUND_HEIGHT;

        const birdLeft = bird.x + 10;
        const birdRight = bird.x + BIRD_WIDTH - 10;
        const birdTop = bird.y + 10;
        const birdBottom = bird.y + BIRD_HEIGHT;

        return (
            playerLeft < birdRight &&
            playerRight > birdLeft &&
            playerTop < birdBottom &&
            playerBottom > birdTop
        );
    }

    // ===== Player =====
    function updatePlayer() {
        if (state.keys['ArrowLeft'] || state.keys['KeyA'] || state.keys['a']) {
            state.playerX -= PLAYER_SPEED;
        }
        if (state.keys['ArrowRight'] || state.keys['KeyD'] || state.keys['d']) {
            state.playerX += PLAYER_SPEED;
        }

        // Clamp to bounds
        state.playerX = Math.max(10, Math.min(SKY_WIDTH - PLAYER_WIDTH - 10, state.playerX));
        player.style.left = state.playerX + 'px';
        player.style.transform = 'translateX(0)';
    }

    function damagePlayer(amount) {
        if (state.gameOver) return;

        state.hp = Math.max(0, state.hp - amount);
        hpValue.textContent = state.hp;
        healthFill.style.width = state.hp + '%';

        // Color coding
        healthFill.classList.remove('low', 'medium');
        if (state.hp <= 25) healthFill.classList.add('low');
        else if (state.hp <= 50) healthFill.classList.add('medium');

        // Screen flash
        sky.classList.add('damage-flash');
        setTimeout(() => sky.classList.remove('damage-flash'), 200);

        if (state.hp <= 0) {
            endGame();
        }
    }

    // ===== Score & Difficulty =====
    function startScoring() {
        state.scoreInterval = setInterval(() => {
            if (!state.gameOver) {
                state.score += 10;
                scoreValue.textContent = state.score;
            }
        }, 1000);

        state.difficultyInterval = setInterval(() => {
            if (!state.gameOver) {
                state.difficulty = Math.min(state.difficulty + 0.5, 10);

                // Activate more birds as difficulty increases
                if (state.difficulty >= 2 && state.birdData[1]) {
                    if (!state.birdData[1].active) {
                        state.birdData[1].active = true;
                        resetBird(state.birdData[1]);
                    }
                }
                if (state.difficulty >= 4 && state.birdData[2]) {
                    if (!state.birdData[2].active) {
                        state.birdData[2].active = true;
                        resetBird(state.birdData[2]);
                    }
                }
            }
        }, 5000);
    }

    // ===== Game Loop =====
    function gameLoop() {
        if (state.gameOver) return;

        updatePlayer();
        state.birdData.forEach(b => updateBird(b));

        state.animFrameId = requestAnimationFrame(gameLoop);
    }

    // ===== Game Over =====
    function endGame() {
        state.gameOver = true;
        cancelAnimationFrame(state.animFrameId);
        clearInterval(state.scoreInterval);
        clearInterval(state.difficultyInterval);

        finalScore.textContent = state.score;
        gameOverScreen.classList.add('active');
    }

    // ===== Init / Restart =====
    function startGame() {
        state.hp = 100;
        state.score = 0;
        state.gameOver = false;
        state.difficulty = 1;
        state.playerX = SKY_WIDTH / 2 - PLAYER_WIDTH / 2;

        scoreValue.textContent = '0';
        hpValue.textContent = '100';
        healthFill.style.width = '100%';
        healthFill.classList.remove('low', 'medium');
        gameOverScreen.classList.remove('active');
        player.style.left = state.playerX + 'px';
        player.style.transform = 'translateX(0)';

        initBirdData();
        state.birdData.forEach(b => resetBird(b));

        startScoring();
        gameLoop();
    }

    // ===== Event Listeners =====
    document.addEventListener('keydown', (e) => {
        state.keys[e.key] = true;
        state.keys[e.code] = true;
    });

    document.addEventListener('keyup', (e) => {
        state.keys[e.key] = false;
        state.keys[e.code] = false;
    });

    // Click on bird to scare it away (bonus points)
    birds.forEach((birdEl, i) => {
        birdEl.addEventListener('click', () => {
            if (state.gameOver) return;
            const bird = state.birdData[i];
            if (!bird || !bird.active) return;

            state.score += 50;
            scoreValue.textContent = state.score;
            bird.phase = 'retreat';
            bird.el.classList.remove('diving');
            bird.el.classList.add('hit');
            setTimeout(() => bird.el.classList.remove('hit'), 300);
        });
    });

    restartBtn.addEventListener('click', startGame);

    // ===== Start =====
    startGame();
})();
