import { ArticulatedCharacter } from './Character.js';

export function createStudent(scene) {
  const student = new ArticulatedCharacter({
    shirtColor: 0xeab308,
    pantsColor: 0x334155,
    role: 'student',
  });
  scene.add(student.root);
  return student;
}
