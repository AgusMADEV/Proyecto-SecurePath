// ========================================
// MAIN.JS - Sistema de Evacuación
// ========================================

// Variables globales de la escena Three.js
let scene, camera, renderer;
let building;
let people = [];
let geneticAlgorithm;
let handControls;

// Estado de la simulación
let simulationRunning = false;
let showHeatmap = false;
let config = {
    numPeople: 50,
    numExits: 2,
    evolutionSpeed: 5
};

// Estadísticas
let stats = {
    evacuated: 0,
    generation: 1,
    avgTime: 0,
    totalTime: 0
};

// Inicialización cuando carga la página
window.addEventListener('load', init);

function init() {
    console.log('🚀 Inicializando Sistema de Evacuación...');
    
    // Configurar la escena Three.js
    initThreeJS();
    
    // Crear el edificio
    building = new Building(scene);
    
    // Inicializar controles por gestos
    handControls = new HandControls(camera, updateGestureUI);
    
    // Inicializar algoritmo genético
    geneticAlgorithm = new GeneticAlgorithm(config);
    
    // Event listeners para los controles
    setupEventListeners();
    
    // Iniciar el bucle de animación
    animate();
    
    console.log('✅ Sistema inicializado correctamente');
}

function initThreeJS() {
    // Crear la escena
    scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0a0e27);
    scene.fog = new THREE.Fog(0x0a0e27, 50, 200);
    
    // Configurar la cámara
    const container = document.getElementById('scene-container');
    camera = new THREE.PerspectiveCamera(
        60,
        window.innerWidth / window.innerHeight,
        0.1,
        1000
    );
    camera.position.set(30, 25, 30);
    camera.lookAt(0, 0, 0);
    
    // Crear el renderer
    renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(renderer.domElement);
    
    // Iluminación
    const ambientLight = new THREE.AmbientLight(0xffffff, 0.4);
    scene.add(ambientLight);
    
    const directionalLight = new THREE.DirectionalLight(0xffffff, 0.8);
    directionalLight.position.set(20, 40, 10);
    directionalLight.castShadow = true;
    directionalLight.shadow.mapSize.width = 2048;
    directionalLight.shadow.mapSize.height = 2048;
    directionalLight.shadow.camera.far = 100;
    scene.add(directionalLight);
    
    // Luz de emergencia roja parpadeante
    const emergencyLight = new THREE.PointLight(0xff0000, 0.5, 50);
    emergencyLight.position.set(0, 15, 0);
    scene.add(emergencyLight);
    
    // Hacer parpadear la luz de emergencia
    let emergencyIntensity = 0.5;
    let emergencyDirection = 0.02;
    setInterval(() => {
        emergencyIntensity += emergencyDirection;
        if (emergencyIntensity > 1 || emergencyIntensity < 0.3) {
            emergencyDirection *= -1;
        }
        emergencyLight.intensity = emergencyIntensity;
    }, 50);
    
    // Responsive
    window.addEventListener('resize', onWindowResize);
}

function onWindowResize() {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
}

function setupEventListeners() {
    // Sliders de configuración
    document.getElementById('num-people').addEventListener('input', (e) => {
        config.numPeople = parseInt(e.target.value);
        document.getElementById('num-people-value').textContent = config.numPeople;
    });
    
    document.getElementById('num-exits').addEventListener('input', (e) => {
        config.numExits = parseInt(e.target.value);
        document.getElementById('num-exits-value').textContent = config.numExits;
        building.updateExits(config.numExits);
    });
    
    document.getElementById('evolution-speed').addEventListener('input', (e) => {
        config.evolutionSpeed = parseInt(e.target.value);
        document.getElementById('evolution-speed-value').textContent = config.evolutionSpeed;
    });
    
    // Botones
    document.getElementById('start-simulation').addEventListener('click', toggleSimulation);
    document.getElementById('reset-simulation').addEventListener('click', resetSimulation);
    document.getElementById('toggle-heatmap').addEventListener('click', toggleHeatmap);
}

function toggleSimulation() {
    const button = document.getElementById('start-simulation');
    
    if (!simulationRunning) {
        // Iniciar simulación
        simulationRunning = true;
        button.textContent = '⏸️ Pausar Simulación';
        button.style.background = 'linear-gradient(135deg, #ef4444 0%, #dc2626 100%)';
        
        // Crear personas si no existen
        if (people.length === 0) {
            createPeople();
        }
        
        console.log('▶️ Simulación iniciada');
    } else {
        // Pausar simulación
        simulationRunning = false;
        button.textContent = '▶️ Continuar Simulación';
        button.style.background = 'linear-gradient(135deg, #4ade80 0%, #22c55e 100%)';
        
        console.log('⏸️ Simulación pausada');
    }
}

function resetSimulation() {
    // Limpiar personas de la escena
    people.forEach(person => person.remove(scene));
    people = [];
    
    // Reiniciar estadísticas
    stats.evacuated = 0;
    stats.generation = 1;
    stats.avgTime = 0;
    stats.totalTime = 0;
    
    updateStatsUI();
    
    // Pausar simulación
    simulationRunning = false;
    const button = document.getElementById('start-simulation');
    button.textContent = '▶️ Iniciar Simulación';
    button.style.background = 'linear-gradient(135deg, #4ade80 0%, #22c55e 100%)';
    
    console.log('🔄 Simulación reiniciada');
}

function toggleHeatmap() {
    showHeatmap = !showHeatmap;
    building.toggleHeatmap(showHeatmap);
    
    const button = document.getElementById('toggle-heatmap');
    if (showHeatmap) {
        button.textContent = '❄️ Ocultar Mapa de Calor';
    } else {
        button.textContent = '🔥 Mapa de Calor';
    }
}

function createPeople() {
    for (let i = 0; i < config.numPeople; i++) {
        const person = new Person(building.getRandomPosition());
        people.push(person);
        person.addToScene(scene);
    }
    
    console.log(`👥 Creadas ${config.numPeople} personas`);
}

function updateSimulation(deltaTime) {
    if (!simulationRunning) return;
    
    // Actualizar cada persona
    let allEvacuated = true;
    
    people.forEach(person => {
        if (!person.evacuated) {
            allEvacuated = false;
            person.update(deltaTime, building, people);
            
            // Verificar si alcanzó una salida
            if (building.isAtExit(person.position)) {
                person.evacuated = true;
                person.remove(scene);
                stats.evacuated++;
                stats.totalTime += person.evacuationTime;
                updateStatsUI();
            }
        }
    });
    
    // Si todos evacuaron, nueva generación
    if (allEvacuated && people.length > 0) {
        nextGeneration();
    }
    
    // Actualizar mapa de calor
    if (showHeatmap) {
        building.updateHeatmap(people);
    }
}

function nextGeneration() {
    console.log(`🧬 Generación ${stats.generation} completada`);
    
    // Calcular tiempo promedio
    stats.avgTime = stats.totalTime / stats.evacuated;
    
    // Algoritmo genético: evolucionar comportamientos
    const newBehaviors = geneticAlgorithm.evolve(people);
    
    // Incrementar generación
    stats.generation++;
    
    // Reiniciar personas con nuevos comportamientos
    people.forEach(person => person.remove(scene));
    people = [];
    
    for (let i = 0; i < config.numPeople; i++) {
        const person = new Person(building.getRandomPosition());
        person.behavior = newBehaviors[i % newBehaviors.length];
        people.push(person);
        person.addToScene(scene);
    }
    
    // Reiniciar contadores
    stats.evacuated = 0;
    stats.totalTime = 0;
    
    updateStatsUI();
}

function updateStatsUI() {
    document.getElementById('evacuated-count').textContent = stats.evacuated;
    document.getElementById('avg-time').textContent = stats.avgTime.toFixed(1) + 's';
    document.getElementById('generation').textContent = stats.generation;
}

function updateGestureUI(gesture) {
    const gestureText = document.getElementById('gesture-text');
    
    switch(gesture) {
        case 'pan':
            gestureText.textContent = '👋 Moviendo cámara';
            gestureText.style.color = '#4ade80';
            break;
        case 'rotate':
            gestureText.textContent = '🤏 Rotando cámara';
            gestureText.style.color = '#60a5fa';
            break;
        case 'zoom':
            gestureText.textContent = '✌️ Zoom';
            gestureText.style.color = '#f59e0b';
            break;
        case 'idle':
            gestureText.textContent = '👋 Muestra tus manos';
            gestureText.style.color = '#9ca3af';
            break;
        default:
            gestureText.textContent = '❓ Gesto no reconocido';
            gestureText.style.color = '#ef4444';
    }
}

// Bucle de animación principal
let lastTime = Date.now();

function animate() {
    requestAnimationFrame(animate);
    
    const currentTime = Date.now();
    const deltaTime = (currentTime - lastTime) / 1000; // en segundos
    lastTime = currentTime;
    
    // Actualizar simulación
    updateSimulation(deltaTime);
    
    // Actualizar controles de manos
    if (handControls) {
        handControls.update();
    }
    
    // Renderizar
    renderer.render(scene, camera);
}

// Exportar para debugging
window.debugInfo = () => {
    console.log('📊 Estado del sistema:', {
        scene,
        camera,
        building,
        people: people.length,
        stats,
        config,
        simulationRunning
    });
};
