import * as THREE from "three";

export function setupShelfScene(scene: THREE.Scene, shelfGroup: THREE.Group, shelfFurniture: THREE.Group) {
  scene.background = new THREE.Color("#eee8db");
  scene.fog = new THREE.Fog("#eee8db", 14, 32);

  const hemisphere = new THREE.HemisphereLight("#fff8ea", "#6e5848", 2.4);
  scene.add(hemisphere);

  const key = new THREE.DirectionalLight("#fff6e7", 4.6);
  key.position.set(-4.2, 7.4, 5.5);
  key.castShadow = true;
  key.shadow.mapSize.set(window.innerWidth < 700 ? 1024 : 2048, window.innerWidth < 700 ? 1024 : 2048);
  key.shadow.camera.left = -10;
  key.shadow.camera.right = 10;
  key.shadow.camera.top = 8;
  key.shadow.camera.bottom = -4;
  key.shadow.camera.near = 0.5;
  key.shadow.camera.far = 22;
  key.shadow.bias = -0.0005;
  scene.add(key);

  const rim = new THREE.DirectionalLight("#c8d5e5", 2.1);
  rim.position.set(5, 3, -4);
  scene.add(rim);

  const warmBounce = new THREE.PointLight("#d79b72", 1.2, 10, 2);
  warmBounce.position.set(-3, 0.4, 3.2);
  scene.add(warmBounce);

  const wall = new THREE.Mesh(
    new THREE.PlaneGeometry(34, 18),
    new THREE.MeshStandardMaterial({
      color: "#eee8db",
      roughness: 1,
      metalness: 0,
    })
  );
  wall.position.set(0, 5, -3.2);
  wall.receiveShadow = true;
  scene.add(wall);

  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(36, 18),
    new THREE.MeshStandardMaterial({
      color: "#e7dfd0",
      roughness: 0.94,
      metalness: 0,
    })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -1.6;
  ground.receiveShadow = true;
  scene.add(ground);

  scene.add(shelfGroup);
  shelfGroup.add(shelfFurniture);
}
