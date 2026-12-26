export const recovery = document.querySelector('dialog')!;
const retry = document.getElementById('retry')!;
retry.onclick = () => location.reload();
recovery.oncancel = (e) => e.preventDefault();
export function showRetry() {
  document.getElementById('recoveryTitle')!.textContent =
    '暫時無法顯示 3D 畫面';
  document.getElementById('recoveryText')!.textContent =
    '請確認瀏覽器支援 WebGL 2 並已啟用硬體加速。重新載入會結束這一局。';
  retry.hidden = false;
  if (!recovery.open) recovery.showModal();
}
export const canvas = document.createElement('canvas');
export const context = canvas.getContext('webgl2', {
  alpha: true,
  antialias: true,
});

export function reportLoss() {
  document.getElementById('recoveryTitle')!.textContent = '正在恢復畫面';
  document.getElementById('recoveryText')!.textContent =
    '遊戲已暫停，畫面恢復後會繼續。';
  retry.hidden = true;
  if (!recovery.open) recovery.showModal();
}
