export class UIController {
    constructor() {
        this.gameOverMessage = null;
        this.telegraphTimeouts = new Map();
        
        this.createUIElements();
    }
    
    createUIElements() {
        this.createTunnelVignette();
        this.createExhaustionWarning();
    }
    
    createTunnelVignette() {
        const vignette = document.createElement('div');
        vignette.id = 'tunnelVignette';
        vignette.style.cssText = `
            position: fixed;
            top: 0;
            left: 0;
            width: 100%;
            height: 100%;
            pointer-events: none;
            z-index: 998;
            background: radial-gradient(circle at center, 
                transparent 25%, 
                rgba(0,0,0,0.4) 50%, 
                rgba(0,0,0,0.8) 100%);
            opacity: 0;
            transition: opacity 0.5s ease;
        `;
        document.body.appendChild(vignette);
    }
    
    createExhaustionWarning() {
        const warning = document.createElement('div');
        warning.id = 'exhaustionWarning';
        warning.innerHTML = 'EXHAUSTED';
        warning.style.cssText = `
            position: fixed;
            top: 50%;
            left: 50%;
            transform: translate(-50%, -50%);
            color: rgba(255, 0, 0, 0.9);
            font-size: 48px;
            font-weight: bold;
            text-shadow: 2px 2px 8px rgba(0,0,0,0.8);
            pointer-events: none;
            z-index: 999;
            display: none;
            animation: pulse 0.5s infinite;
        `;
        document.body.appendChild(warning);
    }
    
    update(player, enemy) {
        this.updateHealthBar('player', player.getHealthPercentage());
        this.updateStaminaBar('player', player.getStaminaPercentage());
        this.updateStateDisplay('player', player.getState());
        
        this.updateHealthBar('enemy', enemy.getHealthPercentage());
        this.updateStaminaBar('enemy', enemy.getStaminaPercentage());
        this.updateStateDisplay('enemy', enemy.getState());
        
        this.updateStaminaColor(player);
        this.updateStaminaColor(enemy);
        
        if (player.getState() === 'Exhausted') {
            this.applyTunnelEffect(true);
        } else {
            this.applyTunnelEffect(false);
        }
    }
    
    updateHealthBar(type, percentage) {
        const healthBar = document.getElementById(`${type}Health`);
        const healthLabel = document.getElementById(`${type}HealthLabel`);
        
        if (healthBar) {
            healthBar.style.width = `${percentage}%`;
        }
        
        if (healthLabel) {
            healthLabel.textContent = Math.floor(percentage);
        }
    }
    
    updateStaminaBar(type, percentage) {
        const staminaBar = document.getElementById(`${type}Stamina`);
        const staminaLabel = document.getElementById(`${type}StaminaLabel`);
        
        if (staminaBar) {
            staminaBar.style.width = `${percentage}%`;
        }
        
        if (staminaLabel) {
            staminaLabel.textContent = Math.floor(percentage);
        }
    }
    
    updateStateDisplay(type, state) {
        const stateElement = document.getElementById(`${type}State`);
        if (stateElement) {
            stateElement.textContent = state;
            stateElement.style.color = this.getStateColor(state);
        }
    }
    
    updateStaminaColor(combatant) {
        const staminaBar = document.getElementById(`${combatant.type}Stamina`);
        if (staminaBar) {
            const percentage = combatant.getStaminaPercentage();
            
            if (percentage <= 20) {
                staminaBar.style.background = 'linear-gradient(90deg, #cc0000, #ff3333)';
            } else if (percentage <= 40) {
                staminaBar.style.background = 'linear-gradient(90deg, #cc9900, #ffcc00)';
            } else {
                staminaBar.style.background = 'linear-gradient(90deg, #009966, #00cc99)';
            }
        }
    }
    
    getStateColor(state) {
        const colors = {
            'Idle': '#ffffff',
            'Moving': '#88ccff',
            'Attacking': '#ff6666',
            'Guarding': '#ffaa00',
            'Dodging': '#aa66ff',
            'Recovering': '#ff8800',
            'Exhausted': '#ff0000'
        };
        
        return colors[state] || '#ffffff';
    }
    
    updateGuardDisplay(type, zone, side) {
        const guardElement = document.getElementById(`${type}Guard`);
        if (guardElement) {
            if (zone && side) {
                guardElement.textContent = `Guard: ${side.charAt(0).toUpperCase() + side.slice(1)} ${zone.charAt(0).toUpperCase() + zone.slice(1)}`;
                guardElement.className = 'guard-display guard-active';
            } else {
                guardElement.textContent = 'Guard: None';
                guardElement.className = 'guard-display';
            }
        }
    }
    
    showTelegraph(type, targetZone, attackSide) {
        if (type !== 'enemy') return;
        
        const zoneKey = `${targetZone.charAt(0).toUpperCase() + targetZone.slice(1)}`;
        const zoneElement = document.getElementById(`enemy${zoneKey}Zone`);
        
        if (zoneElement) {
            zoneElement.classList.add('zone-flash');
            zoneElement.style.borderColor = `rgba(255, 200, 0, ${attackSide === 'left' ? 0.9 : 0.6})`;
            zoneElement.style.background = `rgba(255, 200, 0, 0.4)`;
            
            const timeoutId = setTimeout(() => {
                zoneElement.classList.remove('zone-flash');
                zoneElement.style.borderColor = 'rgba(255, 255, 255, 0.3)';
                zoneElement.style.background = 'rgba(0, 0, 0, 0.5)';
            }, 350);
            
            const telegraphKey = `enemy${targetZone}`;
            if (this.telegraphTimeouts.has(telegraphKey)) {
                clearTimeout(this.telegraphTimeouts.get(telegraphKey));
            }
            
            this.telegraphTimeouts.set(telegraphKey, timeoutId);
        }
    }
    
    showHitFeedback(attacker, hitResult) {
        const feedback = document.createElement('div');
        feedback.style.cssText = `
            position: fixed;
            top: 45%;
            left: 50%;
            transform: translate(-50%, -50%);
            color: ${hitResult.blocked ? '#ffaa00' : (hitResult.partiallyBlocked ? '#ff6600' : '#ff0000')};
            font-size: 32px;
            font-weight: bold;
            text-shadow: 2px 2px 4px rgba(0,0,0,0.8);
            pointer-events: none;
            z-index: 1001;
            animation: hitFade 0.6s ease-out;
        `;
        
        let message = 'MISS';
        if (hitResult.hit) {
            if (hitResult.blocked) {
                message = 'BLOCKED';
            } else if (hitResult.partiallyBlocked) {
                message = 'PARRIED';
            } else {
                message = 'HIT';
            }
        }
        
        feedback.textContent = message;
        document.body.appendChild(feedback);
        
        setTimeout(() => {
            document.body.removeChild(feedback);
        }, 600);
    }
    
    applyTunnelEffect(active) {
        const vignette = document.getElementById('tunnelVignette');
        if (vignette) {
            vignette.style.opacity = active ? '0.8' : '0';
        }
    }
    
    showGameOver(message) {
        if (this.gameOverMessage) return;
        
        this.gameOverMessage = document.createElement('div');
        this.gameOverMessage.innerHTML = `
            <div style="
                background: rgba(0, 0, 0, 0.9);
                border: 2px solid #fff;
                border-radius: 10px;
                padding: 30px;
                text-align: center;
                color: white;
                z-index: 10000;
            ">
                <h2 style="font-size: 36px; margin-bottom: 20px;">${message}</h2>
                <button onclick="location.reload()" style="
                    background: #333;
                    color: white;
                    border: 2px solid #666;
                    padding: 10px 20px;
                    font-size: 18px;
                    cursor: pointer;
                    border-radius: 5px;
                ">Play Again</button>
            </div>
        `;
        
        this.gameOverMessage.style.cssText = `
            position: fixed;
            top: 0;
            left: 0;
            width: 100%;
            height: 100%;
            display: flex;
            align-items: center;
            justify-content: center;
            background: rgba(0, 0, 0, 0.5);
            z-index: 10000;
        `;
        
        document.body.appendChild(this.gameOverMessage);
    }
}

const style = document.createElement('style');
style.textContent = `
    @keyframes hitFade {
        0% { opacity: 1; transform: translate(-50%, -50%) scale(1); }
        50% { opacity: 1; transform: translate(-50%, -50%) scale(1.2); }
        100% { opacity: 0; transform: translate(-50%, -50%) scale(1.5); }
    }
    
    @keyframes pulse {
        0%, 100% { opacity: 0.8; }
        50% { opacity: 1; }
    }
`;
document.head.appendChild(style);