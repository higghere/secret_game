export class StaminaSystem {
    constructor(uiController) {
        this.uiController = uiController;
        this.maxStamina = 100;
        this.regenerationRate = 8;
        this.exhaustionThreshold = 20;
        this.warningThreshold = 30;
    }
    
    updateStamina(combatant, deltaTime) {
        const canRegenerate = !this.isInExertionState(combatant.state);
        
        if (canRegenerate && combatant.stamina < this.maxStamina) {
            const regenAmount = this.regenerationRate * deltaTime;
            
            if (combatant.stamina < this.warningThreshold) {
                combatant.stamina = Math.min(this.warningThreshold, combatant.stamina + regenAmount * 0.5);
            } else {
                combatant.stamina = Math.min(this.maxStamina, combatant.stamina + regenAmount);
            }
        }
        
        this.updateStaminaState(combatant);
    }
    
    updateStaminaState(combatant) {
        const wasExhausted = combatant.stamina === 0;
        
        if (combatant.stamina <= 0 && combatant.state !== 'Exhausted') {
            this.enterExhaustion(combatant);
        } else if (combatant.stamina > this.exhaustionThreshold && combatant.state === 'Exhausted') {
            this.exitExhaustion(combatant);
        }
    }
    
    enterExhaustion(combatant) {
        combatant.state = 'Exhausted';
        combatant.movementSpeed = combatant.baseMovementSpeed * 0.5;
        combatant.damageMultiplier = 1.5;
        
        this.applyTunnelEffect(combatant, true);
        this.showExhaustionWarning(true);
    }
    
    exitExhaustion(combatant) {
        if (combatant.state === 'Exhausted') {
            combatant.state = 'Idle';
            combatant.movementSpeed = combatant.baseMovementSpeed;
            combatant.damageMultiplier = 1.0;
            
            this.applyTunnelEffect(combatant, false);
            this.showExhaustionWarning(false);
        }
    }
    
    applyTunnelEffect(combatant, active) {
        if (combatant.type === 'player' && this.uiController) {
            const vignette = document.getElementById('tunnelVignette');
            if (vignette) {
                if (active) {
                    vignette.style.opacity = '0.7';
                } else {
                    vignette.style.opacity = '0';
                }
            }
        }
    }
    
    showExhaustionWarning(active) {
        const warning = document.getElementById('exhaustionWarning');
        if (warning) {
            warning.style.display = active ? 'block' : 'none';
        }
    }
    
    canPerformAction(combatant, staminaCost) {
        return combatant.stamina >= staminaCost && combatant.state !== 'Exhausted';
    }
    
    consumeStamina(combatant, amount) {
        combatant.stamina = Math.max(0, combatant.stamina - amount);
        return combatant.stamina === 0;
    }
    
    isInExertionState(state) {
        const exertionStates = ['Attacking', 'Dodging', 'Guarding'];
        return exertionStates.includes(state);
    }
    
    getStaminaPercentage(combatant) {
        return (combatant.stamina / this.maxStamina) * 100;
    }
    
    isWarning(combatant) {
        return combatant.stamina <= this.warningThreshold && combatant.stamina > 0;
    }
}