import { ArticulatedCharacter } from './Character.js';

export function createDriver(scene) {
  const driver = new ArticulatedCharacter({
    shirtColor: 0x2563eb,
    pantsColor: 0x1e293b,
    role: 'driver',
  });
  scene.add(driver.root);
  return driver;
}
