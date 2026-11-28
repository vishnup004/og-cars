
document.addEventListener("DOMContentLoaded", () => {
    const form = document.getElementById("forgotForm");
    const emailInput = document.getElementById("email");
    const recoveryBtn = document.getElementById("recoveryBtn");

    if (!form) return;

    const showFeedback = (message, type) => {
        const fallback = type === "success"
            ? "Recovery code sent. Check your email."
            : "Unable to process your request. Please try again.";
        const text = typeof message === "string" && message.trim()
            ? message.trim()
            : fallback;
        window.showToast(text, type);
    };

    // Handle forgot-password form submission
    form.addEventListener("submit", async (event) => {
        event.preventDefault();

        const email = emailInput.value.trim();

        // Basic frontend validation
        if (!email) {
            window.showToast("Please enter your email address.", "error");
            emailInput.focus();
            return;
        }

        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
            window.showToast("Please enter a valid email address.", "error");
            emailInput.focus();
            return;
        }

        try {
            recoveryBtn.disabled = true;
            recoveryBtn.textContent = "Sending...";

            const response = await fetch(form.action, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    "Accept": "application/json"
                },
                body: JSON.stringify({ email })
            });

            if (response.redirected) {
                const destination = new URL(response.url, window.location.href);
                if (
                    destination.origin === window.location.origin &&
                    destination.pathname === "/forgetPassOtp"
                ) {
                    showFeedback(
                        "Recovery code sent. Enter the code we emailed you.",
                        "success"
                    );
                    setTimeout(() => {
                        window.location.href = destination.href;
                    }, 1200);
                    return;
                }
            }

            const contentType = response.headers.get("content-type") || "";
            if (!contentType.toLowerCase().includes("application/json")) {
                throw new Error("Unexpected response from forgot-password request.");
            }

            const data = await response.json();

            if (!response.ok || !data.success) {
                showFeedback(
                    data.message || "Unable to process your request.",
                    "error"
                );
                return;
            }

            showFeedback(data.message, "success");

            // Navigate to OTP page after successful submission
            setTimeout(() => {
                window.location.href = data.redirectUrl || "/forgetPassOtp";
            }, 1000);

        } catch (error) {
            console.error("Forgot password error:", error);

            showFeedback(
                "Something went wrong. Please try again.",
                "error"
            );
        } finally {
            recoveryBtn.disabled = false;
            recoveryBtn.textContent = "Send Recovery Code";
        }
    });
});
