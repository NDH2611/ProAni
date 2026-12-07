import {openDoor,doorDestination,updatePrivacyLink,wantsPrivacy} from '/ProAni/_passkey/browser.mjs';

const $ = id => document.getElementById(id);
const status = message => { $('status').textContent = message; };
const app = '/ProAni/';
const base = app + '_passkey/quick/';
const phone = location.pathname === app + 'quick-approve';

async function post(route, data = {}) {
  const response = await fetch(base + route, {
    method: 'POST',
    headers: {'content-type': 'application/json', 'x-proani-passkey': '1'},
    body: JSON.stringify(data),
    cache: 'no-store',
    redirect: 'error',
    signal: AbortSignal.timeout(5000),
  });
  if (!response.ok) throw new Error(String(response.status));
  const result = await response.json();
  if (result.ok !== true) throw new Error('Request denied');
  return result;
}

async function submit(form, run, error) {
  const button = form.querySelector('button');
  button.disabled = true;
  try { await run(); } catch { status(error); }
  finally { button.disabled = false; }
}

if (phone) {
  $('privacy-link').hidden = true;
  $('title').textContent = 'Xác nhận đăng nhập';
  const ticket = location.hash.slice(1);
  history.replaceState(null, '', location.pathname);
  if (/^[a-f0-9]{64}$/.test(ticket)) {
    $('phone').hidden = false;
    $('approve-form').onsubmit = event => {
      event.preventDefault();
      const form = event.currentTarget;
      const code = $('match-code').value;
      $('match-code').value = '';
      void submit(form, async () => {
        await post('approve', {ticket, code});
        $('phone').hidden = true;
        status('Đã xác nhận. Tiếp tục trên thiết bị đang chờ.');
      }, 'Xác nhận thất bại. Hãy kiểm tra tài khoản, phiên Full Security và mã đối chiếu.');
    };
  } else {
    status('Hãy quét lại mã QR trên thiết bị cần đăng nhập.');
  }
} else {
  $('desktop').hidden = false;
  let canUseTotp = false;
  $('choose-totp').onclick = () => {
    const button = $('choose-totp');
    const block = canUseTotp ? $('totp-form') : $('totp-help');
    block.hidden = !block.hidden;
    button.setAttribute('aria-expanded', String(!block.hidden));
    if (canUseTotp && !block.hidden) $('otp').focus();
  };
  async function refreshQuick() {
    const state = await post('status');
    canUseTotp = state.totp;
    updatePrivacyLink(state.authenticated);
    $('choose-totp').hidden = state.authenticated;
    $('totp-form').hidden = !canUseTotp || state.authenticated;
    $('choose-totp').setAttribute('aria-expanded', String(!$('totp-form').hidden));
    $('start').hidden = state.authenticated;
    $('enter').hidden = !state.authenticated;
    $('quick-logout').hidden = !state.authenticated;
    $('forget').hidden = !state.totp;
    status(state.authenticated ? 'Phiên Quick đã xác thực.' :
      state.totp ? 'Nhập mã Google Authenticator hoặc dùng QR.' :
      'Chọn Google Authenticator hoặc xác nhận trên điện thoại bằng QR.');
    if (wantsPrivacy() && !state.authenticated) status('Xác thực bằng Google Authenticator hoặc QR để mở trang Quyền riêng tư.');
  }

  $('enter').onclick = event => { event.preventDefault(); void openDoor(); };
  for (const [id, action] of [['quick-logout', 'logout'], ['forget', 'forget']]) {
    $(id).onclick = async () => {
      try { await post(action); location.reload(); }
      catch { status('Không cập nhật được phiên. Vui lòng thử lại.'); }
    };
  }
  refreshQuick().catch(() => status('Không đọc được phiên Quick Access.'));
  let polling = null;
  function clearPair() {
    polling = null;
    $('pair').hidden = true;
    $('qr').removeAttribute('src');
    $('pair-code').textContent = '';
    $('start').disabled = false;
  }

  async function poll(attempt, deadline) {
    if (polling !== attempt) return;
    if (Date.now() >= deadline) {
      clearPair();
      status('Mã QR đã hết hạn.');
      return;
    }
    try {
      const result = await post('claim');
      if (polling !== attempt) return;
      if (result.approved) {
        await openDoor(doorDestination());
        return;
      }
      setTimeout(() => void poll(attempt, deadline), 1500);
    } catch (error) {
      if (polling !== attempt) return;
      if (error.message === '429') {
        setTimeout(() => void poll(attempt, deadline), 1500);
        return;
      }
      clearPair();
      status('Không kiểm tra được mã QR. Tải lại trang nếu phiên đã hết hạn.');
    }
  }

  $('totp-form').onsubmit = event => {
    event.preventDefault();
    const code = $('otp').value;
    $('otp').value = '';
    void submit(event.currentTarget, async () => {
      await post('bootstrap');
      await post('totp', {code});
      await openDoor(doorDestination());
    }, 'Mã chưa được chấp nhận. Hãy dùng mã hiện tại hoặc vào Full Security.');
  };
  $('start').onclick = async () => {
    $('start').disabled = true;
    try {
      await post('bootstrap');
      // Also clear tickets left by a reload of this browser.
      await post('cancel').catch(() => {});
      const result = await post('start');
      $('qr').src = result.qr;
      $('pair-code').textContent = result.code;
      $('pair').hidden = false;
      status('Quét bằng điện thoại và nhập mã đối chiếu để xác nhận.');
      const attempt = Symbol();
      polling = attempt;
      setTimeout(() => void poll(attempt, Date.now() + result.lifetime - 1500), 1500);
    } catch {
      clearPair();
      status('Không tạo được mã QR. Nếu bạn đã đăng nhập, hãy chọn Vào ProAni.');
    }
  };
  $('cancel').onclick = async () => {
    const button = $('cancel');
    button.disabled = true;
    try {
      await post('cancel');
      clearPair();
      status('Đã hủy mã QR.');
    } catch {
      if (polling) status('Chưa hủy được mã QR. Hãy thử lại hoặc đợi hết hạn.');
    } finally {
      button.disabled = false;
    }
  };
}
