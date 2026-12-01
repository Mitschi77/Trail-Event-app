(function () {
  'use strict';

  function initialiseOpenRegistration() {
    const form = document.getElementById('cloudAuthForm');
    const email = document.getElementById('cloudEmail');
    const password = document.getElementById('cloudPassword');
    const signupButton = document.getElementById('cloudSignup');
    const loginButton = document.getElementById('cloudLoginButton');
    const status = document.getElementById('cloudStatus');

    if (!form || !email || !password || !signupButton || form.dataset.openRegistrationReady === 'true') return;
    form.dataset.openRegistrationReady = 'true';

    const confirmation = document.createElement('input');
    confirmation.id = 'cloudPasswordConfirm';
    confirmation.type = 'password';
    confirmation.autocomplete = 'new-password';
    confirmation.placeholder = 'Passwort wiederholen';
    confirmation.setAttribute('aria-label', 'Passwort wiederholen');
    confirmation.hidden = true;
    confirmation.required = false;
    confirmation.minLength = 8;
    password.insertAdjacentElement('afterend', confirmation);

    const hint = document.createElement('p');
    hint.className = 'app-menu-hint';
    hint.id = 'cloudSignupHint';
    hint.textContent = 'Nach der Registrierung erhältst du einen Bestätigungslink per E-Mail. Deine persönlichen Laufdaten bleiben deinem Konto zugeordnet.';
    hint.hidden = true;
    confirmation.insertAdjacentElement('afterend', hint);

    const cancelButton = document.createElement('button');
    cancelButton.type = 'button';
    cancelButton.className = 'secondary';
    cancelButton.id = 'cloudSignupCancel';
    cancelButton.textContent = 'Abbrechen';
    cancelButton.hidden = true;
    signupButton.insertAdjacentElement('afterend', cancelButton);

    const originalSignupClick = window.plannerSignupClick;
    let registrationMode = false;

    function resetRegistrationMode() {
      registrationMode = false;
      confirmation.value = '';
      confirmation.required = false;
      confirmation.hidden = true;
      hint.hidden = true;
      cancelButton.hidden = true;
      signupButton.textContent = 'Konto erstellen';
      password.autocomplete = 'current-password';
      password.minLength = 8;
      if (loginButton) loginButton.hidden = false;
    }

    function enterRegistrationMode() {
      registrationMode = true;
      confirmation.hidden = false;
      confirmation.required = true;
      hint.hidden = false;
      cancelButton.hidden = false;
      signupButton.textContent = 'Registrierung abschließen';
      password.autocomplete = 'new-password';
      password.minLength = 8;
      if (loginButton) loginButton.hidden = true;
      confirmation.focus();
      if (status) status.textContent = 'Bitte wiederhole dein Passwort und schließe die Registrierung ab.';
    }

    window.plannerSignupClick = async function () {
      if (!registrationMode) {
        enterRegistrationMode();
        return;
      }

      const emailValue = email.value.trim();
      const passwordValue = password.value;
      if (!emailValue || !email.checkValidity() || !passwordValue || passwordValue.length < 8) {
        if (status) status.textContent = 'Bitte gib eine gültige E-Mail-Adresse und ein Passwort mit mindestens 8 Zeichen ein.';
        return;
      }
      if (passwordValue !== confirmation.value) {
        if (status) status.textContent = 'Die beiden Passwörter stimmen nicht überein.';
        confirmation.focus();
        return;
      }
      if (typeof originalSignupClick !== 'function') {
        if (status) status.textContent = 'Registrierung ist gerade nicht verfügbar. Bitte lade die App neu.';
        return;
      }

      signupButton.disabled = true;
      try {
        await originalSignupClick();
        const resultMessage = status?.textContent || '';
        if (resultMessage.includes('Registrierung gestartet') || resultMessage.includes('Anmeldung erfolgreich')) {
          resetRegistrationMode();
        }
      } finally {
        signupButton.disabled = false;
      }
    };

    form.addEventListener('submit', event => {
      if (!registrationMode) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      window.plannerSignupClick();
    }, true);

    cancelButton.addEventListener('click', resetRegistrationMode);
    if (loginButton) loginButton.addEventListener('click', resetRegistrationMode, true);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initialiseOpenRegistration, { once: true });
  } else {
    initialiseOpenRegistration();
  }
})();
