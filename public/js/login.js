const videoOverlay = document.getElementById('videoOverlay');
const loginForm = document.getElementById('loginForm');
const usernameInput = document.getElementById('username');
const passwordInput = document.getElementById('password');
const errorBox = document.getElementById('loginError');
const loginButton = document.getElementById('loginButton');

usernameInput.value = 'Modtech';
passwordInput.value = 'Tech150';

const hideVideo = () => { if (videoOverlay) videoOverlay.style.display = 'none'; };
setTimeout(hideVideo, 5000);
document.getElementById('loginVideo')?.addEventListener('ended', hideVideo);

loginForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  errorBox.style.display = 'none';
  loginButton.disabled = true;
  loginButton.textContent = 'Signing in...';
  try {
    await ModernTechAPI.request('/api/auth/login', {
      method: 'POST',
      body: { username: usernameInput.value.trim(), password: passwordInput.value }
    });
    window.location.href = 'dashboard.html';
  } catch (error) {
    errorBox.textContent = error.message;
    errorBox.style.display = 'block';
  } finally {
    loginButton.disabled = false;
    loginButton.textContent = 'Login';
  }
});

document.getElementById('forgotLink').addEventListener('click', (event) => {
  event.preventDefault();
  alert('Please contact your HR portal administrator to reset access.');
});
document.getElementById('createAccountLink').addEventListener('click', (event) => {
  event.preventDefault();
  alert('New portal accounts are created by an HR administrator.');
});
