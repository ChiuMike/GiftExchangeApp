import { MAX_PLAYERS, NICKNAME_MAX } from '../../game/constants';
import type { JoinError } from '../../game/types';

const MESSAGES: Record<JoinError, string> = {
  'room-full': `房間已經滿 ${MAX_PLAYERS} 人了`,
  'game-started': '遊戲已經開始了，等下一場吧',
  'nickname-empty': '請輸入暱稱',
  'nickname-too-long': `暱稱最多 ${NICKNAME_MAX} 個字`,
  'nickname-taken': '這個暱稱有人用了，換一個吧',
  'avatar-taken': '這個頭像被選走了，換一個吧',
  'avatar-invalid': '請選一個頭像',
};

export function joinErrorMessage(e: JoinError): string {
  return MESSAGES[e];
}
