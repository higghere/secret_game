import { Combatant } from './Combatant.js';

export class Player extends Combatant {
    constructor(scene, position) {
        super(scene, position);
        
        this.inputHandler = null;
        this.movementVector = new BABYLON.Vector3(0, 0, 0);
        this.guardKeys = new Set();
        
        this.moveSpeed = 3;
        this.baseMoveSpeed = 3;
        
        const material = new BABYLON.StandardMaterial("playerMat", this.scene);
        material.diffuseColor = new BABYLON.Color3(0.3, 0.5, 0.8);
        material.specularColor = new BABYLON.Color3(0.4, 0.6, 0.9);
        this.mesh.material = material;
    }

    setInputHandler(inputHandler) {
        this.inputHandler = inputHandler;
    }

    handleInput(keys, mouseButtons) {
        if (this.state === 'Exhausted' || this.state === 'Recovering') {
            this.guardKeys.clear();
            this.stopGuard();
            return;
        }
        
        this.movementVector.set(0, 0, 0);
        
        if (this.opponent) {
            this.faceOpponent();
            
            const toOpponent = this.getDirectionToOpponent();
            const right = new BABYLON.Vector3(-toOpponent.z, 0, toOpponent.x);
            
            if (keys.has('w') || keys.has('W')) {
                this.movementVector.addInPlace(toOpponent.scale(-1));
            }
            if (keys.has('s') || keys.has('S')) {
                this.movementVector.addInPlace(toOpponent);
            }
            if (keys.has('a') || keys.has('A')) {
                this.movementVector.addInPlace(right.scale(-1));
            }
            if (keys.has('d') || keys.has('D')) {
                this.movementVector.addInPlace(right);
            }
        }
        
        if (this.movementVector.length() > 0) {
            this.movementVector.normalize();
            this.move(this.movementVector, this.moveSpeed);
        } else if (this.state === 'Moving') {
            this.setState('Idle');
        }
        
        if (keys.has('Shift') && this.movementVector.length() > 0) {
            this.dodge(this.movementVector);
        }
        
        const newGuardKeys = new Set();
        if (keys.has('q') || keys.has('Q')) newGuardKeys.add('head');
        if (keys.has('e') || keys.has('E')) newGuardKeys.add('upper');
        if (keys.has('r') || keys.has('R')) newGuardKeys.add('lower');
        if (keys.has('f') || keys.has('F')) newGuardKeys.add('thigh');
        
        if (newGuardKeys.size > 0) {
            const guardZone = Array.from(newGuardKeys)[0];
            this.startGuard(guardZone);
            this.guardKeys = newGuardKeys;
        } else {
            this.guardKeys.clear();
            this.stopGuard();
        }
        
        if (mouseButtons.left && this.canAttack()) {
            const targetZone = this.guardKeys.size > 0 ? Array.from(this.guardKeys)[0] : 'upper';
            this.startAttack('arm', targetZone);
        }
        
        if (mouseButtons.right && this.canAttack()) {
            const targetZone = this.guardKeys.size > 0 ? Array.from(this.guardKeys)[0] : 'lower';
            this.startAttack('leg', targetZone);
        }
    }

    getActiveGuardZone() {
        return this.currentGuard;
    }

    getMovementSpeed() {
        return this.moveSpeed * this.speedMultiplier;
    }

    update(deltaTime) {
        super.update(deltaTime);
        
        if (this.stamina === 0) {
            this.moveSpeed = this.baseMoveSpeed * 0.5;
        } else {
            this.moveSpeed = this.baseMoveSpeed;
        }
        
        if (this.inputHandler) {
            this.handleInput(this.inputHandler.keys, this.inputHandler.mouseButtons);
        }
    }
}