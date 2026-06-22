document.addEventListener('DOMContentLoaded', () => {
    const currentSession = localStorage.getItem('todo_user_session');
    if (currentSession) {
        window.location.href = './pages/app.html';
        return;
    }
});