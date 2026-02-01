import { Combatant } from './Combatant.js';
import { Enemy } from './Enemy.js';
import { CameraController } from './CameraController.js';
import { InputHandler } from './InputHandler.js';
import { UIController } from './UIController.js';

class Game {
    constructor() {
        this.canvas = document.getElementById('renderCanvas');
        this.engine = null;
        this.scene = null;
        this.player = null;
        this.enemy = null;
        this.cameraController = null;
        this.inputHandler = null;
        this.uiController = null;
        
        this.init();
    }
    
    async init() {
        this.engine = new BABYLON.Engine(this.canvas, true);
        this.scene = new BABYLON.Scene(this.engine);
        
        this.setupLighting();
        this.setupEnvironment();
        
        this.player = new Combatant(this.scene, new BABYLON.Vector3(0, 1, 0), 'player');
        this.enemy = new Enemy(this.scene, new BABYLON.Vector3(0, 1, 5), 'enemy');
        
        this.player.target = this.enemy;
        this.enemy.target = this.player;
        
        this.cameraController = new CameraController(this.scene, this.player, this.enemy);
        this.inputHandler = new InputHandler(this.canvas, this.scene, this.player, this.enemy);
        this.uiController = new UIController();
        
        this.inputHandler.setCameraController(this.cameraController);
        this.inputHandler.setUIController(this.uiController);
        
        this.player.setUIController(this.uiController);
        this.enemy.setUIController(this.uiController);
        
        this.scene.activeCamera = this.cameraController.getCamera();
        
        this.engine.runRenderLoop(() => {
            this.update();
            this.scene.render();
        });
        
        window.addEventListener('resize', () => {
            this.engine.resize();
        });
    }
    
    setupLighting() {
        const ambientLight = new BABYLON.HemisphericLight('ambientLight', new BABYLON.Vector3(0, 1, 0), this.scene);
        ambientLight.intensity = 0.25;
        
        const directionalLight = new BABYLON.DirectionalLight('directionalLight', new BABYLON.Vector3(-1, -2, -1), this.scene);
        directionalLight.intensity = 0.6;
        directionalLight.position = new BABYLON.Vector3(15, 20, 15);
        
        const fillLight = new BABYLON.DirectionalLight('fillLight', new BABYLON.Vector3(1, -1, 1), this.scene);
        fillLight.intensity = 0.2;
        fillLight.position = new BABYLON.Vector3(-10, 15, -10);
    }
    
    setupEnvironment() {
        const ground = BABYLON.MeshBuilder.CreateGround('ground', {
            width: 25,
            height: 25
        }, this.scene);
        
        const groundMaterial = new BABYLON.StandardMaterial('groundMaterial', this.scene);
        groundMaterial.diffuseColor = new BABYLON.Color3(0.15, 0.15, 0.18);
        groundMaterial.specularColor = new BABYLON.Color3(0, 0, 0);
        groundMaterial.roughness = 0.9;
        ground.material = groundMaterial;
        
        this.createArenaBoundary();
        this.createArenaDecorations();
    }
    
    createArenaBoundary() {
        const boundarySize = 12;
        const boundaryHeight = 0.1;
        
        const positions = [
            new BABYLON.Vector3(0, boundaryHeight/2, boundarySize),
            new BABYLON.Vector3(0, boundaryHeight/2, -boundarySize),
            new BABYLON.Vector3(boundarySize, boundaryHeight/2, 0),
            new BABYLON.Vector3(-boundarySize, boundaryHeight/2, 0)
        ];
        
        const rotations = [
            new BABYLON.Vector3(0, 0, 0),
            new BABYLON.Vector3(0, 0, 0),
            new BABYLON.Vector3(0, Math.PI/2, 0),
            new BABYLON.Vector3(0, Math.PI/2, 0)
        ];
        
        const dimensions = [
            {width: boundarySize * 2, height: boundaryHeight, depth: 1},
            {width: boundarySize * 2, height: boundaryHeight, depth: 1},
            {width: 1, height: boundaryHeight, depth: boundarySize * 2},
            {width: 1, height: boundaryHeight, depth: boundarySize * 2}
        ];
        
        positions.forEach((pos, index) => {
            const barrier = BABYLON.MeshBuilder.CreateBox(`barrier${index}`, dimensions[index], this.scene);
            barrier.position = pos;
            barrier.rotation = rotations[index];
            
            const barrierMaterial = new BABYLON.StandardMaterial(`barrierMat${index}`, this.scene);
            barrierMaterial.diffuseColor = new BABYLON.Color3(0.3, 0.2, 0.2);
            barrierMaterial.specularColor = new BABYLON.Color3(0.1, 0.1, 0.1);
            barrierMaterial.emissiveColor = new BABYLON.Color3(0.05, 0.02, 0.02);
            barrier.material = barrierMaterial;
        });
    }
    
    createArenaDecorations() {
        const decorationCount = 6;
        
        for (let i = 0; i < decorationCount; i++) {
            const angle = (i / decorationCount) * Math.PI * 2;
            const radius = 8 + Math.random() * 2;
            
            const decoration = BABYLON.MeshBuilder.CreateCylinder(`decoration${i}`, {
                height: Math.random() * 1.5 + 1,
                diameter: Math.random() * 0.4 + 0.4
            }, this.scene);
            
            decoration.position.x = Math.cos(angle) * radius;
            decoration.position.z = Math.sin(angle) * radius;
            decoration.position.y = 0.5;
            
            const decorationMaterial = new BABYLON.StandardMaterial(`decorationMat${i}`, this.scene);
            decorationMaterial.diffuseColor = new BABYLON.Color3(0.2, 0.15, 0.1);
            decorationMaterial.specularColor = new BABYLON.Color3(0.05, 0.05, 0.05);
            decoration.material = decorationMaterial;
        }
    }
    
    update() {
        const deltaTime = this.engine.getDeltaTime() / 1000;
        
        this.player.update(deltaTime);
        this.enemy.update(deltaTime);
        this.cameraController.update();
        this.inputHandler.update();
        this.uiController.update(this.player, this.enemy);
        
        this.checkCombatEnd();
    }
    
    checkCombatEnd() {
        if (this.player.isDead || this.enemy.isDead) {
            this.handleCombatEnd();
        }
    }
    
    handleCombatEnd() {
        if (this.player.isDead) {
            this.uiController.showGameOver('Enemy Wins');
        } else if (this.enemy.isDead) {
            this.uiController.showGameOver('Player Wins');
        }
    }
}

window.addEventListener('DOMContentLoaded', () => {
    new Game();
});