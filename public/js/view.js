// view.js 
// View Observation page
// shows one observation's details, its votes, and lets a logged-in user vote

const id = new URLSearchParams(location.search).get('id'); // read the observation id from the URL (view_observation.html?id=3 -> "3")
const $ = x => document.getElementById(x); // tiny shortcut so $('general') means document.getElementById('general')

// adds one "label | value" row to a table; value can be plain text or an HTML element (like an <img>)
function row(table, label, value) {
  const tr = table.insertRow(), th = document.createElement('th'); // new row, and a header cell for the label
  th.textContent = label; tr.append(th); // put the label text in the header cell
  const td = tr.insertCell(); // the value cell
  if (value instanceof Node) td.append(value); else td.textContent = value ?? ''; // if it's an element, insert it; otherwise show it as text (blank if null)
}

// loads this observation from the server and fills in the page
async function load() {
  let data; // will hold { observation, votes, consensus } from the server
  try { data = await api('/api/observations/' + encodeURIComponent(id)); } // ask the server for this observation
  catch (e) { return showMsg($('load_msg'), e.message, false); } // couldn't load it (likely observation does not exist): show the error and stop
  const o = data.observation; // the observation's main details
  $('general').replaceChildren(); // clear the General Information table (important when load() runs again after a vote)
  row($('general'), 'Observation ID', o.Observation_ID); // one row per detail (observation_ID, category, date...)
  row($('general'), 'Category', o.Category);
  row($('general'), 'Date', o.Date);
  row($('general'), 'Latitude', o.Latitude);
  row($('general'), 'Longitude', o.Longitude);
  row($('general'), 'Submitted by', o.Username);
  // only show the photo row if there is a photo URL
  if (o.Photo_URL) { const img = document.createElement('img'); img.src = o.Photo_URL; img.width = 300; img.alt = 'Observation photo'; row($('general'), 'Photo', img); }
  if (o.Notes) row($('general'), 'Notes', o.Notes); // only show notes if there are any (environmental observations have none)

  // show Edit / Delete only to the observation's owner or an Administrator (the server checks again)
  let me = null;
  try { me = (await api('/api/me')).user; } catch (e) {}
  if (me && (me.id === o.User_ID || me.role === 'Administrator')) {
    $('owner_tools').hidden = false;
    $('edit_link').href = 'edit_observation.html?id=' + encodeURIComponent(id);
  }

  if (o.Category === 'Environmental') { // environmental observation: show its metrics instead of votes
    $('env_only').hidden = false; $('env').replaceChildren(); // reveal the Environmental Metrics section and clear its table
    // loop over the four metric columns: [column name in the data, label to show on the page]
    for (const [k, label] of [['Soil_metrics','Soil'],['Water_metrics','Water'],['Atmospheric_metrics','Atmospheric'],['Rain_gauge_metrics','Rain gauge']])
      if (o[k]) row($('env'), label, JSON.stringify(o[k])); // only show metrics that exist; turn the stored JSON object into text
    return; // environmental observations can't be voted on, so we're done
  }
  $('bio_only').hidden = false; // biological observation: reveal the Community Votes + Cast Your Vote section
  const c = data.consensus; // the current winning taxon (or null if nobody has voted yet)
  // show "Current consensus: Scientific name (Common name), Life stage" - leaving out any parts that don't exist - or "No votes yet."
  $('consensus').textContent = c && c.Scientific_name
    ? `Current consensus: ${c.Scientific_name}${c.Common_name ? ' (' + c.Common_name + ')' : ''}${c.Life_stage ? ', ' + c.Life_stage : ''}` : 'No votes yet.';
  const tb = $('votes').tBodies[0]; tb.replaceChildren(); // get the votes table's <tbody> and clear it
  for (const v of data.votes) { // one row for each proposed taxon, already sorted by most votes first
    const tr = tb.insertRow(); // new row
    tr.insertCell().textContent = v.Common_name ? `${v.Scientific_name} (${v.Common_name})` : v.Scientific_name; // taxon name cell
    tr.insertCell().textContent = v.Votes; // number of votes cell
  }
}

const taxaInput = $('proposed_taxa'); // the "Proposed taxon" box in the vote form
const getTaxaId = attachTaxaPicker(taxaInput, $('taxa_list')); // turn on autocomplete for it (getTaxaId() gives the chosen taxon's ID)
// runs when the user clicks "Submit Vote"
$('vote_form').addEventListener('submit', async e => {
  e.preventDefault(); // stop the page reload
  const taxa_id = getTaxaId(); // the ID of the suggestion they picked
  if (!taxa_id) return showMsg($('vote_msg'), 'Pick a taxon from the suggestion list.', false); // they typed something not in the list: ask them to pick one
  try {
    // send the vote (POST /api/observations/<id>/vote) with the taxon and optional life stage
    await api(`/api/observations/${encodeURIComponent(id)}/vote`, { method: 'POST', body: JSON.stringify({ taxa_id, life_stage: $('life_stage').value }) });
    showMsg($('vote_msg'), 'Vote recorded!', true); taxaInput.value = ''; load(); // success: show a green message, clear the box, and reload so the new counts appear
  } catch (err) { showMsg($('vote_msg'), err.message, false); } // failure (e.g. not logged in): show the error in red
});
// runs when the user clicks "Delete this observation"
$('delete_btn').addEventListener('click', async () => {
  if (!confirm('Delete this observation and all of its votes? This cannot be undone.')) return;
  try { await api('/api/observations/' + encodeURIComponent(id), { method: 'DELETE' }); location.href = 'search_observations.html'; }
  catch (err) { showMsg($('load_msg'), err.message, false); }
});
load(); // when the page first opens, load the observation