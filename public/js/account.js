const form = document.getElementById('password_form');
const msg = document.getElementById('msg');

(async () => {
  try {
    const { user } = await api('/api/me');
    if (!user) location.href = 'login.html';
  } catch (e) { location.href = 'login.html'; }
})();

form.addEventListener('submit', async e => {
  e.preventDefault();
  const d = Object.fromEntries(new FormData(form));
  if (d.new_password !== d.confirm_password) return showMsg(msg, 'New passwords do not match.', false);
  try {
    await api('/api/change-password', {
      method: 'POST',
      body: JSON.stringify({ current_password: d.current_password, new_password: d.new_password })
    });
    form.reset();
    showMsg(msg, 'Password changed successfully.', true);
  } catch (err) { showMsg(msg, err.message, false); }
});

