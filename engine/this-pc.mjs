// Keeps every server of the engine on this PC. The renderer tries a port on all addresses before it uses one, and Windows Firewall
// asks about that even when nothing is left open. Import this first.
import net from 'node:net';

const HERE = '127.0.0.1', listen = net.Server.prototype.listen;
net.Server.prototype.listen = function (...a) {
  const [first] = a;
  if (first && typeof first === 'object' && first.port !== undefined) a[0] = {...first, host: first.host === '::1' ? '::1' : HERE};
  else if (typeof first === 'number' || (typeof first === 'string' && /^\d+$/.test(first))) {
    if (typeof a[1] === 'string') a[1] = HERE;
    else a.splice(1, 0, HERE);
  }
  return listen.apply(this, a);
};
