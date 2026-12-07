import {randomBytes, randomInt, timingSafeEqual} from 'node:crypto';
import QRCode from './vendor/QRCode/index.js';
import correction from './vendor/QRCode/QRErrorCorrectLevel.js';

export const quickPage = '/ProAni/quick';
export const approvePage = '/ProAni/quick-approve';
export const quickAPI = '/ProAni/_passkey/quick/';
const ticketLifetime = 120_000;
const tokenPattern = /^[a-f0-9]{64}$/;
const codePattern = /^[0-9]{6}$/;

function qrImage(url) {
  const qr = new QRCode(-1, correction.M);
  qr.addData(url);
  qr.make();
  const size = qr.getModuleCount();
  const cells = [];
  for (let row = 0; row < size; ++row) {
    for (let column = 0; column < size; ++column) {
      if (qr.isDark(row, column)) cells.push(`M${column + 4} ${row + 4}h1v1h-1z`);
    }
  }
  const side = size + 8;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${side} ${side}" shape-rendering="crispEdges"><path fill="white" d="M0 0h${side}v${side}H0z"/><path d="${cells.join('')}"/></svg>`;
  return 'data:image/svg+xml;base64,' + Buffer.from(svg).toString('base64');
}

export function createQuick({origin, sessions, now, grant, send}) {
  const tickets = new Map();
  const active = id => {
    const session = sessions.get(id);
    return session?.expires > now() ? session : null;
  };

  return function handleQuick(route, s, input, res, fullSession) {
    const deny = () => send(res, 400, {ok: false});
    for (const [id, ticket] of tickets) {
      if (ticket.expires <= now() || !active(ticket.desktop)) tickets.delete(id);
    }
    if (route === 'start') {
      if (s.authenticated) return deny();
      const prior = tickets.get(s.quickTicket);
      if (prior) return send(res, 429, {ok: false});
      const id = randomBytes(32).toString('hex');
      const code = String(randomInt(0, 1_000_000)).padStart(6, '0');
      const qr = qrImage(origin + approvePage + '#' + id);
      s.quickTicket = id;
      tickets.set(id, {desktop: s.id, code, expires: now() + ticketLifetime, failures: 0});
      return send(res, 200, {ok: true, qr, code, lifetime: ticketLifetime});
    }
    if (route === 'cancel' || route === 'claim') {
      const ticket = tickets.get(s.quickTicket);
      if (!ticket || ticket.desktop !== s.id || s.authenticated) return deny();
      if (route === 'cancel') {
        tickets.delete(s.quickTicket);
        return send(res, 200, {ok: true});
      }
      if (!ticket.phone) return send(res, 200, {ok: true, approved: false});
      const phone = active(ticket.phone);
      tickets.delete(s.quickTicket);
      if (!phone?.authenticated || phone.kind !== 'full') return deny();
      return grant(s, 'qr', res, phone.expires, phone.u);
    }
    if (route === 'approve') {
      if (!fullSession?.authenticated ||
          typeof input.ticket !== 'string' || !tokenPattern.test(input.ticket) ||
          typeof input.code !== 'string' || !codePattern.test(input.code)) return deny();
      const ticket = tickets.get(input.ticket);
      if (!ticket || ticket.desktop === s?.id || ticket.phone) return deny();
      if (!timingSafeEqual(Buffer.from(input.code), Buffer.from(ticket.code))) {
        if (++ticket.failures >= 5) tickets.delete(input.ticket);
        return deny();
      }
      ticket.phone = fullSession.id;
      return send(res, 200, {ok: true});
    }
    return send(res, 404, {ok: false});
  };
}
