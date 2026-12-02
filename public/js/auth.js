// auth.js
// handles both the login page and the register page (same form id)
// the form's data-mode attribute ("login" or "register") tells us which page we are on

const form = document.getElementById('auth_form'); // the <form id="auth_form"> on the page
const msg = document.getElementById('msg'); // the <p id="msg"> where error messages are shown

// runs when the user clicks the submit button/presses enter
form.addEventListener('submit', async e => {
  e.preventDefault(); 
  const d = Object.fromEntries(new FormData(form)); // collect every input that has a name="..." into one object, like {username: '...', password: '...'}
  const isRegister = form.dataset.mode === 'register'; // isRegister = true if this is the register page, false if it's the login page
  // on the register page itself, check that both password boxes match before messing with the server
  if (isRegister && d.password !== d.confirm_password) return showMsg(msg, 'Passwords do not match.', false);
  try {
    // send the data to /api/register or /api/login (POST) as JSON
    await api(isRegister ? '/api/register' : '/api/login', { method: 'POST', body: JSON.stringify(d) });
    location.href = 'index.html'; // success: the server logged user in, so go to the home page
  } catch (err) { showMsg(msg, err.message, false); } // failure: show the server's error message in red 
});
