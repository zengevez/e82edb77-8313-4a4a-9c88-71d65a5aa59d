export const contactFieldTypes = [
  ['text','Qısa mətn'], ['email','E-poçt'], ['tel','Telefon'], ['number','Rəqəm'],
  ['url','Vebsayt ünvanı'], ['date','Tarix'], ['textarea','Uzun mətn'], ['select','Seçim siyahısı']
];

export function defaultContactForm() {
  return {
    enabled: true, recipient: '', subject: 'Portfoliodan yeni mesaj',
    button: 'Mesaj göndər', success: 'Mesajınız göndərildi. Tezliklə sizinlə əlaqə saxlayacağam.',
    fields: [
      {id: 'name', label: 'Ad və soyad', type: 'text', placeholder: 'Adınız və soyadınız', required: true, full: false},
      {id: 'email', label: 'E-poçt', type: 'email', placeholder: 'ad@numune.az', required: true, full: false},
      {id: 'message', label: 'Mesajınız', type: 'textarea', placeholder: 'Nə barədə danışmaq istərdiniz?', required: true, full: true}
    ]
  };
}

export function contactFormFor(page) {
  return page.contactForm ?? (page.id === 'contact' ? defaultContactForm() : null);
}

const escape = value => String(value ?? '').replace(/[&<>"']/g, character => ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'})[character]);
const emailPattern = /^[\w.!#$%&'*+\-/=?^`{|}~]+@[\w.-]+\.[a-z]{2,}$/i;
export const validRecipient = value => typeof value === 'string' && emailPattern.test(value.trim());
const types = new Set(contactFieldTypes.map(([type]) => type));

function fieldNames(fields) {
  const used = new Set();
  return fields.map((field,index) => {
    const label = String(field.label || '').trim().replace(/^_+/, '') || `Sahə ${index+1}`;
    const base = field.type === 'email' && !used.has('email') ? 'email' : label;
    let name = base;
    let suffix = 2;
    while (used.has(name) || (name === 'email' && field.type !== 'email')) name = `${base} (${suffix++})`;
    used.add(name);
    return name;
  });
}

function formFields(fields) {
  const names = fieldNames(fields);
  return fields.map((field,index) => {
    const type = types.has(field.type) ? field.type : 'text';
    const label = escape(field.label || `Sahə ${index+1}`);
    const attributes = `name="${escape(names[index])}" ${field.required ? 'required' : ''}`;
    const placeholder = `placeholder="${escape(field.placeholder)}"`;
    let control;
    if (type === 'textarea') control = `<textarea ${attributes} ${placeholder} rows="5"></textarea>`;
    else if (type === 'select') {
      const options = String(field.options || '').split('\n').map(option => option.trim()).filter(Boolean);
      control = `<select ${attributes}><option value="">${escape(field.placeholder || 'Seçin')}</option>${options.map(option=>`<option value="${escape(option)}">${escape(option)}</option>`).join('')}</select>`;
    } else control = `<input type="${type}" ${attributes} ${placeholder}${type === 'email' ? ' autocomplete="email"' : type === 'tel' ? ' autocomplete="tel"' : ''}>`;
    return `<label class="${field.full || type === 'textarea' ? 'contact-field-full' : ''}"><span>${label}${field.required ? ' <span class="required-mark" aria-hidden="true">*</span>' : ''}</span>${control}</label>`;
  }).join('');
}

export function contactMarkup(settings, preview = false) {
  const fields = Array.isArray(settings.fields) ? settings.fields : [];
  const recipient = String(settings.recipient || '').trim();
  const configured = validRecipient(recipient) && fields.length > 0;
  const disabled = !preview && !configured;
  return `<form class="contact-form" method="post" data-contact-form ${configured ? `action="https://formsubmit.co/${encodeURIComponent(recipient)}"` : ''}>
    <input type="hidden" name="_subject" value="${escape(settings.subject || 'Portfoliodan yeni mesaj')}">
    <input type="hidden" name="_template" value="table">
    <input type="hidden" name="_captcha" value="false">
    <input class="contact-honeypot" type="text" name="_honey" tabindex="-1" autocomplete="off" aria-hidden="true">
    <div class="contact-fields">${formFields(fields)}</div>
    <button class="button primary contact-submit" type="submit" ${disabled ? 'disabled' : ''}>${escape(settings.button || 'Mesaj göndər')} <span aria-hidden="true">↗</span></button>
    <p class="contact-form-status ${disabled ? 'is-error' : ''}" data-form-status role="status" aria-live="polite">${preview ? 'Önizləmə rejimi' : disabled ? 'Əlaqə forması hələ aktivləşdirilməyib.' : ''}</p>
  </form>`;
}

export function bindContactForm(root, settings, preview) {
  const form = root.querySelector('[data-contact-form]');
  if (!form) return;
  const status = form.querySelector('[data-form-status]');
  const submit = form.querySelector('[type=submit]');
  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (preview) {status.textContent = 'Önizləmə: məlumat göndərilmir.'; return;}
    if (!validRecipient(settings.recipient) || submit.disabled || form.elements._honey.value) return;
    submit.disabled = true;
    const label = submit.textContent;
    submit.textContent = 'Göndərilir…';
    status.className = 'contact-form-status';
    status.textContent = '';
    try {
      const payload = Object.fromEntries(new FormData(form));
      payload._url = location.href;
      const response = await fetch(`https://formsubmit.co/ajax/${encodeURIComponent(settings.recipient.trim())}`, {
        method: 'POST', headers: {'Content-Type':'application/json', Accept:'application/json'}, body: JSON.stringify(payload)
      });
      const result = await response.json();
      if (!response.ok || ![true,'true'].includes(result.success)) throw new Error('FormSubmit rejected the submission');
      form.reset();
      status.classList.add('is-success');
      status.textContent = settings.success || 'Mesajınız göndərildi.';
    } catch {
      status.classList.add('is-error');
      status.textContent = 'Mesaj göndərilə bilmədi. Bir qədər sonra yenidən cəhd edin.';
    } finally {
      submit.disabled = false;
      submit.textContent = label;
    }
  });
}
