
const loginForm = document.getElementById("loginForm");

loginForm.addEventListener("submit", async (e) => {
    e.preventDefault();

    const identifier = document.getElementById("email").value.trim();
    const password = document.getElementById("password").value;

    try {
        const response = await fetch("/api/auth/login", {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                identifier,
                password
            })
        });

        const data = await response.json();

        if (!response.ok) {
            alert(data.message);
            return;
        }

        // Save JWT token
        localStorage.setItem("token", data.token);

        // Save logged-in user details
        localStorage.setItem("user", JSON.stringify(data.user));

        alert("Login successful!");

        // Redirect to chat page
        window.location.href = "chat.html";

    } catch (error) {
        console.error("Login Error:", error);
        alert("Unable to connect to server. Please try again.");
    }
});
