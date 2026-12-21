// The line under a disabled 加入 while the form is unfinished: what is still missing. Adopted by the
// user on 2026-12-21 (spec §11). avatarChosen: an avatar is picked and nobody else has taken it.
export function joinHint(avatarChosen: boolean, nicknameEmpty: boolean): string | null {
  if (!avatarChosen) return nicknameEmpty ? '先選頭像，再取暱稱' : '再選一個頭像就能加入';
  return nicknameEmpty ? '再取個暱稱就能加入' : null;
}
