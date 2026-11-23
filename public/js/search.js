// search.js 
// for search observations page
// sends the filters to the server and returns filtered result tables

const form = document.getElementById('search_form'); // filter form
const tbody = document.getElementById('results'); // empty <tbody id="results"> that gets filled with result rows

// ask the server for observations that match the filters and draw them in the table
async function runSearch() {
  const qs = new URLSearchParams(); // builds the "?category=Biological&taxa=bird" part of the URL
  // go through every filter input; only include the ones the user actually filled in (skip blanks)
  for (const [k, v] of new FormData(form)) if (v !== '') qs.append(k, v);
  const rows = await api('/api/observations?' + qs); // ask the server; rows is an array of observations
  tbody.replaceChildren(); // clear any old rows from the table
  if (!rows.length) { // no matches at all
    const td = document.createElement('td'); td.colSpan = 7; td.textContent = 'No observations match.'; // one cell stretched across all 7 columns
    tbody.append(document.createElement('tr')).append(td); return; // put it in a new row and stop here
  }
  for (const r of rows) { // for each observation the server sent back
    const tr = document.createElement('tr'); // make a new table row
    // make one cell for each of the first six columns (the 6th falls back to 'N/A' when there is no top taxon yet)
    for (const v of [r.Observation_ID, r.Category, r.Date, r.Latitude, r.Longitude, r.Top_taxon ?? 'N/A']) {
      const td = document.createElement('td'); td.textContent = v; tr.append(td); // textContent (not innerHTML) so typed text can't inject HTML
    }
    const td = document.createElement('td'), a = document.createElement('a'); // the last column holds a link
    a.href = 'view_observation.html?id=' + r.Observation_ID; // link to the view page, passing the observation's id in the URL
    a.textContent = r.Category === 'Biological' ? 'View / Vote' : 'View'; // only biological observations can be voted on
    td.append(a); tr.append(td); tbody.append(tr); // put the link in the cell, the cell in the row, the row in the table
  }
}
form.addEventListener('submit', e => { e.preventDefault(); runSearch(); }); // don't reload the page while searching
form.addEventListener('reset', () => setTimeout(runSearch)); // after pressing reset wait until fields are cleared
runSearch(); // when the page first opens show all observations without filters (default search)
