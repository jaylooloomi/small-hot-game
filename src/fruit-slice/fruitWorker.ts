import { FRUITS } from './catalog';
import { buildFruitData } from './fruitMesh';

/** 在背景執行緒產生水果網格，避免補貨時主畫面掉幀。 */
const scope = self as unknown as {
  onmessage: ((e: MessageEvent<{ id: number; kind: string; seed: number }>) => void) | null;
  postMessage(message: unknown, transfer: Transferable[]): void;
};
scope.onmessage = ({ data: { id, kind, seed } }) => {
  const data = buildFruitData(FRUITS.find((f) => f.id === kind)!, seed);
  scope.postMessage({ id, ...data }, [data.soup.buffer, data.rad.buffer]);
};
