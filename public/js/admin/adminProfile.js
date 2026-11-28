document.addEventListener("DOMContentLoaded", () => {
  const form = document.getElementById("profileForm");
  const nameInput = document.getElementById("adminName");
  const emailInput = document.getElementById("adminEmail");
  const phoneInput = document.getElementById("adminPhone");
  const displayName = document.getElementById("profileDisplayName");
  const displayEmail = document.getElementById("profileDisplayEmail");
  const avatar = document.getElementById("profileAvatar");
  const toast = document.getElementById("profileToast");
  const resetButton = document.getElementById("resetProfile");
  const storageKey = "ogCarsAdminProfile";

  if (!form || !nameInput || !emailInput || !phoneInput || !displayName || !displayEmail || !avatar || !toast || !resetButton) {
    return;
  }

  const defaultProfile = {
    name: nameInput.value,
    email: emailInput.value,
    phone: phoneInput.value,
  };
  let toastTimer;

  function showToast(message, isError) {
    toast.textContent = message;
    toast.classList.toggle("error", Boolean(isError));
    toast.classList.add("show");
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => toast.classList.remove("show"), 2800);
  }

  function updateIdentity() {
    const name = nameInput.value.trim() || defaultProfile.name;
    displayName.textContent = name;
    displayEmail.textContent = emailInput.value.trim() || defaultProfile.email;
    avatar.textContent = name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part.charAt(0).toUpperCase())
      .join("") || "AD";
  }

  function setFields(profile) {
    nameInput.value = profile.name;
    emailInput.value = profile.email;
    phoneInput.value = profile.phone;
    updateIdentity();
  }

  try {
    const savedProfile = window.localStorage.getItem(storageKey);
    if (savedProfile) {
      const profile = JSON.parse(savedProfile);
      if (
        profile &&
        typeof profile.name === "string" &&
        typeof profile.email === "string" &&
        typeof profile.phone === "string"
      ) {
        setFields(profile);
      } else {
        showToast("Saved profile data is invalid. Reset the form to continue.", true);
      }
    }
  } catch (error) {
    showToast("Could not read the saved profile from this browser.", true);
  }

  nameInput.addEventListener("input", updateIdentity);
  emailInput.addEventListener("input", updateIdentity);

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    if (!form.reportValidity()) return;

    const profile = {
      name: nameInput.value.trim(),
      email: emailInput.value.trim(),
      phone: phoneInput.value.trim(),
    };

    try {
      window.localStorage.setItem(storageKey, JSON.stringify(profile));
      setFields(profile);
      showToast("Profile saved in this browser.");
    } catch (error) {
      showToast("Could not save the profile in this browser.", true);
    }
  });

  resetButton.addEventListener("click", () => {
    try {
      window.localStorage.removeItem(storageKey);
      setFields(defaultProfile);
      showToast("Profile reset to the page defaults.");
    } catch (error) {
      showToast("Could not reset the saved profile in this browser.", true);
    }
  });
});