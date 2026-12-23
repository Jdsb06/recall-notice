// A small MCP client for Meko: the same tools whether MEKO_URL is a local Meko or Meko Cloud.

export class MekoError extends Error {}

export class Meko {
  constructor({ url = 'http://127.0.0.1:7777/mcp', token, datapack } = {}) {
    if (!token) throw new MekoError('No Meko token. Set MEKO_TOKEN (locally: MEKO_TOKEN=$(meko token)).');
    this.url = url;
    this.token = token;
    this.datapack = datapack;
    this.calls = 0;
  }

  static fromEnv(env = process.env) {
    return new Meko({ url: env.MEKO_URL, token: env.MEKO_TOKEN, datapack: env.MEKO_DATAPACK });
  }

  async call(tool, args) {
    let response;
    try {
      response = await fetch(this.url, {
        method: 'POST',
        headers: {
          authorization: `Bearer ${this.token}`,
          'content-type': 'application/json',
          accept: 'application/json, text/event-stream',
        },
        body: JSON.stringify({
          jsonrpc: '2.0', id: ++this.calls, method: 'tools/call',
          params: { name: tool, arguments: args },
        }),
      });
    } catch (cause) {
      throw new MekoError(`Can't reach Meko at ${this.url}. Is it running?`, { cause });
    }
    if (response.status === 401) throw new MekoError('Meko refused the token.');
    if (!response.ok) throw new MekoError(`Meko answered ${response.status} to ${tool}.`);

    const body = parseBody(await response.text());
    if (body.error) throw new MekoError(`${tool}: ${body.error.message}`);
    const text = body.result?.content?.[0]?.text ?? '';
    let reply;
    try {
      reply = JSON.parse(text);
    } catch {
      throw new MekoError(`${tool}: ${text || 'empty reply'}`);
    }
    if (reply.error) throw new MekoError(`${tool}: ${reply.detail ?? reply.error}`);
    return reply;
  }
}

// Streamable HTTP lets a server answer in JSON or as an event stream.
function parseBody(text) {
  if (text.trimStart().startsWith('{')) return JSON.parse(text);
  const data = text.split('\n').filter((line) => line.startsWith('data:')).at(-1);
  if (!data) throw new MekoError('Meko sent a reply this client cannot read.');
  return JSON.parse(data.slice(5));
}
