import { json, ed25519Keys, bytesToHex, b64uToBytes, hexToBytes } from '../../_lib/qq.js';

// 临时诊断：用官方文档公开的 demo secret 验证 Cloudflare 运行时是否支持 Ed25519。
// 不读取、不返回环境变量里的真实 QQ_APP_SECRET。
export async function onRequest(context) {
  const { request } = context;
  try {
    const demoSecret = 'naOC0ocQE3shWLAfffVLB1rhYPG7';
    const keys = await ed25519Keys(demoSecret);
    const jwk = await crypto.subtle.exportKey('jwk', keys.privateKey);
    const pubHex = bytesToHex(b64uToBytes(jwk.x));
    const msg = '1725442341hello';
    const sig = bytesToHex(await crypto.subtle.sign({ name: 'Ed25519' }, keys.privateKey, new TextEncoder().encode(msg)));
    const verified = await crypto.subtle.verify(
      { name: 'Ed25519' },
      keys.publicKey,
      hexToBytes(sig),
      new TextEncoder().encode(msg)
    );
    return json(200, {
      ok: true,
      pubHex,
      expectedPubHex: 'd7c362fe78aef81ff23287b493628b5db02a3c4fe30b215e4d19609b5d76673a',
      pubMatches: pubHex === 'd7c362fe78aef81ff23287b493628b5db02a3c4fe30b215e4d19609b5d76673a',
      sigLen: sig.length,
      verified
    }, request);
  } catch (e) {
    return json(500, { ok: false, error: String(e && e.message || e) }, request);
  }
}
