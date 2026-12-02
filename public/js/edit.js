// edit.js 
// edit existing observation

const id = new URLSearchParams(location.search).get('id'); // read the observation id from the URL
const $ = x => document.getElementById(x); // shortcut for document.getElementById
const form = $('edit_form'); // the edit form
const msg = $('msg'); // the <p id="msg"> where messages are shown
let origTime = '00:00:00'; // the observation's original time of day (not date)

// turns a stored metrics value (a JSON object like {"pH": 6.8, "salinity": 0.2}) back into the easy "name: value" lines users type
function metricsToText(v) {
  if (!v) return ''; // no metrics stored for this box, so leave it empty
  try { if (typeof v === 'string') v = JSON.parse(v); } catch (e) { return v; } // if it came back as text, turn it into an object first (if that fails, just show the raw text)
  return Object.entries(v).map(([k, val]) => `${k}: ${val}`).join('\n'); // one "name: value" line per metric
}

// loads the observation, checks the user may edit it, and fills in the form
async function load() {
  let data; // will hold { observation, votes, consensus } from the server
  try { data = await api('/api/observations/' + encodeURIComponent(id)); } // ask the server for this observation
  catch (e) { form.hidden = true; return showMsg(msg, e.message, false); } // couldn't load it (e.g. "Observation not found.") -> hide the form and show why
  const o = data.observation; // the observation's details
  let me = null; // the logged in user, or null
  try { me = (await api('/api/me')).user; } catch (e) {} // ask the server who is logged in
  // only the owner or an Administrator may edit (the server checks this again when saving)
  if (!me || !(me.id === o.User_ID || me.role === 'Administrator')) {
    form.hidden = true; // hide the form so nothing can be typed
    return showMsg(msg, me ? 'You can only edit your own observations.' : 'Please log in to edit an observation.', false); // explain why
  }
  $('obs_title').textContent = `Observation #${o.Observation_ID} (${o.Category})`; // show which observation is being edited
  $('photo_url').value = o.Photo_URL || ''; // fill in each box with the current value (blank if null)
  $('latitude').value = o.Latitude;
  $('longitude').value = o.Longitude;
  $('obs_date').value = o.Date.slice(0, 10); 
  origTime = o.Date.slice(11) || '00:00:00'; // keep the original time of day 
  if (o.Category === 'Biological') {
    $('bio_section').hidden = false; // show the notes section
    $('notes').value = o.Notes || ''; // fill in the notes
  } else {
    $('env_section').hidden = false; // show the metrics section
    $('soil').value = metricsToText(o.Soil_metrics); // fill in each metrics box as "name: value" lines
    $('water').value = metricsToText(o.Water_metrics);
    $('atmos').value = metricsToText(o.Atmospheric_metrics);
    $('rain').value = metricsToText(o.Rain_gauge_metrics);
  }
  $('cancel_link').href = 'view_observation.html?id=' + encodeURIComponent(id); // Cancel goes back to the view page
}

// runs when the user clicks "Save Changes"
form.addEventListener('submit', async e => {
  e.preventDefault(); // stop the normal page reload
  const d = Object.fromEntries(new FormData(form)); // collect all named inputs into one object
  d.obs_date = d.obs_date + ' ' + origTime; // add the original time of day back onto the date 
  try {
    // send the changes to the server (PUT /api/observations/<id>)
    await api('/api/observations/' + encodeURIComponent(id), { method: 'PUT', body: JSON.stringify(d) });
    location.href = 'view_observation.html?id=' + encodeURIComponent(id); // success: go back to the view page to see the changes
  } catch (err) { showMsg(msg, err.message, false); } // failure: show the server's error (e.g. a metric that can't be read) in red
});
load(); // when the page first opens, load the observation
