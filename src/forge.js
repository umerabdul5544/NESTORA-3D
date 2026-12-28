// Unfolds the palace beside the page (it was built beforehand, see tools/lighter.mjs), so nothing freezes while it loads.
import { MeshoptDecoder as D } from 'meshoptimizer/decoder';
import { unfold } from './pack.js';
onmessage = async ({ data }) => { try { await D.ready; const { frame, list } = unfold(data, D); postMessage({ frame, list }, list.flatMap((q) => [q.pos, q.nor, q.tag, q.uvs, q.idx, q.rows].map((a) => a.buffer))); } catch (e) { postMessage({ error: String(e?.stack || e) }); } };
