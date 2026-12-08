(function () {
  const api = window.RentLoop;
  const alertBox = document.getElementById('form-alert');
  const forgotForm = document.getElementById('forgot-password-form');
  const resetForm = document.getElementById('reset-password-form');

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

  if (forgotForm) {
    forgotForm.addEventListener('submit', async (event) => {
      event.preventDefault();
      alertBox.hidden = true;
      if (!forgotForm.reportValidity()) return;

      const submit = forgotForm.querySelector('[type="submit"]');
      const originalText = submit.innerHTML;
      submit.disabled = true;
      submit.textContent = 'Sending...';
      try {
        const result = await api.request('/auth/forgot-password', {
          method: 'POST',
          body: JSON.stringify({ email: forgotForm.elements.email.value.trim() })
        });
        showMessage(result.message, true);
        forgotForm.reset();
      } catch (error) {
        showMessage(error.message, false);
      } finally {
        submit.disabled = false;
        submit.innerHTML = originalText;
      }
    });
  }

  if (resetForm) {
    const token = new URLSearchParams(window.location.search).get('token') || '';
    if (!/^[a-f\d]{64}$/i.test(token)) {
      showMessage('This password reset link is invalid or has expired. Request a new link to continue.', false);
      resetForm.hidden = true;
      return;
    }

    resetForm.addEventListener('submit', async (event) => {
      event.preventDefault();
      alertBox.hidden = true;
      if (!resetForm.reportValidity()) return;
      if (resetForm.elements.newPassword.value !== resetForm.elements.confirmPassword.value) {
        showMessage('Your passwords do not match.', false);
        return;
      }

      const submit = document.getElementById('reset-submit');
      const originalText = submit.innerHTML;
      submit.disabled = true;
      submit.textContent = 'Updating...';
      try {
        const result = await api.request('/auth/reset-password', {
          method: 'POST',
          body: JSON.stringify({
            token,
            newPassword: resetForm.elements.newPassword.value,
            confirmPassword: resetForm.elements.confirmPassword.value
          })
        });
        resetForm.hidden = true;
        document.getElementById('reset-login-link').hidden = false;
        window.history.replaceState(null, '', 'reset-password.html');
        showMessage(result.message, true);
      } catch (error) {
        showMessage(error.message, false);
        submit.disabled = false;
        submit.innerHTML = originalText;
      }
    });
  }
})();
