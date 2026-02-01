export class CombatSystem {
    constructor(scene) {
        this.scene = scene;
        
        this.attackDefinitions = {
            arm: {
                damage: 18,
                staminaCost: 15,
                startupTime: 0.5,
                activeWindow: 0.25,
                recoveryTime: 0.7,
                range: 2.2
            },
            leg: {
                damage: 24,
                staminaCost: 20,
                startupTime: 0.7,
                activeWindow: 0.2,
                recoveryTime: 0.9,
                range: 2.8
            }
        };
        
        this.guardData = {
            head: { staminaDrain: 3, weakness: 'thigh' },
            upper: { staminaDrain: 4, weakness: 'head' },
            lower: { staminaDrain: 4, weakness: 'head' },
            thigh: { staminaDrain: 2, weakness: 'upper' }
        };
    }
    
    getAttackDefinition(type) {
        return this.attackDefinitions[type];
    }
    
    calculateStaminaCost(baseCost, comboCount, missed = false, blocked = false) {
        let cost = baseCost;
        
        if (comboCount > 1 && comboCount <= 3) {
            cost *= (1 + ((comboCount - 1) * 0.25));
        }
        
        if (missed) {
            cost += 8;
        }
        
        if (blocked) {
            cost += 5;
        }
        
        return cost;
    }
    
    calculateDamage(baseDamage, blocked, staminaEmpty = false) {
        let damage = baseDamage;
        
        if (blocked) {
            damage *= 0.2;
        }
        
        if (staminaEmpty) {
            damage *= 1.5;
        }
        
        return Math.floor(damage);
    }
    
    checkGuardMatch(attackerZone, defenderGuard) {
        return attackerZone === defenderGuard;
    }
    
    getGuardStaminaDrain(guardZone) {
        return this.guardData[guardZone]?.staminaDrain || 3;
    }
    
    checkRange(attacker, defender, attackRange) {
        const distance = BABYLON.Vector3.Distance(
            attacker.mesh.position, 
            defender.mesh.position
        );
        return distance <= attackRange;
    }
    
    checkAngle(attacker, defender, maxAngle = Math.PI / 4) {
        const toDefender = defender.mesh.position.subtract(attacker.mesh.position);
        const attackerForward = attacker.mesh.getDirection(BABYLON.Vector3.Forward());
        
        const angle = BABYLON.Vector3.GetAngleBetweenVectors(attackerForward, toDefender, BABYLON.Vector3.Up());
        return Math.abs(angle) <= maxAngle;
    }
}