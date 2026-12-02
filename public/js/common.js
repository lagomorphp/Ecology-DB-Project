// common.js - shared js used by every page
// it must be loaded before the page's own script (auth.js, search.js, view.js, etc.)
// because those scripts call functions defined here

// helper function that talks to our Express server's /api routes using fetch
// url = which route to call (like '/api/login'); opts = extra fetch settings (like method and body)
async function api(url, opts = {}) {
  // send the request; always say we are sending JSON, and send the session cookie so the server knows who is logged in
  const res = await fetch(url, { headers: { 'Content-Type': 'application/json' }, credentials: 'same-origin', ...opts });
  let data = null; // will hold the JSON that the server sends back
  try { data = await res.json(); } catch (e) {} // see if response is JSON; if it isn't JSON (or empty), just leave data as null
  // if the server replied with an error status, throw an Error so the caller's catch block can show the message
  if (!res.ok) throw new Error((data && data.error) || res.statusText); // use the server's {error: "..."} message, or the plain status text
  return data; // success: give the parsed JSON back to the caller
}

// changes the nav bar buttons: "Log In" and "Register" become "username" and "Log Out" when someone is signed in
async function initNav() {
  const right = document.querySelector('li.right-side'); // login button has this css class <li class="right-side">, assigning to right
  if (!right) return; // if this page has no nav bar, there is nothing to change
  try {
    const { user } = await api('/api/me'); // ask the server who is logged in (user is null if nobody is)
    if (!user) return; // not logged in, so leave the nav bar as is
    // a1 = the Log In link; a2 = the link in the NEXT <li> (the Register link)
    const a1 = right.querySelector('a'), a2 = right.nextElementSibling.querySelector('a');
    a1.textContent = user.username; a1.href = 'account.html'; // show the username and send the click to the account page
    a2.textContent = 'Log Out'; a2.href = '#'; // turn Register into Log Out (href '#' so it doesn't go anywhere by itself)
    a2.addEventListener('click', async e => { // when Log Out is clicked ->
      e.preventDefault(); // don't follow the '#' link
      await api('/api/logout', { method: 'POST' }); // tell the server to destroy the log in session (any new page opened will be logged out)
      location.href = 'index.html'; // go back to the home page
    });
  } catch (e) {} // if anything goes wrong, just leave the nav bar alone 
}

// autocomplete for taxon text boxes: as the user types, ask the server for matching taxa and fill a <datalist> with them
// input = the text box; datalist = the <datalist> element linked to it
// returns a function that gives the Taxa_ID of whatever suggestion the user picked (or null if they typed something not in the list)
function attachTaxaPicker(input, datalist) {
  const ids = new Map(); // label text -> Taxa_ID
  input.addEventListener('input', async () => {
    const q = input.value.trim();
    if (ids.has(q)) return;   // they just picked a suggestion: don't search again
    if (q.length < 2) return;
    const rows = await api('/api/taxa?q=' + encodeURIComponent(q));
    if (input.value.trim() !== q) return;   // stale response: they kept typing
    datalist.replaceChildren();             // refresh the dropdown only, keep the ID map
    for (const t of rows) {
      const label = t.Common_name ? `${t.Scientific_name} (${t.Common_name})` : t.Scientific_name;
      const opt = document.createElement('option'); opt.value = label;
      datalist.append(opt); ids.set(label, t.Taxa_ID);
    }
  });
  return () => ids.get(input.value.trim()) ?? null;
}

// shows a message in an element: green if ok is true (success), red if false (error)
function showMsg(el, text, ok) { el.textContent = text; el.style.color = ok ? 'green' : 'crimson'; }

// when page has finished loading, update the nav bar (initNav)
document.addEventListener('DOMContentLoaded', initNav);
