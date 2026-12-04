import { ArticulatedCharacter } from './Character.js';

export function createAdmin(scene) {
  const admin = new ArticulatedCharacter({
    shirtColor: 0x0f766e,
    pantsColor: 0x0f172a,
    role: 'admin',
  });
  scene.add(admin.root);
  return admin;
}
