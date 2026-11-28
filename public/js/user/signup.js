const form = document.getElementById('signupForm');
const nameField = document.getElementById('nameField');
const emailField = document.getElementById('emailField');
const passwordField = document.getElementById('passwordField');
const confirmField = document.getElementById('confirmField');

const nameInput = document.getElementById('fullname');
const emailInput = document.getElementById('email');
const passwordInput = document.getElementById('password');
const confirmInput = document.getElementById('confirmPassword');
const referralField = document.getElementById('referralField');
const referralInput = document.getElementById('referralCode');
const authStatus = document.getElementById('authStatus');
const signupBtn = document.getElementById('signupBtn');

const EYE_OPEN =
  '<path d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7-11-7-11-7z"></path><circle cx="12" cy="12" r="3"></circle>';
const EYE_CLOSED =
  '<path d="M17.94 17.94A10.94 10.94 0 0 1 12 19c-7 0-11-7-11-7a21.8 21.8 0 0 1 5.06-6.06M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 7 11 7a21.8 21.8 0 0 1-4 5.19M14.12 14.12a3 3 0 1 1-4.24-4.24"></path><line x1="1" y1="1" x2="23" y2="23"></line>';

document.querySelectorAll('.toggle-pass').forEach(btn => {
  let eyeIcon = btn.classList.contains('eye-icon') ? btn : btn.querySelector('.eye-icon');
  if (eyeIcon && eyeIcon.tagName.toLowerCase() !== 'svg') {
    eyeIcon = eyeIcon.querySelector('svg') || eyeIcon;
  }
  if (!eyeIcon) eyeIcon = btn.querySelector('svg');

  const targetId = btn.getAttribute('data-target');
  const targetInput = document.getElementById(targetId);
  if (!targetInput || !eyeIcon) return;

  eyeIcon.dataset.state = 'hidden';
  eyeIcon.innerHTML = EYE_CLOSED;

  btn.addEventListener('click', () => {
    const willShow = targetInput.type === 'password';

    targetInput.type = willShow ? 'text' : 'password';
    eyeIcon.dataset.state = willShow ? 'visible' : 'hidden';
    eyeIcon.innerHTML = willShow ? EYE_OPEN : EYE_CLOSED;
    btn.setAttribute('aria-label', willShow ? 'Hide password' : 'Show password');
    btn.setAttribute('aria-pressed', String(willShow));
  });
});

function clearError(fieldEl) {
  fieldEl.classList.remove('has-error');
}

function setError(fieldEl, message) {
  fieldEl.classList.add('has-error');
  if (message) {
    const msgEl = fieldEl.querySelector('.error-msg');
    if (msgEl) msgEl.textContent = message;
  }
}

nameInput.addEventListener('input', () => clearError(nameField));
emailInput.addEventListener('input', () => clearError(emailField));
passwordInput.addEventListener('input', () => clearError(passwordField));
confirmInput.addEventListener('input', () => clearError(confirmField));
referralInput?.addEventListener('input', () => {
  referralInput.value = referralInput.value.toUpperCase().replace(/\s/g, '');
  clearError(referralField);
});

const referralFromUrl = new URLSearchParams(window.location.search).get('ref');
if (referralFromUrl && referralInput) {
  referralInput.value = referralFromUrl.trim().toUpperCase();
}

// --- Validation ---
function validateUsername(value){
  const v = value.trim();
  if (!v) return 'Please enter your email';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) return 'Please enter a valid email address';
  return null;
}

function validatePassword(value){
  if (!value.trim()) return 'Please enter your password';
  if (value.length < 8) return 'Password must be at least 8 characters';
  if (value.length > 64) return 'Password must be less than 64 characters';
  if (!/[a-z]/.test(value)) return 'Password must include a lowercase letter';
  if (!/[A-Z]/.test(value)) return 'Password must include an uppercase letter';
  if (!/[0-9]/.test(value)) return 'Password must include a number';
  if (!/[^A-Za-z0-9]/.test(value)) return 'Password must include a special character';
  if (/\s/.test(value)) return 'Password must not contain spaces';
  return null;
}

function validateReferralCode(value){
  const code = value.trim();
  if (!code) return null;
  return /^OG[A-Z0-9]{8}$/.test(code)
    ? null
    : 'Enter a valid OG referral code.';
}

function validateForm() {
  let valid = true;

  if (!nameInput.value.trim()) {
    setError(nameField, 'Please enter your full name.');
    valid = false;
  } else {
    clearError(nameField);
  }

  const usernameError = validateUsername(emailInput.value);
  if (usernameError) {
    setError(emailField, usernameError);
    valid = false;
  } else {
    clearError(emailField);
  }

  const passwordError = validatePassword(passwordInput.value);
  if (passwordError) {
    setError(passwordField, passwordError);
    valid = false;
  } else {
    clearError(passwordField);
  }

  if (!confirmInput.value.trim() || confirmInput.value !== passwordInput.value) {
    setError(confirmField, 'Passwords do not match.');
    valid = false;
  } else {
    clearError(confirmField);
  }

  const referralError = validateReferralCode(referralInput?.value || '');
  if (referralError) {
    setError(referralField, referralError);
    valid = false;
  } else {
    clearError(referralField);
  }

  return valid;
}

function showStatus(message, type = 'error') {
  authStatus.textContent = message;
  authStatus.className = `auth-status ${type}`;
}

// Synchronous check — required so e.preventDefault() can run in the same
// tick as the submit event and actually stop the native POST to /signup.
form.addEventListener('submit', (e) => {
  if (!validateForm()) {
    e.preventDefault();
    showStatus('Please fix the highlighted fields.', 'error');
    return;
  }

  showStatus('', '');
  signupBtn.disabled = true;
  signupBtn.textContent = 'Creating account...';
  // Validation passed and nothing was prevented — browser proceeds
  // with the native POST to /signup.
});

function handleGoogleLogin() {
  window.location.href = "/auth/google";
}

function handleFacebookLogin() {
  alert('Continue with Facebook clicked (hook up your OAuth flow here)');
}

function handleClose() {
  console.log('Close clicked');
}