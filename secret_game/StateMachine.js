export class StateMachine {
    constructor() {
        this.states = {
            Idle: { 
                canTransitionTo: ['Moving', 'Attacking', 'Guarding', 'Dodging'],
                canGuard: true,
                canAttack: true,
                canDodge: true,
                canMove: true
            },
            Moving: { 
                canTransitionTo: ['Idle', 'Attacking', 'Guarding', 'Dodging'],
                canGuard: true,
                canAttack: true,
                canDodge: true,
                canMove: true
            },
            Attacking: { 
                canTransitionTo: ['Idle', 'Recovering'],
                canGuard: false,
                canAttack: false,
                canDodge: false,
                canMove: false
            },
            Guarding: { 
                canTransitionTo: ['Idle', 'Attacking', 'Dodging'],
                canGuard: true,
                canAttack: true,
                canDodge: true,
                canMove: false
            },
            Dodging: { 
                canTransitionTo: ['Idle', 'Recovering'],
                canGuard: false,
                canAttack: false,
                canDodge: false,
                canMove: false
            },
            Recovering: { 
                canTransitionTo: ['Idle'],
                canGuard: false,
                canAttack: false,
                canDodge: false,
                canMove: false
            },
            Exhausted: { 
                canTransitionTo: ['Idle'],
                canGuard: false,
                canAttack: false,
                canDodge: false,
                canMove: true
            }
        };
        
        this.currentState = 'Idle';
        this.stateTimer = 0;
        this.transitionHistory = [];
    }
    
    canTransitionTo(newState) {
        if (!this.states[this.currentState] || !this.states[newState]) {
            return false;
        }
        
        return this.states[this.currentState].canTransitionTo.includes(newState);
    }
    
    transition(newState) {
        if (!this.canTransitionTo(newState)) {
            return false;
        }
        
        const oldState = this.currentState;
        this.currentState = newState;
        this.stateTimer = 0;
        
        this.transitionHistory.push({
            from: oldState,
            to: newState,
            timestamp: Date.now()
        });
        
        if (this.transitionHistory.length > 20) {
            this.transitionHistory.shift();
        }
        
        return true;
    }
    
    canPerformAction(action) {
        const state = this.states[this.currentState];
        if (!state) return false;
        
        switch (action) {
            case 'guard': return state.canGuard;
            case 'attack': return state.canAttack;
            case 'dodge': return state.canDodge;
            case 'move': return state.canMove;
            default: return false;
        }
    }
    
    update(deltaTime) {
        this.stateTimer += deltaTime;
    }
    
    getCurrentState() {
        return this.currentState;
    }
    
    getStateTimer() {
        return this.stateTimer;
    }
    
    getStateDuration() {
        const lastTransition = this.transitionHistory[this.transitionHistory.length - 1];
        return lastTransition ? Date.now() - lastTransition.timestamp : 0;
    }
    
    isInExertionState() {
        const exertionStates = ['Attacking', 'Dodging', 'Guarding'];
        return exertionStates.includes(this.currentState);
    }
    
    isVulnerable() {
        const vulnerableStates = ['Recovering', 'Exhausted'];
        return vulnerableStates.includes(this.currentState);
    }
    
    canChainAttack() {
        return this.currentState === 'Idle' || this.currentState === 'Moving';
    }
    
    reset() {
        this.currentState = 'Idle';
        this.stateTimer = 0;
        this.transitionHistory = [];
    }
}