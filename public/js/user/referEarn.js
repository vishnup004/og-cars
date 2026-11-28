/* ==========================================================================
   OG_CARS | Refer & Earn Interactive Controller (Frontend Only)
   ========================================================================== */

document.addEventListener('DOMContentLoaded', () => {

  // 1. Copy Actions (Code & Link)
  initCopyActions();

  // 2. Social Sharing Actions
  initSocialSharing();

  // 3. History Filters & Search
  initHistoryFilters();

  // 4. Quick Direct Invite (Frontend Simulation)
  initInstantInviteForm();

  // 5. FAQ Accordion
  initFaqAccordion();

  // 6. Logout Modal Controller
  initLogoutModal();

});

/* ==========================================================================
   1. COPY ACTIONS
   ========================================================================== */
function initCopyActions() {
  const copyCodeBtn = document.getElementById('copyCodeBtn');
  const refCodeText = document.getElementById('refCodeText');
  const copyLinkBtn = document.getElementById('copyLinkBtn');
  const refLinkInput = document.getElementById('refLinkInput');

  // Copy Referral Code
  if (copyCodeBtn && refCodeText) {
    copyCodeBtn.addEventListener('click', async () => {
      const code = refCodeText.textContent.trim();
      const success = await copyTextToClipboard(code);
      if (success) {
        showCopyFeedback(copyCodeBtn, 'COPIED!');
        if (typeof window.showToast === 'function') {
          window.showToast(`Referral code ${code} copied to clipboard!`, 'success');
        }
      }
    });
  }

  // Copy Invite Link
  if (copyLinkBtn && refLinkInput) {
    copyLinkBtn.addEventListener('click', async () => {
      const link = refLinkInput.value.trim();
      const success = await copyTextToClipboard(link);
      if (success) {
        showCopyFeedback(copyLinkBtn, 'COPIED!');
        if (typeof window.showToast === 'function') {
          window.showToast('Invite link copied to clipboard!', 'success');
        }
      }
    });
  }
}

async function copyTextToClipboard(text) {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch (err) {
    console.warn('Navigator clipboard failed, falling back:', err);
  }

  // Fallback for older browsers or non-https
  try {
    const textArea = document.createElement('textarea');
    textArea.value = text;
    textArea.style.position = 'fixed';
    textArea.style.left = '-999999px';
    textArea.style.top = '-999999px';
    document.body.appendChild(textArea);
    textArea.focus();
    textArea.select();
    const successful = document.execCommand('copy');
    document.body.removeChild(textArea);
    return successful;
  } catch (err) {
    console.error('Fallback copy failed:', err);
    return false;
  }
}

function showCopyFeedback(button, tempLabel) {
  const labelEl = button.querySelector('.copy-label');
  const iconEl = button.querySelector('.copy-icon');
  const originalText = labelEl ? labelEl.textContent : '';
  const originalIcon = iconEl ? iconEl.textContent : '';

  button.classList.add('copied');
  if (labelEl) labelEl.textContent = tempLabel;
  if (iconEl) iconEl.textContent = 'check';

  setTimeout(() => {
    button.classList.remove('copied');
    if (labelEl) labelEl.textContent = originalText;
    if (iconEl) iconEl.textContent = originalIcon;
  }, 2200);
}

/* ==========================================================================
   2. SOCIAL SHARING
   ========================================================================== */
function initSocialSharing() {
  const refCodeText = document.getElementById('refCodeText');
  const refLinkInput = document.getElementById('refLinkInput');

  const code = refCodeText ? refCodeText.textContent.trim() : 'OG-RACER77';
  const link = refLinkInput ? refLinkInput.value.trim() : 'https://ogcars.com/signup?ref=OG-RACER77';

  const shareTitle = 'Join my racing crew on OG_CARS!';
  const shareText = `🏎️ Use my pilot invite code *${code}* on OG_CARS to get 10% OFF your first car, performance gear, or accessory purchase! Sign up here: ${link}`;

  // WhatsApp
  const shareWhatsapp = document.getElementById('shareWhatsapp');
  if (shareWhatsapp) {
    shareWhatsapp.addEventListener('click', () => {
      const waUrl = `https://api.whatsapp.com/send?text=${encodeURIComponent(shareText)}`;
      window.open(waUrl, '_blank', 'noopener,noreferrer');
    });
  }

  // Telegram
  const shareTelegram = document.getElementById('shareTelegram');
  if (shareTelegram) {
    shareTelegram.addEventListener('click', () => {
      const tgUrl = `https://t.me/share/url?url=${encodeURIComponent(link)}&text=${encodeURIComponent(`Join OG_CARS with code ${code} for 10% OFF!`)}`;
      window.open(tgUrl, '_blank', 'noopener,noreferrer');
    });
  }

  // Twitter / X
  const shareTwitter = document.getElementById('shareTwitter');
  if (shareTwitter) {
    shareTwitter.addEventListener('click', () => {
      const twUrl = `https://twitter.com/intent/tweet?text=${encodeURIComponent(shareText)}`;
      window.open(twUrl, '_blank', 'noopener,noreferrer');
    });
  }

  // Email
  const shareEmail = document.getElementById('shareEmail');
  if (shareEmail) {
    shareEmail.addEventListener('click', () => {
      const mailtoUrl = `mailto:?subject=${encodeURIComponent(shareTitle)}&body=${encodeURIComponent(shareText)}`;
      window.location.href = mailtoUrl;
    });
  }

  // Native Web Share API
  const shareNative = document.getElementById('shareNative');
  if (shareNative) {
    shareNative.addEventListener('click', async () => {
      if (navigator.share) {
        try {
          await navigator.share({
            title: shareTitle,
            text: shareText,
            url: link
          });
        } catch (err) {
          if (err.name !== 'AbortError') {
            console.warn('Share error:', err);
          }
        }
      } else {
        // Fallback: copy link and notify
        await copyTextToClipboard(link);
        if (typeof window.showToast === 'function') {
          window.showToast('Invite link copied to clipboard!', 'info');
        } else {
          alert('Invite link copied to clipboard!');
        }
      }
    });
  }
}

/* ==========================================================================
   3. HISTORY FILTERS & SEARCH
   ========================================================================== */
function initHistoryFilters() {
  const tabBtns = document.querySelectorAll('.history-filter-tabs .tab-btn');
  const searchInput = document.getElementById('historySearchInput');
  const tableRows = document.querySelectorAll('#activityTableBody tr');

  let currentFilter = 'all';
  let searchQuery = '';

  function applyFilters() {
    tableRows.forEach(row => {
      const rowStatus = row.getAttribute('data-status') || '';
      const rowText = row.textContent.toLowerCase();

      const matchesFilter = (currentFilter === 'all') || (rowStatus === currentFilter);
      const matchesSearch = !searchQuery || rowText.includes(searchQuery);

      if (matchesFilter && matchesSearch) {
        row.style.display = '';
      } else {
        row.style.display = 'none';
      }
    });
  }

  // Tab click
  tabBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      tabBtns.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      currentFilter = btn.getAttribute('data-filter') || 'all';
      applyFilters();
    });
  });

  // Search input
  if (searchInput) {
    searchInput.addEventListener('input', (e) => {
      searchQuery = e.target.value.trim().toLowerCase();
      applyFilters();
    });
  }
}

/* ==========================================================================
   4. INSTANT INVITE SIMULATION (FRONTEND ONLY)
   ========================================================================== */
function initInstantInviteForm() {
  const form = document.getElementById('quickInviteForm');
  const emailInput = document.getElementById('inviteEmailInput');
  const feedback = document.getElementById('inviteFeedback');
  const submitBtn = document.getElementById('sendInviteBtn');
  const tableBody = document.getElementById('activityTableBody');
  const statsInvitedCount = document.getElementById('statsInvitedCount');

  if (!form || !emailInput) return;

  const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  form.addEventListener('submit', (e) => {
    e.preventDefault();

    const email = emailInput.value.trim();
    if (!email) {
      showFeedback('Please enter an email address.', 'error');
      return;
    }

    if (!EMAIL_REGEX.test(email)) {
      showFeedback('Please enter a valid email address.', 'error');
      return;
    }

    // Button loading state
    const originalBtnText = submitBtn.innerHTML;
    submitBtn.disabled = true;
    submitBtn.innerHTML = '<span class="material-symbols-outlined btn-icon" style="animation: spin 1s infinite linear;">sync</span><span>TRANSMITTING...</span>';

    setTimeout(() => {
      // Create new pilot row
      const namePart = email.split('@')[0];
      const displayName = namePart.charAt(0).toUpperCase() + namePart.slice(1);
      const initials = namePart.slice(0, 2).toUpperCase();
      const maskedEmail = email.replace(/(.{2})(.*)(?=@)/, (gp1, gp2, gp3) => gp2 + '***');

      const todayStr = new Intl.DateTimeFormat('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }).format(new Date());

      const newRow = document.createElement('tr');
      newRow.setAttribute('data-status', 'pending');
      newRow.style.animation = 'fadeInRow 0.4s ease';
      newRow.innerHTML = `
        <td>
          <div class="pilot-cell">
            <div class="pilot-avatar avatar-blue">${initials}</div>
            <div>
              <span class="pilot-name">${displayName} (New)</span>
              <span class="pilot-email">${maskedEmail}</span>
            </div>
          </div>
        </td>
        <td>${todayStr}</td>
        <td><span class="channel-tag tag-email">Direct Comms</span></td>
        <td><span class="status-badge badge-signedup">Invite Sent</span></td>
        <td><span class="reward-tag tag-pending">₹500 PENDING</span></td>
      `;

      if (tableBody) {
        tableBody.insertBefore(newRow, tableBody.firstChild);
      }

      // Update stat count
      if (statsInvitedCount) {
        const currentCount = parseInt(statsInvitedCount.textContent.trim(), 10) || 8;
        statsInvitedCount.textContent = currentCount + 1;
      }

      // Restore button & reset
      submitBtn.disabled = false;
      submitBtn.innerHTML = originalBtnText;
      emailInput.value = '';

      showFeedback(`Squad invitation transmitted to ${email}!`, 'success');

      if (typeof window.showToast === 'function') {
        window.showToast(`Invite successfully sent to ${email}!`, 'success');
      }

      setTimeout(() => {
        if (feedback) feedback.textContent = '';
      }, 4500);

    }, 600);
  });

  function showFeedback(msg, type) {
    if (!feedback) return;
    feedback.textContent = msg;
    feedback.className = `form-feedback ${type}`;
  }
}

/* ==========================================================================
   5. FAQ ACCORDION
   ========================================================================== */
function initFaqAccordion() {
  const faqItems = document.querySelectorAll('.faq-accordion .faq-item');

  faqItems.forEach(item => {
    const questionBtn = item.querySelector('.faq-question');
    if (!questionBtn) return;

    questionBtn.addEventListener('click', () => {
      const isActive = item.classList.contains('active');

      // Close all others
      faqItems.forEach(other => {
        if (other !== item) other.classList.remove('active');
      });

      // Toggle current
      if (isActive) {
        item.classList.remove('active');
      } else {
        item.classList.add('active');
      }
    });
  });
}

/* ==========================================================================
   6. LOGOUT MODAL CONTROLLER
   ========================================================================== */
function initLogoutModal() {
  const logoutBtn = document.getElementById('logoutBtn');
  const logoutModalOverlay = document.getElementById('logoutModalOverlay');
  const logoutModalCloseBtn = document.getElementById('logoutModalCloseBtn');
  const logoutModalCancelBtn = document.getElementById('logoutModalCancelBtn');

  if (!logoutModalOverlay) return;

  function openLogoutModal() {
    logoutModalOverlay.classList.add('show');
    document.body.style.overflow = 'hidden';
  }

  function closeLogoutModal() {
    logoutModalOverlay.classList.remove('show');
    document.body.style.overflow = '';
  }

  if (logoutBtn) {
    logoutBtn.addEventListener('click', (e) => {
      e.preventDefault();
      openLogoutModal();
    });
  }

  if (logoutModalCloseBtn) logoutModalCloseBtn.addEventListener('click', closeLogoutModal);
  if (logoutModalCancelBtn) logoutModalCancelBtn.addEventListener('click', closeLogoutModal);

  logoutModalOverlay.addEventListener('click', (e) => {
    if (e.target === logoutModalOverlay) {
      closeLogoutModal();
    }
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && logoutModalOverlay.classList.contains('show')) {
      closeLogoutModal();
    }
  });
}
