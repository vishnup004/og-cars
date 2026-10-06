const form = document.getElementById('otpForm');
const otpField = document.getElementById('otpField');
const otpBoxes = Array.from(document.querySelectorAll('.otp-box'));
const timerText = document.getElementById('timerText');
const timerValue = document.getElementById('timerValue');
const authStatus = document.getElementById('authStatus');
const verifyBtn = document.getElementById('verifyBtn');
const resendLink = document.getElementById('resendLin');

const RESEND_COOLDOWN_SECONDS = 30;
const OTP_EXPIRY_SECONDS = 5 * 60; // 5 minutes, keep in sync with server-side OTP TTL

let resendTimer = null;
let otpExpiryTimer = null;

function formatTime(totalSeconds) {
  const m = Math.floor(totalSeconds / 60).toString().padStart(2, '0');
  const s = Math.floor(totalSeconds % 60).toString().padStart(2, '0');
  return `${m}:${s}`;
}

// Countdown for how long the OTP itself stays valid. Purely a UI cue —
// the server remains the source of truth for actual OTP expiry.
function startOtpExpiryCountdown(seconds) {
  let remaining = seconds;
  timerText.classList.remove('expiring');
  timerValue.textContent = formatTime(remaining);
  otpBoxes.forEach((box) => { box.disabled = false; });

  clearInterval(otpExpiryTimer);
  otpExpiryTimer = setInterval(() => {
    remaining -= 1;

    if (remaining <= 0) {
      clearInterval(otpExpiryTimer);
      timerValue.textContent = '00:00';
      timerText.textContent = 'Code expired — request a new one';
      timerText.classList.add('expiring');
      otpBoxes.forEach((box) => { box.disabled = true; });
      return;
    }

    timerValue.textContent = formatTime(remaining);
    if (remaining <= 30) {
      timerText.classList.add('expiring');
    }
  }, 1000);
}

// Cooldown purely on the resend link's clickability/label. Does not touch
// form submission — the link submits the form natively when clicked and
// not disabled.
function startResendCooldown(seconds) {
  let remaining = seconds;
  resendLink.classList.add('is-disabled');
  resendLink.setAttribute('aria-disabled', 'true');
  resendLink.textContent = `Resend code (${remaining}s)`;

  clearInterval(resendTimer);
  resendTimer = setInterval(() => {
    remaining -= 1;
    if (remaining <= 0) {
      clearInterval(resendTimer);
      resendLink.classList.remove('is-disabled');
      resendLink.removeAttribute('aria-disabled');
      resendLink.textContent = 'Resend code';
    } else {
      resendLink.textContent = `Resend code (${remaining}s)`;
    }
  }, 1000);
}

function clearError() {
  otpField.classList.remove('has-error');
}

function setError() {
  otpField.classList.add('has-error');
}

function getOtpValue() {
  return otpBoxes.map((box) => box.value.trim()).join('');
}

function isOtpComplete() {
  return /^\d{6}$/.test(getOtpValue());
}

function showStatus(message, type = 'error') {
  authStatus.textContent = message;
  authStatus.className = `auth-status ${type}`;
}

// Auto-advance / backspace navigation between the 6 boxes. Numeric-only,
// single character each. Does not touch form submission behavior.
otpBoxes.forEach((box, index) => {
  box.addEventListener('input', () => {
    box.value = box.value.replace(/[^0-9]/g, '').slice(0, 1);
    clearError();

    if (box.value && index < otpBoxes.length - 1) {
      otpBoxes[index + 1].focus();
    }
  });

  box.addEventListener('keydown', (e) => {
    if (e.key === 'Backspace' && !box.value && index > 0) {
      otpBoxes[index - 1].focus();
    }
  });

  // Allows pasting a full 6-digit code into any box and having it spread
  // across all boxes.
  box.addEventListener('paste', (e) => {
    const pasted = (e.clipboardData || window.clipboardData).getData('text').trim();
    if (/^\d{6}$/.test(pasted)) {
      e.preventDefault();
      pasted.split('').forEach((digit, i) => {
        if (otpBoxes[i]) otpBoxes[i].value = digit;
      });
      otpBoxes[otpBoxes.length - 1].focus();
      clearError();
    }
  });
});

// No fetch, no e.preventDefault() on a valid submission: if validation
// passes, the form submits natively to whatever action/method is set on
// <form id="otpForm">. If validation fails, we block only that invalid
// native submit so the browser doesn't send an incomplete payload.
form.addEventListener('submit', (e) => {
  if (!isOtpComplete()) {
    e.preventDefault();
    setError();
    showStatus('Please enter the 6-digit code.', 'error');
    otpBoxes[0].focus();
    return;
  }

  clearError();
  showStatus('', '');
  verifyBtn.disabled = true;
  verifyBtn.textContent = 'Verifying...';
  // Browser takes over from here and performs the real POST/navigation.
});

// Resend link is a real link acting as a form-submit trigger (via
// requestSubmit with a resend flag), so clicking it submits the form
// natively too — no fetch, no preventDefault here on a valid click.
// We only prevent the click while the cooldown is active, since a
// disabled <a> still needs JS to stop navigation during cooldown.
resendLink.addEventListener('click', (e) => {
  if (resendLink.classList.contains('is-disabled')) {
    e.preventDefault();
    return;
  }

  // Mark this as a resend request for the backend to differentiate from
  // the initial send, then submit the form natively.
  let resendFlag = form.querySelector('input[name="resend"]');
  if (!resendFlag) {
    resendFlag = document.createElement('input');
    resendFlag.type = 'hidden';
    resendFlag.name = 'resend';
    form.appendChild(resendFlag);
  }
  resendFlag.value = '1';

  startResendCooldown(RESEND_COOLDOWN_SECONDS);
  startOtpExpiryCountdown(OTP_EXPIRY_SECONDS);
  // Not calling e.preventDefault() here — let it fall through to
  // form.requestSubmit() below, which triggers the native POST.
  e.preventDefault(); // anchor href="#" itself must still be stopped...
  form.requestSubmit(); // ...but we immediately trigger the real native submit ourselves.
});

// Kick off the initial expiry countdown on page load, since this page is
// only rendered after an OTP has already been sent server-side.
startOtpExpiryCountdown(OTP_EXPIRY_SECONDS);