import { Combatant } from './Combatant.js';

export class Enemy extends Combatant {
    constructor(scene, position, type) {
        super(scene, position, type);
        
        this.aiState = 'Idle';
        this.aiTimer = 0;
        this.decisionTimer = 0;
        this.nextDecisionInterval = 0.4;
        
        this.engagementDistance = 5;
        this.attackCooldown = 0;
        this.dodgeCooldown = 0;
        
        this.aggressiveness = 0.6;
        this.patience = 0.7;
        this.skillLevel = 0.7;
        this.readingSkill = 0.6;
        
        this.currentAction = null;
        this.actionTimer = 0;
        
        this.aiPatterns = {
            Idle: { duration: 1.2, nextStates: ['MaintainDistance', 'Observe'] },
            Observe: { duration: 0.8, nextStates: ['MaintainDistance', 'Advance'] },
            MaintainDistance: { duration: 1.5, nextStates: ['Advance', 'Telegraph', 'Retreat'] },
            Advance: { duration: 0.8, nextStates: ['MaintainDistance', 'Telegraph'] },
            Telegraph: { duration: 0.4, nextStates: ['Attack'] },
            Attack: { duration: 0.5, nextStates: ['Recover'] },
            Recover: { duration: 1.0, nextStates: ['MaintainDistance', 'Retreat'] },
            Retreat: { duration: 1.2, nextStates: ['MaintainDistance', 'Observe'] }
        };
        
        this.attackPatterns = {
            'left-punch': { weight: 0.25, zones: ['head', 'upper', 'lower'] },
            'right-punch': { weight: 0.25, zones: ['head', 'upper', 'lower'] },
            'left-kick': { weight: 0.25, zones: ['upper', 'lower'] },
            'right-kick': { weight: 0.25, zones: ['upper', 'lower'] }
        };
        
        this.guardPatterns = {
            head: { left: 'q', right: 'e', weight: 0.3 },
            upper: { left: 'a', right: 'd', weight: 0.4 },
            lower: { left: 'z', right: 'c', weight: 0.3 }
        };
    }
    
    update(deltaTime) {
        super.update(deltaTime);
        
        if (this.isDead) return;
        
        this.updateAI(deltaTime);
        this.updateCooldowns(deltaTime);
        this.faceTarget();
    }
    
    updateAI(deltaTime) {
        this.aiTimer += deltaTime;
        this.decisionTimer += deltaTime;
        
        if (this.decisionTimer >= this.nextDecisionInterval) {
            this.makeAIDecision();
            this.decisionTimer = 0;
            this.nextDecisionInterval = 0.3 + Math.random() * 0.3;
        }
        
        const currentPattern = this.aiPatterns[this.aiState];
        if (currentPattern && this.aiTimer >= currentPattern.duration) {
            this.transitionAIState();
        }
        
        this.executeCurrentAction(deltaTime);
    }
    
    makeAIDecision() {
        const distance = BABYLON.Vector3.Distance(this.mesh.position, this.target.mesh.position);
        const playerStaminaLow = this.target.stamina < 30;
        const myStaminaLow = this.stamina < 25;
        const inOptimalRange = distance >= 3 && distance <= 6;
        
        if (myStaminaLow) {
            this.aiState = 'Retreat';
            this.currentAction = { type: 'retreat', timer: 0, duration: 1.2 };
            return;
        }
        
        if (playerStaminaLow && distance < 5) {
            this.aiState = 'Advance';
            this.currentAction = { type: 'aggressive-advance', timer: 0, duration: 0.8 };
            return;
        }
        
        if (distance > 7) {
            this.aiState = 'Advance';
            this.currentAction = { type: 'advance', timer: 0, duration: 1.0 };
        } else if (distance < 2) {
            this.aiState = 'Retreat';
            this.currentAction = { type: 'quick-retreat', timer: 0, duration: 0.8 };
        } else if (inOptimalRange && this.attackCooldown <= 0) {
            const shouldAttack = Math.random() < (this.aggressiveness * (playerStaminaLow ? 1.5 : 1.0));
            if (shouldAttack) {
                this.aiState = 'Telegraph';
                this.planAttack();
            } else {
                this.aiState = 'MaintainDistance';
                this.currentAction = { type: 'circle', timer: 0, duration: 1.5 };
            }
        } else {
            this.aiState = 'MaintainDistance';
            const actionType = Math.random() < 0.6 ? 'strafe' : 'circle';
            this.currentAction = { 
                type: actionType, 
                timer: 0, 
                duration: actionType === 'strafe' ? 1.0 : 1.5,
                direction: Math.random() > 0.5 ? 1 : -1
            };
        }
        
        this.attemptGuard();
    }
    
    attemptGuard() {
        if (this.stateMachine.currentState !== 'Idle' && this.stateMachine.currentState !== 'Moving') {
            return;
        }
        
        if (this.target.currentAttack.side && this.target.currentAttack.type) {
            const readSuccess = Math.random() < this.readingSkill;
            
            if (readSuccess) {
                const predictedZone = this.predictTargetZone();
                const predictedSide = this.predictTargetSide();
                
                if (predictedZone && predictedSide && Math.random() < 0.7) {
                    this.startGuard(predictedZone, predictedSide);
                    
                    setTimeout(() => {
                        this.releaseAllGuards();
                    }, 300 + Math.random() * 400);
                }
            }
        }
    }
    
    predictTargetZone() {
        const patterns = {
            'punch': ['head', 'head', 'upper', 'upper', 'lower'],
            'kick': ['lower', 'lower', 'upper']
        };
        
        if (this.target.currentAttack.type === 'kick') {
            return patterns.kick[Math.floor(Math.random() * patterns.kick.length)];
        } else {
            return patterns.punch[Math.floor(Math.random() * patterns.punch.length)];
        }
    }
    
    predictTargetSide() {
        const readAccuracy = this.readingSkill;
        
        if (Math.random() < readAccuracy) {
            return this.target.currentAttack.side;
        } else {
            return Math.random() < 0.5 ? 'left' : 'right';
        }
    }
    
    transitionAIState() {
        const currentPattern = this.aiPatterns[this.aiState];
        if (!currentPattern) return;
        
        const nextStates = currentPattern.nextStates;
        const randomNext = nextStates[Math.floor(Math.random() * nextStates.length)];
        
        this.aiState = randomNext;
        this.aiTimer = 0;
        
        if (randomNext === 'Attack') {
            this.executePlannedAttack();
        }
    }
    
    executeCurrentAction(deltaTime) {
        if (!this.currentAction) return;
        
        this.currentAction.timer += deltaTime;
        
        switch (this.currentAction.type) {
            case 'advance':
            case 'aggressive-advance':
                this.performAdvance();
                break;
            case 'retreat':
            case 'quick-retreat':
                this.performRetreat();
                break;
            case 'strafe':
            case 'circle':
                this.performStrafe();
                break;
        }
        
        if (this.currentAction.timer >= this.currentAction.duration) {
            this.currentAction = null;
        }
    }
    
    planAttack() {
        const attackType = this.selectAttackType();
        const targetZone = this.selectTargetZone(attackType);
        const targetSide = this.selectTargetSide();
        
        this.plannedAttack = {
            type: attackType.split('-')[1],
            side: attackType.split('-')[0],
            zone: targetZone
        };
    }
    
    selectAttackType() {
        const random = Math.random();
        let cumulative = 0;
        
        for (const [attackType, data] of Object.entries(this.attackPatterns)) {
            cumulative += data.weight;
            if (random < cumulative) {
                return attackType;
            }
        }
        
        return 'left-punch';
    }
    
    selectTargetZone(attackType) {
        const zones = this.attackPatterns[attackType].zones;
        const playerGuard = this.target.currentGuard.zone;
        
        const targetZones = zones.filter(zone => {
            if (this.skillLevel < 0.6) return Math.random() < 0.7;
            return zone !== playerGuard || Math.random() < 0.4;
        });
        
        if (targetZones.length === 0) {
            return zones[Math.floor(Math.random() * zones.length)];
        }
        
        return targetZones[Math.floor(Math.random() * targetZones.length)];
    }
    
    selectTargetSide() {
        const playerGuardSide = this.target.currentGuard.side;
        
        if (playerGuardSide && Math.random() < this.skillLevel) {
            return playerGuardSide === 'left' ? 'right' : 'left';
        }
        
        return Math.random() < 0.5 ? 'left' : 'right';
    }
    
    executePlannedAttack() {
        if (!this.plannedAttack) return;
        
        const success = this.startAttack(
            this.plannedAttack.side, 
            this.plannedAttack.type, 
            this.plannedAttack.zone
        );
        
        if (success) {
            this.attackCooldown = this.plannedAttack.type === 'kick' ? 2.5 : 1.8;
            this.plannedAttack = null;
        }
    }
    
    performAdvance() {
        if (!this.stateMachine.canPerform('move')) return;
        
        const direction = this.target.mesh.position.subtract(this.mesh.position);
        direction.y = 0;
        direction.normalize();
        
        const speed = this.currentAction?.type === 'aggressive-advance' ? 0.9 : 0.7;
        this.move(direction.scale(speed));
        this.stateMachine.transition('Moving');
    }
    
    performRetreat() {
        if (!this.stateMachine.canPerform('move')) return;
        
        const direction = this.mesh.position.subtract(this.target.mesh.position);
        direction.y = 0;
        direction.normalize();
        
        const speed = this.currentAction?.type === 'quick-retreat' ? 1.0 : 0.6;
        this.move(direction.scale(speed));
        this.stateMachine.transition('Moving');
    }
    
    performStrafe() {
        if (!this.stateMachine.canPerform('move')) return;
        
        const toTarget = this.target.mesh.position.subtract(this.mesh.position);
        const right = new BABYLON.Vector3(-toTarget.z, 0, toTarget.x);
        right.normalize();
        
        const strafeDirection = right.scale(this.currentAction.direction);
        this.move(strafeDirection.scale(0.8));
        this.stateMachine.transition('Moving');
    }
    
    faceTarget() {
        if (!this.target) return;
        
        const direction = this.target.mesh.position.subtract(this.mesh.position);
        direction.y = 0;
        direction.normalize();
        
        const angle = Math.atan2(direction.x, direction.z);
        this.mesh.rotation.y = angle;
    }
    
    updateCooldowns(deltaTime) {
        this.attackCooldown = Math.max(0, this.attackCooldown - deltaTime);
        this.dodgeCooldown = Math.max(0, this.dodgeCooldown - deltaTime);
    }
    
    move(direction) {
        if (this.stateMachine.currentState === 'Exhausted') {
            super.move(direction.scale(0.5));
        } else {
            super.move(direction);
        }
    }
}