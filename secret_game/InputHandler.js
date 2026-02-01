export class InputHandler {
    constructor(canvas, scene, player, enemy) {
        this.canvas = canvas;
        this.scene = scene;
        this.player = player;
        this.enemy = enemy;
        
        this.cameraController = null;
        this.uiController = null;
        
        this.keys = {};
        this.mouseButtons = {};
        this.guardMode = false;
        this.currentGuardZone = null;
        this.currentGuardSide = null;
        
        this.setupEventListeners();
    }
    
    setCameraController(cameraController) {
        this.cameraController = cameraController;
    }
    
    setUIController(uiController) {
        this.uiController = uiController;
    }
    
    setupEventListeners() {
        document.addEventListener('keydown', (e) => this.handleKeyDown(e));
        document.addEventListener('keyup', (e) => this.handleKeyUp(e));
        this.canvas.addEventListener('mousedown', (e) => this.handleMouseDown(e));
        document.addEventListener('mouseup', (e) => this.handleMouseUp(e));
        this.canvas.addEventListener('contextmenu', (e) => e.preventDefault());
        
        this.canvas.tabIndex = 1;
        this.canvas.focus();
        
        window.addEventListener('blur', () => this.resetInputs());
    }
    
    handleKeyDown(e) {
        if (e.repeat) return;
        
        this.keys[e.key.toLowerCase()] = true;
        
        // Guard modifier system - check this FIRST before other keys
        if (e.key === 'Alt' || e.key === ' ') {
            this.enterGuardMode();
            return; // Early return to prevent conflicts
        }
        
        // Only process guard inputs when in guard mode
        if (this.guardMode) {
            switch(e.key.toLowerCase()) {
                case 'q':
                    this.setGuard('head', 'right');
                    return; // Early return to prevent movement conflict
                case 'e':
                    this.setGuard('head', 'left');
                    return;
                case 'a':
                    this.setGuard('upper', 'right');
                    return;
                case 'd':
                    this.setGuard('upper', 'left');
                    return;
                case 'z':
                    this.setGuard('lower', 'right');
                    return;
                case 'c':
                    this.setGuard('lower', 'left');
                    return;
            }
        }
        
        // Movement and other actions (separate from guard logic)
        switch(e.key.toLowerCase()) {
            case 'shift':
                this.handleDodge();
                break;
        }
    }
    
    handleKeyUp(e) {
        delete this.keys[e.key.toLowerCase()];
        
        // Exit guard mode when modifier is released
        if (e.key === 'Alt' || e.key === ' ') {
            this.exitGuardMode();
        }
        
        // Clear specific guard when guard key is released
        if (this.guardMode) {
            switch(e.key.toLowerCase()) {
                case 'q':
                case 'e':
                    if (this.currentGuardZone === 'head') {
                        this.clearGuard();
                    }
                    break;
                case 'a':
                case 'd':
                    if (this.currentGuardZone === 'upper') {
                        this.clearGuard();
                    }
                    break;
                case 'z':
                case 'c':
                    if (this.currentGuardZone === 'lower') {
                        this.clearGuard();
                    }
                    break;
            }
        }
    }
    
    handleMouseDown(e) {
        e.preventDefault();
        
        this.mouseButtons[e.button] = true;
        
        const isKick = this.keys['shift'];
        const attackSide = e.button === 0 ? 'left' : 'right';
        const attackType = isKick ? 'kick' : 'punch';
        
        this.handleAttack(attackSide, attackType);
    }
    
    handleMouseUp(e) {
        delete this.mouseButtons[e.button];
    }
    
    enterGuardMode() {
        if (!this.guardMode) {
            this.guardMode = true;
        }
    }
    
    exitGuardMode() {
        if (this.guardMode) {
            this.guardMode = false;
            this.clearGuard();
        }
    }
    
    setGuard(zone, side) {
        if (this.currentGuardZone === zone && this.currentGuardSide === side) return;
        
        this.clearGuard();
        
        if (this.player.startGuard(zone, side)) {
            this.currentGuardZone = zone;
            this.currentGuardSide = side;
            this.uiController?.updateGuardDisplay('player', zone, side);
        }
    }
    
    clearGuard() {
        if (this.currentGuardZone && this.currentGuardSide) {
            this.player.releaseAllGuards();
            this.uiController?.updateGuardDisplay('player', null, null);
            this.currentGuardZone = null;
            this.currentGuardSide = null;
        }
    }
    
    handleAttack(attackSide, attackType) {
        let targetZone = 'upper';
        let targetSide = 'right';
        
        // If guarding, attack the guarded zone/side
        if (this.currentGuardZone && this.currentGuardSide) {
            targetZone = this.currentGuardZone;
            targetSide = this.currentGuardSide;
        }
        
        const success = this.player.startAttack(attackSide, attackType, targetZone);
        
        if (success && attackType === 'kick') {
            setTimeout(() => this.clearGuard(), 200);
        }
    }
    
    handleDodge() {
        const direction = this.getMovementDirection();
        if (direction.length() > 0.1) {
            this.player.dodge(direction);
        }
    }
    
    getMovementDirection() {
        let moveVector = new BABYLON.Vector3(0, 0, 0);
        
        if (this.keys['w']) moveVector.z += 1;
        if (this.keys['s']) moveVector.z -= 1;
        if (this.keys['a']) moveVector.x -= 1;
        if (this.keys['d']) moveVector.x += 1;
        
        if (moveVector.length() > 0.1) {
            moveVector.normalize();
        }
        
        return moveVector;
    }
    
    update() {
        const moveVector = this.getMovementDirection();
        
        if (moveVector.length() > 0.1 && this.cameraController) {
            this.applyFirstPersonMovement(moveVector);
        }
    }
    
    applyFirstPersonMovement(moveVector) {
        const cameraDirection = this.cameraController.getDirection();
        const cameraRight = this.cameraController.getRightVector();
        
        cameraDirection.y = 0;
        cameraRight.y = 0;
        cameraDirection.normalize();
        cameraRight.normalize();
        
        let worldMove = cameraDirection.scale(moveVector.z).add(cameraRight.scale(moveVector.x));
        
        if (this.cameraController.isInCombat()) {
            const toEnemy = this.enemy.mesh.position.subtract(this.player.mesh.position);
            toEnemy.y = 0;
            toEnemy.normalize();
            
            const rightVector = new BABYLON.Vector3(-toEnemy.z, 0, toEnemy.x);
            
            const forwardAmount = moveVector.z;
            const strafeAmount = moveVector.x;
            
            worldMove = toEnemy.scale(forwardAmount).add(rightVector.scale(strafeAmount));
        }
        
        this.player.move(worldMove);
    }
    
    resetInputs() {
        this.keys = {};
        this.mouseButtons = {};
        this.guardMode = false;
        this.clearGuard();
    }
}