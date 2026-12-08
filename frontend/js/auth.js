(function () {
  const api = window.RentLoop;
  const alertBox = document.getElementById('form-alert');
  const form = document.querySelector('#login-form, #register-form');

  if (api.getToken()) {
    window.location.replace(getReturnPath());
    return;
  }

  function getReturnPath() {
    const returnTo = sessionStorage.getItem('rentloop_return_to');
    sessionStorage.removeItem('rentloop_return_to');
    if (!returnTo) return 'dashboard.html';
    const destination = new URL(returnTo, window.location.origin);
    return destination.origin === window.location.origin && destination.pathname.endsWith('/dashboard.html')
      ? `${destination.pathname}${destination.search}${destination.hash}`
      : 'dashboard.html';
  }

  function showMessage(message, success) {
    alertBox.textContent = message;
    alertBox.classList.toggle('success', Boolean(success));
    alertBox.hidden = false;
  }

  document.querySelectorAll('.password-toggle').forEach((button) => {
    button.addEventListener('click', () => {
      const input = button.parentElement.querySelector('input');
      input.type = input.type === 'password' ? 'text' : 'password';
      button.setAttribute('aria-label', input.type === 'password' ? 'Show password' : 'Hide password');
    });
  });

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    alertBox.hidden = true;
    if (!form.reportValidity()) return;

    const data = Object.fromEntries(new FormData(form).entries());
    if (data.confirmPassword && data.password !== data.confirmPassword) {
      showMessage('Your passwords do not match.');
      return;
    }

    const submit = form.querySelector('[type="submit"]');
    const originalText = submit.innerHTML;
    submit.disabled = true;
    submit.textContent = 'One moment...';
    try {
      const endpoint = form.id === 'login-form' ? '/auth/login' : '/auth/register';
      delete data.confirmPassword;
      const result = await api.request(endpoint, { method: 'POST', body: JSON.stringify(data) });
      api.saveSession(result);
      window.location.assign(getReturnPath());
    } catch (error) {
      showMessage(error.message);
      submit.disabled = false;
      submit.innerHTML = originalText;
    }
  });
})();
