export class TelegraphSystem {
    constructor(scene, uiController) {
        this.scene = scene;
        this.uiController = uiController;
        this.activeTelegraphs = new Map();
    }
    
    createTelegraph(attacker, attackSide, attackType, targetZone) {
        const telegraphId = `${attacker.type}_${Date.now()}`;
        
        const telegraphData = {
            attacker,
            attackSide,
            attackType,
            targetZone,
            startTime: Date.now(),
            duration: attackType === 'kick' ? 400 : 300,
            completed: false
        };
        
        this.activeTelegraphs.set(telegraphId, telegraphData);
        
        this.createVisualTelegraph(attacker, attackSide, attackType);
        this.createAudioCue(attackType);
        
        setTimeout(() => {
            this.completeTelegraph(telegraphId);
        }, telegraphData.duration);
        
        return telegraphId;
    }
    
    createVisualTelegraph(attacker, attackSide, attackType) {
        if (attacker.type !== 'enemy') return;
        
        const mesh = attacker.mesh;
        if (!mesh) return;
        
        if (attackType === 'kick') {
            this.createKickTelegraph(mesh, attackSide);
        } else {
            this.createPunchTelegraph(mesh, attackSide);
        }
    }
    
    createPunchTelegraph(mesh, side) {
        const shoulderHighlight = this.createShoulderHighlight(mesh, side);
        if (shoulderHighlight) {
            shoulderHighlight.parent = mesh;
            
            const xOffset = side === 'left' ? 0.4 : -0.4;
            shoulderHighlight.position.set(xOffset, 1.5, 0.2);
            
            this.animateShoulderTension(shoulderHighlight);
        }
    }
    
    createKickTelegraph(mesh, side) {
        this.createHipRotationEffect(mesh, side);
        this.createWeightShiftEffect(mesh, side);
    }
    
    createShoulderHighlight(mesh, side) {
        const highlight = BABYLON.MeshBuilder.CreateCylinder(`shoulder_${side}`, {
            height: 0.3,
            diameterTop: 0.3,
            diameterBottom: 0.4
        }, this.scene);
        
        const material = new BABYLON.StandardMaterial(`shoulderMat_${side}`, this.scene);
        material.diffuseColor = new BABYLON.Color3(0.4, 0.35, 0.3);
        material.specularColor = new BABYLON.Color3(0.15, 0.1, 0.05);
        material.alpha = 0.2;
        material.emissiveColor = new BABYLON.Color3(0.05, 0.03, 0.02);
        
        highlight.material = material;
        highlight.visibility = 1;
        
        return highlight;
    }
    
    createHipRotationEffect(mesh, side) {
        const currentRotation = mesh.rotation.clone();
        
        const rotationAmount = side === 'left' ? -0.1 : 0.1;
        mesh.rotation.y += rotationAmount;
        
        setTimeout(() => {
            mesh.rotation.y = currentRotation.y;
        }, 200);
    }
    
    createWeightShiftEffect(mesh, side) {
        // Don't create effects on player mesh to prevent disposal issues
        if (mesh && mesh.name && mesh.name.includes('player')) {
            return null;
        }
        
        const shiftIndicator = BABYLON.MeshBuilder.CreateSphere(`weightShift_${side}`, {
            diameter: 0.6,
            segments: 8
        }, this.scene);
        
        const material = new BABYLON.StandardMaterial(`shiftMat_${side}`, this.scene);
        material.diffuseColor = new BABYLON.Color3(0.3, 0.25, 0.2);
        material.alpha = 0.1;
        material.emissiveColor = new BABYLON.Color3(0.03, 0.02, 0.01);
        
        shiftIndicator.material = material;
        shiftIndicator.visibility = 1;
        shiftIndicator.parent = mesh;
        shiftIndicator.position.y = 0.5;
        
        const xOffset = side === 'left' ? 0.2 : -0.2;
        shiftIndicator.position.x = xOffset;
        
        setTimeout(() => {
            if (shiftIndicator && !shiftIndicator.isDisposed) {
                shiftIndicator.dispose();
            }
        }, 400);
        
        return shiftIndicator;
    }
    
    animateShoulderTension(shoulder) {
        // Create proper Babylon Animation
        const tensionAnimation = new BABYLON.Animation(
            'shoulderTension',
            'scaling',
            30,
            BABYLON.Animation.ANIMATIONTYPE_VECTOR3,
            BABYLON.Animation.ANIMATIONLOOPMODE_CONSTANT
        );
        
        const keyFrames = [];
        keyFrames.push({
            frame: 0,
            value: new BABYLON.Vector3(1, 1, 1)
        });
        keyFrames.push({
            frame: 5,
            value: new BABYLON.Vector3(1.1, 1.05, 1.1)
        });
        keyFrames.push({
            frame: 10,
            value: new BABYLON.Vector3(1, 1, 1)
        });
        
        // Type checking to ensure we have a valid Animation object
        if (tensionAnimation && typeof tensionAnimation.setKeys === 'function') {
            tensionAnimation.setKeys(keyFrames);
            
            // Add animation to mesh and begin
            shoulder.animations.push(tensionAnimation);
            this.scene.beginAnimation(shoulder, 0, 10, false, 1.0);
        }
    }
    
    createAudioCue(attackType) {
        if (typeof Audio !== 'undefined') {
            try {
                const audioContext = new (window.AudioContext || window.webkitAudioContext)();
                const oscillator = audioContext.createOscillator();
                const gainNode = audioContext.createGain();
                
                oscillator.connect(gainNode);
                gainNode.connect(audioContext.destination);
                
                oscillator.frequency.value = attackType === 'kick' ? 60 : 90;
                oscillator.type = 'triangle';
                
                gainNode.gain.setValueAtTime(0.08, audioContext.currentTime);
                gainNode.gain.exponentialRampToValueAtTime(0.01, audioContext.currentTime + 0.15);
                
                oscillator.start(audioContext.currentTime);
                oscillator.stop(audioContext.currentTime + 0.15);
            } catch (e) {
                console.log('Audio not available');
            }
        }
    }
    
    completeTelegraph(telegraphId) {
        const telegraph = this.activeTelegraphs.get(telegraphId);
        if (telegraph && !telegraph.completed) {
            telegraph.completed = true;
            this.uiController?.showTelegraph(telegraph.attacker.type, telegraph.targetZone, telegraph.attackSide);
        }
        
        this.activeTelegraphs.delete(telegraphId);
    }
    
    isTelegraphing(attacker) {
        for (const [id, telegraph] of this.activeTelegraphs) {
            if (telegraph.attacker === attacker && !telegraph.completed) {
                return true;
            }
        }
        return false;
    }
    
    getActiveTelegraphFor(attacker) {
        for (const [id, telegraph] of this.activeTelegraphs) {
            if (telegraph.attacker === attacker && !telegraph.completed) {
                return telegraph;
            }
        }
        return null;
    }
    
    cleanup() {
        this.activeTelegraphs.clear();
    }
}