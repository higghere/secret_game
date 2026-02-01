export class CombatResolver {
    constructor(scene) {
        this.scene = scene;
        
        this.attackDefinitions = {
            'left-punch': {
                damage: 12,
                staminaCost: 8,
                startupTime: 0.3,
                activeWindow: 0.2,
                recoveryTime: 0.4,
                range: 1.8,
                staminaDamage: 10
            },
            'right-punch': {
                damage: 12,
                staminaCost: 8,
                startupTime: 0.3,
                activeWindow: 0.2,
                recoveryTime: 0.4,
                range: 1.8,
                staminaDamage: 10
            },
            'left-kick': {
                damage: 18,
                staminaCost: 18,
                startupTime: 0.6,
                activeWindow: 0.15,
                recoveryTime: 0.9,
                range: 2.2,
                staminaDamage: 20
            },
            'right-kick': {
                damage: 18,
                staminaCost: 18,
                startupTime: 0.6,
                activeWindow: 0.15,
                recoveryTime: 0.9,
                range: 2.2,
                staminaDamage: 20
            }
        };
        
        this.comboMultipliers = {
            1: 1.0,
            2: 1.25,
            3: 1.5
        };
    }
    
    getAttackDefinition(side, type) {
        const key = `${side}-${type}`;
        return this.attackDefinitions[key];
    }
    
    calculateStaminaCost(baseCost, comboCount, isKick = false, missed = false, blocked = false) {
        let cost = baseCost;
        
        if (comboCount > 1 && comboCount <= 3) {
            cost *= this.comboMultipliers[comboCount];
        }
        
        if (isKick) {
            cost *= 1.2;
        }
        
        if (missed) {
            cost += isKick ? 12 : 6;
        }
        
        if (blocked) {
            cost += isKick ? 10 : 5;
        }
        
        return Math.floor(cost);
    }
    
    resolveHit(attacker, defender, attackSide, attackType, targetZone) {
        const attackDef = this.getAttackDefinition(attackSide, attackType);
        if (!attackDef) return null;
        
        const result = {
            hit: false,
            blocked: false,
            partiallyBlocked: false,
            damage: 0,
            staminaDamage: 0,
            attackerStaminaCost: attackDef.staminaCost,
            defenderStaminaLoss: 0
        };
        
        const inRange = this.checkRange(attacker, defender, attackDef.range);
        const inAngle = this.checkAngle(attacker, defender);
        
        if (!inRange || !inAngle) {
            result.attackerStaminaCost = this.calculateStaminaCost(
                attackDef.staminaCost, 
                attacker.comboCount, 
                attackType === 'kick', 
                true, 
                false
            );
            return result;
        }
        
        const defenseResult = this.checkDefense(defender, targetZone, attackSide);
        result.blocked = defenseResult.exactMatch;
        result.partiallyBlocked = defenseResult.partialMatch;
        
        if (result.blocked) {
            result.damage = Math.floor(attackDef.damage * 0.2);
            result.staminaDamage = Math.floor(attackDef.staminaDamage * 0.3);
            result.defenderStaminaLoss = defenseResult.staminaDrain;
        } else if (result.partiallyBlocked) {
            result.damage = Math.floor(attackDef.damage * 0.6);
            result.staminaDamage = Math.floor(attackDef.staminaDamage * 0.7);
            result.defenderStaminaLoss = defenseResult.staminaDrain;
        } else {
            result.damage = attackDef.damage;
            result.staminaDamage = attackDef.staminaDamage;
        }
        
        if (defender.stateMachine.getCurrentState() === 'Exhausted') {
            result.damage = Math.floor(result.damage * 1.5);
            result.staminaDamage = Math.floor(result.staminaDamage * 1.3);
        }
        
        result.attackerStaminaCost = this.calculateStaminaCost(
            attackDef.staminaCost, 
            attacker.comboCount, 
            attackType === 'kick', 
            false, 
            result.blocked
        );
        
        result.hit = true;
        
        return result;
    }
    
    checkDefense(defender, targetZone, attackSide) {
        const guard = defender.currentGuard;
        
        if (!guard || !guard.zone) {
            return { exactMatch: false, partialMatch: false, staminaDrain: 0 };
        }
        
        const exactMatch = guard.zone === targetZone && guard.side === attackSide;
        const partialMatch = guard.zone === targetZone && guard.side !== attackSide;
        
        let staminaDrain = 0;
        
        if (exactMatch) {
            staminaDrain = 4;
        } else if (partialMatch) {
            staminaDrain = 6;
        } else {
            staminaDrain = 3;
        }
        
        return { exactMatch, partialMatch, staminaDrain };
    }
    
    checkRange(attacker, defender, attackRange) {
        const distance = BABYLON.Vector3.Distance(
            attacker.mesh.position, 
            defender.mesh.position
        );
        return distance <= attackRange;
    }
    
    checkAngle(attacker, defender, maxAngle = Math.PI / 3) {
        const toDefender = defender.mesh.position.subtract(attacker.mesh.position);
        const attackerForward = attacker.mesh.getDirection(BABYLON.Vector3.Forward());
        
        const angle = BABYLON.Vector3.GetAngleBetweenVectors(attackerForward, toDefender, BABYLON.Vector3.Up());
        return Math.abs(angle) <= maxAngle;
    }
    
    canCombo(attacker) {
        return attacker.stamina > 60 && 
               attacker.comboCount < 3 && 
               (Date.now() - attacker.lastComboTime) < 1500;
    }
}