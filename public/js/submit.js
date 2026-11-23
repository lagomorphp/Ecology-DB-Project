// submit.js
// Submit Observation page
// sends the new observation to the server

const form = document.getElementById('obs_form'); // the whole submit form
const msg = document.getElementById('msg'); // the <p id="msg"> where messages are shown
const taxaInput = document.getElementById('taxa_1'); // the "Proposed taxon" text box
// turn on autocomplete for that box; getTaxaId() will later tell us the Taxa_ID of the suggestion the user picked
const getTaxaId = attachTaxaPicker(taxaInput, document.getElementById('taxa_list'));

// runs when the user clicks "Submit Observation"
form.addEventListener('submit', async e => {
  e.preventDefault(); // stop the normal page reload; we send the data with fetch instead
  const d = Object.fromEntries(new FormData(form)); // collect all named inputs into one object (category, latitude, notes, soil_metrics, ...)
  // if it's a biological observation AND they typed a taxon, need the taxon's ID (not just its name)
  if (d.category === 'Biological' && taxaInput.value.trim()) {
    d.taxa_id = getTaxaId(); // look up the ID of the suggestion they chose
    // if there is no ID, they typed something that isn't in the suggestion list, so stop and ask them to pick one
    if (!d.taxa_id) return showMsg(msg, 'Pick a taxon from the suggestion list (or leave it blank).', false);
  }
  try {
    // send everything to the server (POST /api/observations); the server answers with { id: <new observation id> }
    const { id } = await api('/api/observations', { method: 'POST', body: JSON.stringify(d) });
    location.href = 'view_observation.html?id=' + id; // success: jump to the page for the observation we just created
  } catch (err) { showMsg(msg, err.message, false); } // failure: show the server's error (e.g. "Please log in first.") in red
});
