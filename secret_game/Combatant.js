import { CombatResolver } from './CombatResolver.js';
import { TelegraphSystem } from './TelegraphSystem.js';

export class Combatant {
    constructor(scene, position, type) {
        this.scene = scene;
        this.type = type;
        this.position = position.clone();
        this.mesh = null;
        
        this.health = 100;
        this.maxHealth = 100;
        this.stamina = 100;
        this.baseMovementSpeed = 2.5;
        this.movementSpeed = this.baseMovementSpeed;
        
        this.combatResolver = new CombatResolver(scene);
        this.telegraphSystem = new TelegraphSystem(scene, null);
        
        this.target = null;
        this.uiController = null;
        this.isDead = false;
        
        this.guards = {
            head: { right: false, left: false },
            upper: { right: false, left: false },
            lower: { right: false, left: false }
        };
        
        this.currentGuard = { zone: null, side: null };
        this.guardStrength = 1.0;
        this.guardHoldTime = 0;
        
        this.currentAttack = { side: null, type: null };
        this.attackTimer = 0;
        this.attackPhase = null;
        this.attackZone = null;
        this.comboCount = 0;
        this.lastComboTime = 0;
        this.comboWindow = 1500;
        
        this.dodgeTimer = 0;
        this.dodgeDirection = null;
        
        this.stateMachine = {
            currentState: 'Idle',
            stateTimer: 0,
            transition: function(newState) {
                this.currentState = newState;
                this.stateTimer = 0;
            },
            canTransitionTo: function(newState) {
                const transitions = {
                    'Idle': ['Moving', 'Attacking', 'Guarding', 'Dodging'],
                    'Moving': ['Idle', 'Attacking', 'Guarding', 'Dodging'],
                    'Attacking': ['Idle', 'Recovering'],
                    'Guarding': ['Idle', 'Attacking', 'Dodging'],
                    'Dodging': ['Idle', 'Recovering'],
                    'Recovering': ['Idle'],
                    'Exhausted': ['Idle']
                };
                return transitions[this.currentState]?.includes(newState) || false;
            },
            update: function(deltaTime) {
                this.stateTimer += deltaTime;
            },
            canPerform: function(action) {
                const allowed = {
                    'Idle': { guard: true, attack: true, dodge: true, move: true },
                    'Moving': { guard: true, attack: true, dodge: true, move: true },
                    'Attacking': { guard: false, attack: false, dodge: false, move: false },
                    'Guarding': { guard: true, attack: true, dodge: true, move: true },
                    'Dodging': { guard: false, attack: false, dodge: false, move: false },
                    'Recovering': { guard: false, attack: false, dodge: false, move: false },
                    'Exhausted': { guard: false, attack: false, dodge: false, move: true }
                };
                return allowed[this.currentState]?.[action] || false;
            }
        };
        
        this.createMesh();
        this.createHitboxes();
    }
    
    createMesh() {
        this.mesh = BABYLON.MeshBuilder.CreateCapsule(`${this.type}_capsule`, {
            height: 3,
            diameter: 1
        }, this.scene);
        
        this.mesh.position = this.position;
        
        const material = new BABYLON.StandardMaterial(`${this.type}_material`, this.scene);
        material.diffuseColor = this.type === 'player' ? new BABYLON.Color3(0.3, 0.5, 0.7) : new BABYLON.Color3(0.7, 0.3, 0.2);
        material.specularColor = new BABYLON.Color3(0.2, 0.2, 0.2);
        material.roughness = 0.8;
        this.mesh.material = material;
        
        if (this.type === 'player') {
            this.mesh.visibility = 0.5;
        }
    }
    
    createHitboxes() {
        const zones = ['head', 'upper', 'lower'];
        
        zones.forEach((zone) => {
            const leftHitbox = BABYLON.MeshBuilder.CreateBox(`${this.type}_${zone}_left_hitbox`, {
                width: 0.4,
                height: 0.25,
                depth: 0.3
            }, this.scene);
            
            const rightHitbox = BABYLON.MeshBuilder.CreateBox(`${this.type}_${zone}_right_hitbox`, {
                width: 0.4,
                height: 0.25,
                depth: 0.3
            }, this.scene);
            
            [leftHitbox, rightHitbox].forEach(hitbox => {
                hitbox.parent = this.mesh;
                hitbox.visibility = 0;
                hitbox.isPickable = false;
            });
            
            const yPositions = { head: 1.2, upper: 0.6, lower: 0.2 };
            const xPositions = { left: 0.2, right: -0.2 };
            
            leftHitbox.position.set(xPositions.left, yPositions[zone], 0.2);
            rightHitbox.position.set(xPositions.right, yPositions[zone], 0.2);
        });
    }
    
    update(deltaTime) {
        // Safety check to ensure mesh exists
        if (!this.mesh) return;
        
        this.stateMachine.update(deltaTime);
        this.updateGuardSystem(deltaTime);
        this.updateAttackSystem(deltaTime);
        this.updateMovementSystem(deltaTime);
        this.updateStaminaRegeneration(deltaTime);
    }
    
    updateGuardSystem(deltaTime) {
        if (this.stateMachine.currentState === 'Guarding' && this.currentGuard.zone) {
            this.guardHoldTime += deltaTime;
            
            const staminaDrain = 3 + (this.guardHoldTime * 0.5);
            this.stamina = Math.max(0, this.stamina - staminaDrain * deltaTime);
            
            if (this.stamina <= 0) {
                this.releaseAllGuards();
                this.stateMachine.transition('Exhausted');
            }
            
            this.guardStrength = Math.max(0.6, 1.0 - (this.guardHoldTime * 0.08));
        } else if (this.stateMachine.currentState !== 'Guarding') {
            this.guardHoldTime = 0;
            this.guardStrength = 1.0;
        }
    }
    
    updateAttackSystem(deltaTime) {
        if (this.stateMachine.currentState === 'Attacking') {
            this.attackTimer += deltaTime;
            
            const attackDef = this.combatResolver.getAttackDefinition(this.currentAttack.side, this.currentAttack.type);
            
            if (this.attackPhase === 'startup' && this.attackTimer >= attackDef.startupTime) {
                this.attackPhase = 'active';
                this.attackTimer = 0;
                this.performAttack();
            } else if (this.attackPhase === 'active' && this.attackTimer >= attackDef.activeWindow) {
                this.attackPhase = 'recovery';
                this.attackTimer = 0;
            } else if (this.attackPhase === 'recovery' && this.attackTimer >= attackDef.recoveryTime) {
                const recoveryPenalty = this.comboCount > 0 ? 0.3 : 0;
                this.attackTimer = recoveryPenalty;
                this.stateMachine.transition('Recovering');
                this.endAttack();
            }
        } else if (this.stateMachine.currentState === 'Recovering') {
            if (this.stateMachine.stateTimer >= 0.5) {
                this.stateMachine.transition('Idle');
            }
        }
    }
    
    updateMovementSystem(deltaTime) {
        if (this.stateMachine.currentState === 'Dodging') {
            this.dodgeTimer += deltaTime;
            
            if (this.dodgeTimer <= 0.3) {
                const dodgeSpeed = 6;
                const moveVector = this.dodgeDirection.scale(dodgeSpeed * deltaTime);
                this.mesh.position.addInPlace(moveVector);
            }
            
            if (this.dodgeTimer >= 0.4) {
                this.stateMachine.transition('Idle');
                this.dodgeTimer = 0;
                this.dodgeDirection = null;
            }
        }
    }
    
    updateStaminaRegeneration(deltaTime) {
        const canRegenerate = !['Attacking', 'Dodging', 'Guarding'].includes(this.stateMachine.currentState);
        
        if (canRegenerate && this.stamina < 100) {
            const regenRate = this.stamina < 30 ? 4 : 8;
            this.stamina = Math.min(100, this.stamina + regenRate * deltaTime);
        }
        
        if (this.stamina <= 0 && this.stateMachine.currentState !== 'Exhausted') {
            this.stateMachine.transition('Exhausted');
            this.movementSpeed = this.baseMovementSpeed * 0.5;
        } else if (this.stamina > 20 && this.stateMachine.currentState === 'Exhausted') {
            this.stateMachine.transition('Idle');
            this.movementSpeed = this.baseMovementSpeed;
        }
    }
    
    startGuard(zone, side) {
        if (!this.stateMachine.canPerform('guard') || this.stateMachine.currentState === 'Exhausted') {
            return false;
        }
        
        this.releaseAllGuards();
        this.guards[zone][side] = true;
        this.currentGuard = { zone, side };
        this.stateMachine.transition('Guarding');
        
        return true;
    }
    
    releaseAllGuards() {
        Object.keys(this.guards).forEach(zone => {
            Object.keys(this.guards[zone]).forEach(side => {
                this.guards[zone][side] = false;
            });
        });
        
        this.currentGuard = { zone: null, side: null };
        
        if (this.stateMachine.currentState === 'Guarding') {
            this.stateMachine.transition('Idle');
        }
    }
    
    startAttack(attackSide, attackType, targetZone) {
        if (!this.stateMachine.canPerform('attack')) {
            return false;
        }
        
        const canCombo = this.combatResolver.canCombo(this);
        
        if (!canCombo) {
            this.comboCount = 1;
            this.lastComboTime = Date.now();
        } else {
            this.comboCount++;
            this.lastComboTime = Date.now();
        }
        
        const attackDef = this.combatResolver.getAttackDefinition(attackSide, attackType);
        if (!attackDef) return false;
        
        let staminaCost = this.combatResolver.calculateStaminaCost(
            attackDef.staminaCost,
            this.comboCount,
            attackType === 'kick'
        );
        
        if (this.stamina < staminaCost) {
            return false;
        }
        
        this.stateMachine.transition('Attacking');
        this.currentAttack = { side: attackSide, type: attackType };
        this.attackZone = targetZone;
        this.attackPhase = 'startup';
        this.attackTimer = 0;
        
        this.stamina -= staminaCost;
        
        if (this.type === 'enemy') {
            this.telegraphSystem.createTelegraph(this, attackSide, attackType, targetZone);
        }
        
        return true;
    }
    
    performAttack() {
        if (!this.target) return;
        
        const result = this.combatResolver.resolveHit(
            this,
            this.target,
            this.currentAttack.side,
            this.currentAttack.type,
            this.attackZone
        );
        
        if (result.hit) {
            this.target.takeHit(result);
            
            if (!result.blocked) {
                this.comboCount++;
            }
        }
    }
    
    endAttack() {
        this.currentAttack = { side: null, type: null };
        this.attackPhase = null;
        this.attackZone = null;
        this.attackTimer = 0;
        
        if (Date.now() - this.lastComboTime > this.comboWindow) {
            this.comboCount = 0;
        }
    }
    
    takeHit(hitResult) {
        if (this.stateMachine.currentState === 'Dodging') {
            return false;
        }
        
        this.health = Math.max(0, this.health - hitResult.damage);
        this.stamina = Math.max(0, this.stamina - hitResult.staminaDamage);
        
        if (this.currentGuard.zone) {
            this.stamina = Math.max(0, this.stamina - hitResult.defenderStaminaLoss);
        }
        
        if (this.health <= 0) {
            this.isDead = true;
            this.stateMachine.transition('Dead');
        } else if (this.stateMachine.currentState !== 'Exhausted') {
            this.stateMachine.transition('Recovering');
        }
        
        return true;
    }
    
    dodge(direction) {
        if (!this.stateMachine.canPerform('dodge') || this.stamina < 15) {
            return false;
        }
        
        this.stateMachine.transition('Dodging');
        this.dodgeDirection = direction;
        this.dodgeTimer = 0;
        this.stamina -= 15;
        
        return true;
    }
    
    move(direction) {
        if (!this.stateMachine.canPerform('move')) {
            return false;
        }
        
        const moveVector = direction.scale(this.movementSpeed * 0.016);
        this.mesh.position.addInPlace(moveVector);
        
        if (this.stateMachine.currentState === 'Idle' && direction.length() > 0.01) {
            this.stateMachine.transition('Moving');
        } else if (this.stateMachine.currentState === 'Moving' && direction.length() <= 0.01) {
            this.stateMachine.transition('Idle');
        }
        
        return true;
    }
    
    setUIController(uiController) {
        this.uiController = uiController;
        this.telegraphSystem.uiController = uiController;
        
        // Safety check to prevent mesh disposal
        if (this.mesh) {
            this.mesh.isDisposed = false;
        }
    }
    
    getState() {
        return this.stateMachine.currentState;
    }
    
    getHealthPercentage() {
        return (this.health / this.maxHealth) * 100;
    }
    
    getStaminaPercentage() {
        return (this.stamina / 100) * 100;
    }
}