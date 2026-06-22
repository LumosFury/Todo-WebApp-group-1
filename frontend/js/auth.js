// ./frontend/js/auth.js

document.addEventListener('DOMContentLoaded', () => {
    const loginForm = document.getElementById('loginForm');
    const signupForm = document.getElementById('signupForm');

    function saveSession(user) {
        const existing = JSON.parse(localStorage.getItem('todo_user_session') || '{}');
        localStorage.setItem('todo_user_session', JSON.stringify({ ...user, token: existing.token }));
    }

    function isNetworkError(err) {
        return err.message === 'Failed to fetch' || err.message.includes('Failed to fetch') || err.message.includes('NetworkError') || err.message.includes('network');
    }

    // === LOGIN VIEW ENGINE FLOW ===
    if (loginForm) {
        loginForm.addEventListener('submit', async (e) => {
            e.preventDefault();

            const emailField = document.getElementById('email');
            const passwordField = document.getElementById('password');

            const email = emailField ? emailField.value.trim() : '';
            const password = passwordField ? passwordField.value : '';

            if (!email || !password) {
                if (window.showToast) window.showToast('Please fill in all fields.', 'error');
                return;
            }

            try {
                if (typeof TodoAPI === 'undefined') {
                    throw new Error("api.js failed to initialize.");
                }
                const data = await TodoAPI.login(email, password);
                saveSession(data.user);
                if (window.showToast) window.showToast('Signed in successfully!', 'success');
                setTimeout(() => window.location.href = './app.html', 500);
            } catch (err) {
                console.error("Login error:", err.message);
                if (isNetworkError(err)) {
                    if (window.showToast) window.showToast('Cannot reach the server. Make sure the backend is running (`cd backend && npm run dev`)', 'error');
                } else {
                    if (window.showToast) window.showToast(err.message, 'error');
                }
            }
        });
    }

    // === SIGNUP VIEW ENGINE FLOW ===
    if (signupForm) {
        signupForm.addEventListener('submit', async (e) => {
            e.preventDefault();

            const nameField = document.getElementById('name');
            const emailField = document.getElementById('email');
            const passwordField = document.getElementById('password');

            const name = nameField ? nameField.value.trim() : '';
            const email = emailField ? emailField.value.trim() : '';
            const password = passwordField ? passwordField.value : '';

            if (!name || !email || !password) {
                if (window.showToast) window.showToast('Please fill in all fields.', 'error');
                return;
            }

            try {
                if (typeof TodoAPI === 'undefined') {
                    throw new Error("api.js failed to initialize.");
                }
                const data = await TodoAPI.signUp(name, email, password);
                saveSession(data.user);
                if (window.showToast) window.showToast('Account created successfully!', 'success');
                setTimeout(() => window.location.href = './app.html', 500);
            } catch (err) {
                console.error("Signup error:", err.message);
                if (isNetworkError(err)) {
                    if (window.showToast) window.showToast('Cannot reach the server. Make sure the backend is running (`cd backend && npm run dev`)', 'error');
                } else {
                    if (window.showToast) window.showToast(err.message, 'error');
                }
            }
        });
    }
});

window.logoutUser = function() {
    localStorage.removeItem('todo_user_session');
    window.location.href = '../index.html';
};