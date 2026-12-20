import { ROOM_CODE_ALPHABET } from './constants';

const CODE_LENGTH = 4;

export function generateRoomCode(random: () => number = Math.random): string {
  let code = '';
  for (let i = 0; i < CODE_LENGTH; i++) {
    code += ROOM_CODE_ALPHABET[Math.floor(random() * ROOM_CODE_ALPHABET.length)];
  }
  return code;
}

export function isRoomCode(s: string): boolean {
  return s.length === CODE_LENGTH && [...s].every((c) => ROOM_CODE_ALPHABET.includes(c));
}
