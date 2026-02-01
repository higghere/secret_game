export class CameraController {
    constructor(scene, player, enemy) {
        this.scene = scene;
        this.player = player;
        this.enemy = enemy;
        this.camera = null;
        this.maxYawAngle = Math.PI / 3;
        this.softLockStrength = 0.3;
        this.inCombat = false;
        
        this.mouseSensitivity = 0.004;
        this.pitch = 0;
        this.yaw = 0;
        
        this.lastMouseX = 0;
        this.lastMouseY = 0;
        
        this.createCamera();
    }
    
    createCamera() {
        this.camera = new BABYLON.UniversalCamera('firstPersonCamera', 
            new BABYLON.Vector3(0, 2.5, 0), this.scene);
        
        this.camera.attachControl(this.scene.getEngine().getRenderingCanvas(), false);
        this.camera.angularSensibility = 1500;
        this.camera.speed = 0;
        this.camera.inertia = 0.8;
        this.camera.applyGravity = false;
        this.camera.checkCollisions = false;
        
        // Disable Babylon's default mouse controls to use our own
        this.camera.inputs.remove(this.camera.inputs.attached.mouseInput);
        
        this.setupMouseControls();
    }
    
    setupMouseControls() {
        this.canvas = this.scene.getEngine().getRenderingCanvas();
        
        // Initialize mouse position on first setup
        this.lastMouseX = 0;
        this.lastMouseY = 0;
        
        this.canvas.addEventListener('mousemove', (e) => {
            // Handle first mouse move by initializing position
            if (this.lastMouseX === 0 && this.lastMouseY === 0) {
                this.lastMouseX = e.clientX;
                this.lastMouseY = e.clientY;
                return;
            }
            
            const deltaX = e.clientX - this.lastMouseX;
            const deltaY = e.clientY - this.lastMouseY;
            
            this.yaw += deltaX * this.mouseSensitivity;
            this.pitch -= deltaY * this.mouseSensitivity;
            
            // Clamp pitch to prevent flipping
            this.pitch = Math.max(-Math.PI / 2.5, Math.min(Math.PI / 2.5, this.pitch));
            
            this.lastMouseX = e.clientX;
            this.lastMouseY = e.clientY;
            
            e.preventDefault();
        });
        
        this.canvas.addEventListener('mouseenter', () => {
            // Initialize on mouse enter
            this.lastMouseX = 0;
            this.lastMouseY = 0;
        });
    }
    
    update() {
        if (!this.player.mesh || !this.enemy.mesh) return;
        
        // Update camera position
        this.camera.position.copyFrom(this.player.mesh.position);
        this.camera.position.y += 2.5;
        
        // Check combat range
        this.inCombat = this.checkCombatRange();
        
        if (this.inCombat) {
            this.constrainYaw();
            this.applySoftLock();
        }
        
        // Apply camera rotation
        this.camera.rotation.x = this.pitch;
        this.camera.rotation.y = this.yaw;
        
        // Update player body rotation
        this.updatePlayerRotation();
        
        // Update lock indicator
        this.updateLockIndicator();
    }
    
    constrainYaw() {
        if (!this.enemy.mesh) return;
        
        const toEnemy = this.enemy.mesh.position.subtract(this.player.mesh.position);
        toEnemy.y = 0;
        toEnemy.normalize();
        
        const targetYaw = Math.atan2(toEnemy.x, toEnemy.z);
        
        let yawDiff = this.yaw - targetYaw;
        
        // Normalize to [-PI, PI]
        while (yawDiff > Math.PI) yawDiff -= 2 * Math.PI;
        while (yawDiff < -Math.PI) yawDiff += 2 * Math.PI;
        
        // Clamp within max yaw angle
        const maxYaw = this.maxYawAngle;
        if (Math.abs(yawDiff) > maxYaw) {
            this.yaw = targetYaw + Math.sign(yawDiff) * maxYaw;
        }
    }
    
    applySoftLock() {
        if (!this.enemy.mesh) return;
        
        const toEnemy = this.enemy.mesh.position.subtract(this.player.mesh.position);
        toEnemy.y = 0;
        toEnemy.normalize();
        
        const targetYaw = Math.atan2(toEnemy.x, toEnemy.z);
        
        let yawDiff = targetYaw - this.yaw;
        
        // Normalize to [-PI, PI]
        while (yawDiff > Math.PI) yawDiff -= 2 * Math.PI;
        while (yawDiff < -Math.PI) yawDiff += 2 * Math.PI;
        
        // Apply soft lock
        const maxTurnSpeed = 0.02;
        const turnSpeed = Math.max(-maxTurnSpeed, Math.min(maxTurnSpeed, yawDiff * this.softLockStrength));
        
        this.yaw += turnSpeed;
    }
    
    updatePlayerRotation() {
        if (!this.player.mesh) return;
        
        // Player body smoothly follows camera yaw only
        this.player.mesh.rotation.y = this.yaw;
    }
    
    checkCombatRange() {
        const distance = BABYLON.Vector3.Distance(
            this.player.mesh.position, 
            this.enemy.mesh.position
        );
        return distance <= 8;
    }
    
    updateLockIndicator() {
        const lockIndicator = document.getElementById('lockOnIndicator');
        if (lockIndicator) {
            if (this.inCombat) {
                lockIndicator.classList.add('active');
            } else {
                lockIndicator.classList.remove('active');
            }
        }
    }
    
    getCamera() {
        return this.camera;
    }
    
    getDirection() {
        const forward = new BABYLON.Vector3(
            Math.sin(this.yaw) * Math.cos(this.pitch),
            Math.sin(this.pitch),
            Math.cos(this.yaw) * Math.cos(this.pitch)
        );
        return forward.normalize();
    }
    
    getRightVector() {
        const right = new BABYLON.Vector3(
            Math.cos(this.yaw),
            0,
            -Math.sin(this.yaw)
        );
        return right.normalize();
    }
    
    isInCombat() {
        return this.inCombat;
    }
}