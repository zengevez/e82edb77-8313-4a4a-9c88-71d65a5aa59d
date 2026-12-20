const sessionKey = 'portfolio-admin-session-v1';
const salt = 'ace815b2bdf37383ff9583a3acf70c11';
const verifier = '675db0e4e9d1fc514921aa5cc429f39acb183fe3817a80c93868fc4d0fa3f848';
const form = document.querySelector('#login-form');
const error = document.querySelector('#login-error');

async function verify(username, password) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(`${username}\0${password}`), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({
    name: 'PBKDF2', hash: 'SHA-256', iterations: 600000,
    salt: Uint8Array.from(salt.match(/../g), byte => parseInt(byte, 16))
  }, key, 256);
  return Array.from(new Uint8Array(bits), byte => byte.toString(16).padStart(2, '0')).join('') === verifier;
}

function hasSession() {
  try { return sessionStorage.getItem(sessionKey) === 'authenticated'; }
  catch { return false; }
}

function logout() {
  try { sessionStorage.removeItem(sessionKey); }
  finally { location.reload(); }
}

async function openPanel() {
  const {init} = await import('./admin.js');
  document.querySelector('#admin-login').replaceWith(document.querySelector('#admin-panel').content.cloneNode(true));
  try { await init(logout); }
  catch (error) { document.querySelector('#status').textContent = error.message; }
}

form.addEventListener('submit', async event => {
  event.preventDefault();
  const submit = form.querySelector('[type=submit]');
  submit.disabled = true;
  error.textContent = '';
  try {
    if (!await verify(form.elements.username.value, form.elements.password.value)) {
      error.textContent = 'İstifadəçi adı və ya şifrə yanlışdır.';
      form.elements.password.value = '';
      form.elements.password.focus();
      return;
    }
    form.reset();
    try { sessionStorage.setItem(sessionKey, 'authenticated'); } catch {}
    await openPanel();
  } catch {
    error.textContent = 'Giriş mümkün olmadı. Səhifəni yenidən yükləyin.';
  } finally { submit.disabled = false; }
});

if (hasSession()) openPanel().catch(() => {
  error.textContent = 'Panel yüklənmədi. Səhifəni yenidən yükləyin.';
});
