// Import all of our libraries
const express = require('express');
const session = require('express-session');
const mysql = require('mysql2/promise');
const path = require('path');
const bcrypt = require('bcryptjs'); // for hashing and checking passwords

// create a "pool" of MySQL connections and store it in a const called "pool"
const pool = mysql.createPool({
    host: 'localhost', // use localhost for now
    user: process.env.DB_USER || 'root', // use set user from env variable or otherwise use "root" 
    password: process.env.DB_PASSWORD || '', // use password set from env variable or otherwise use empty string
    database: process.env.DB_NAME || 'ecology', // use db set in env variable or otherwise use ecology database
    dateStrings: true, // process dates from MySQL as strings (as opposed to JS Date objects)
    waitForConnections: true, // if all connections are busy, wait for an open connection instead of failing
    connectionLimit: 10, // at most allow 10 db connections at the same time so it doesn't open a bunch of db connections (slow)
});


// express creates and manages "sessions" so that users don't have to log back in every time they open a new tab 
const app = express(); // creating an express web application called "app"
app.use(express.json()); // read json data and put it in req.body
app.use(session({
    // secret key to protect session cookie
    secret: process.env.SESSION_SECRET || 'super-secret-session-secret', // would NOT actually use that in end product - just for demo
    resave: false, // don't save again if nothing is changed
    saveUninitialized: false, // don't save until something is stored in "req.session"
    cookie: { httpOnly: true, sameSite: 'lax'}, // small cookie is stored in user's browser 
}));

app.use(express.static(path.join(__dirname, 'public'))); // app should serve the files in the public folder (frontend) to browsers

// helper function that wraps around an async route function (fn), catches if Promise fails, and prints an error
const wrap = fn => (req, res) => fn(req, res).catch(err => {
    console.error(err);
    res.status(500).json({error: 'Server error'});
});

// function: if the user is logged in, call next()/continue; if the user is not logged in, make them log in
const requireLogin = (req, res, next) =>
    req.session.user ? next() : res.status(401).json({error: 'Please log in first.'});


// ----------- Handling POST requests for user auth (register, login, logout) ---------------------------

// handle HTTP POST requests tp "/api/register" using async function wrapped in "wrap"
// aka handling registration requests
app.post('/api/register', wrap(async (req, res) => {
    const { username, email, password } = req.body; // pull username, email, and password from incoming JSON body for request
    // check if they actually filled out the form correctly
    if (!username || !email || !password || password.length < 8) // did they fill in a username, email, password? is the password atleast 8 chars?
        return res.status(400).json({error: 'Username, email, and atleast 8 character password required.'}); // if not, stop and return error
// try block in case the db throws an error (for example, duplicate username)
try {
    const hash = await bcrypt.hash(password, 10); // Encrypt the password with 10 rounds of encryption (and wait until finished), store in hash
    const[r] = await pool.query( // insert the user's info into the db and grab result metadata like row ID
        'INSERT INTO `USER` (Username, Email, Password_hash) VALUES (?, ?, ?)', [username, email, hash]);
    req.session.user = { id: r.insertId, username, role: 'Hobbyist'}; // save new user's info in their session so they stay logged in
    res.json({ok: true}); // send back json success response
} catch (e) {
    // if MySQL says there is a duplicate entry
    if (e.code === 'ER_DUP_ENTRY') return res.status(409).json({error: 'Username or email already in use.'});
    // otherwise, throw again so wrap catches it and returns a 500 error
    throw e;
}
}));

// handle HTTP POST requests to "/api/login" to log an existing user in
app.post('/api/login', wrap(async(req, res) => {
    const {username, password} = req.body; // extract un and pw from req body
    // query SQL for row with the input username and put it in [[u]] (or query for empty string if the user didn't write a username)
    const [[u]] = await pool.query('SELECT * FROM `USER` WHERE Username = ?', [username || '']);
    if (!u || !(await bcrypt.compare(password || '', u.Password_hash))) // if no user was found in DB or the password is incorrect, return error message
        return res.status(401).json({error: 'Invalid username or password.'}); 
    req.session.user = { id: u.User_ID, username: u.Username, role: u.Role}; // store session details if successfully logged in
    res.json({ok: true}); // send back json success response
}));

// handle HTTP POST request to "/api/logout" by destroying session and sending {ok : true}
app.post('/api/logout', (req, res) => req.session.destroy(() => res.json({ok: true})));
app.get('/api/me', (req, res) => res.json ({ user: req.session.user || null }));

// --------------- 12/1/2026, handling password changes
app.post('/api/change-password', requireLogin, wrap(async (req, res) => {
    const { current_password, new_password } = req.body;
    if (!current_password || !new_password || new_password.length < 8)
        return res.status(400).json({error: 'Current password and a new password of at least 8 characters are required.'});
    const [[u]] = await pool.query('SELECT Password_hash FROM `USER` WHERE User_ID = ?', [req.session.user.id]);
    if (!u) return res.status(404).json({error: 'User not found.'});
    if (!(await bcrypt.compare(current_password, u.Password_hash)))
        return res.status(401).json({error: 'Current password is incorrect.'});
    if (current_password === new_password)
        return res.status(400).json({error: 'New password must be different from the current password.'});
    const hash = await bcrypt.hash(new_password, 10);
    await pool.query('UPDATE `USER` SET Password_hash = ? WHERE User_ID = ?', [hash, req.session.user.id]);
    res.json({ok: true});
}));

// ------- Taxa GET reqs ------------------
// so for searching for and returning taxa options
app.get('/api/taxa', wrap(async (req, res) => {
    const q = `%${req.query.q || ''}%`; // using wildcards so we can autocomplete a match for the query as the user is typing
    const [rows] = await pool.query( // run query to select matching scientific name(s) or common name(s)
        `SELECT Taxa_ID, Scientific_name, Common_name, Rank_name FROM TAXA
        WHERE Scientific_name LIKE ? OR Common_name LIKE ? ORDER BY Scientific_name LIMIT 20`, [q, q]);
        res.json(rows); // send matching rows to client
}));

// ---------------- Searching observations and downloading data ----------------- 

// helper function that turns URL query parameters ("q") into SQL WHERE conditions and values
function buildFilters(q) {
  const w = [], p = [];   // initializing: "w" holds SQL condition strings; "p" holds parameter values to fill "?"
  // helper function "num" checking if query key "k" is provided and is a valid number
  const num = k => q[k] !== undefined && q[k] !== '' && !isNaN(q[k]);
  if (num('observation_id')) { w.push('o.Observation_ID = ?'); p.push(Number(q.observation_id)); }   // if observation_id is a valid number, filter by exact Observation_ID
  if (q.category) { w.push('o.Category = ?'); p.push(q.category); }   // if category is provided, filter by exact Category
  if (q.date_from) { w.push('o.Date >= ?'); p.push(q.date_from); }   // if date_from is provided, include observations on or after that date
  if (q.date_to) { w.push('o.Date < DATE_ADD(?, INTERVAL 1 DAY)'); p.push(q.date_to); } // if date_to is provided, include observations before the day after date_to (so date_to is included)
  // loop through four latitude/longitude boundary pairs to build min/max range filters
  for (const [k, col, op] of [['lat_min','o.Latitude','>='],['lat_max','o.Latitude','<='],
                              ['lon_min','o.Longitude','>='],['lon_max','o.Longitude','<=']])
    if (num(k)) { w.push(`${col} ${op} ?`); p.push(Number(q[k])); } // if that bound is a valid number, add its SQL comparison and numeric value
  if (q.username) { w.push('u.Username LIKE ?'); p.push(`%${q.username}%`); } // if username is provided, match usernames containing that text
// if taxa is provided, find matching taxa and any child/descendant taxa under them in the tree (i.e. all species under genus, etc)
  if (q.taxa) {
    // matches the named taxon and everything beneath it, by walking Parent_taxa_ID downward
    w.push(`c.Taxa_ID IN (
      WITH RECURSIVE d AS (
        SELECT Taxa_ID FROM TAXA WHERE Scientific_name LIKE ? OR Common_name LIKE ?
        UNION ALL
        SELECT t.Taxa_ID FROM TAXA t JOIN d ON t.Parent_taxa_ID = d.Taxa_ID
      ) SELECT Taxa_ID FROM d)`);
    // add the wildcard search term twice: once for Scientific_name and once for Common_name
    p.push(`%${q.taxa}%`, `%${q.taxa}%`);
  }
  // return "where" (joined with "WHERE ... AND ...") and "params" (array of values for "?")
  return { where: w.length ? 'WHERE ' + w.join(' AND ') : '', params: p };
}

// helper function that queries observations; if "full" is true, includes extra bio/env columns
async function listObservations(q, full) {
  const { where, params } = buildFilters(q); // build the SQL WHERE clause and parameter values from the search query "q" using buildFilters() helper function
  // run the JOINed SELECT query to combine observation, user, consensus, taxon, and optional detail tables
  const [rows] = await pool.query(
    `SELECT o.Observation_ID, o.Category, o.Date, o.Latitude, o.Longitude, o.Photo_URL,
            u.Username, t.Scientific_name AS Top_taxon, c.Life_stage
            ${full ? ', b.Notes, e.Soil_metrics, e.Water_metrics, e.Atmospheric_metrics, e.Rain_gauge_metrics' : ''}
     FROM OBSERVATION o
     JOIN \`USER\` u ON u.User_ID = o.User_ID
     LEFT JOIN TAXA_CONSENSUS c ON c.Observation_ID = o.Observation_ID
     LEFT JOIN TAXA t ON t.Taxa_ID = c.Taxa_ID
     ${full ? 'LEFT JOIN BIO_OBSERVATION b ON b.Observation_ID = o.Observation_ID LEFT JOIN ENV_OBSERVATION e ON e.Observation_ID = o.Observation_ID' : ''}
     ${where} ORDER BY o.Date DESC LIMIT ${full ? 50000 : 200}`, params);
  // return the array of result rows
  return rows;
}

// handle HTTP GET "/api/observations" by returning up to 200 matching observations as JSON
app.get('/api/observations', wrap(async (req, res) => res.json(await listObservations(req.query, false))));

// Export page
// handle HTTP GET "/api/export" to download matching observations as JSON or CSV
app.get('/api/export', wrap(async (req, res) => {
  const rows = await listObservations(req.query, true);  // fetch full observation details (up to 50,000 rows) matching the query filters
  if (req.query.format === 'json') { // if the client requested "?format=json", send a downloadable JSON file
    res.set('Content-Disposition', 'attachment; filename="observations.json"');  // tell the browser to download this response as a file named "observations.json"
    return res.json(rows); // send the rows as JSON
  }
  // define the list of column names for the CSV header and rows
  const cols = ['Observation_ID','Category','Date','Latitude','Longitude','Photo_URL','Username','Top_taxon',
                'Life_stage','Notes','Soil_metrics','Water_metrics','Atmospheric_metrics','Rain_gauge_metrics'];
  // helper "cell" that safely formats a single value "v" for a CSV spreadsheet cell
  const cell = v => {
    // empty values become blank cells 
    if (v === null || v === undefined) return '';
    // convert objects to JSON strings, or other values to plain strings
    const s = typeof v === 'object' ? JSON.stringify(v) : String(v);
    // if the text contains commas, quotes, or line breaks, wrap it in quotes and double any inner quotes
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  // join the header row and every data row into one CSV string separated by \r\n line endings
  const csv = [cols.join(','), ...rows.map(r => cols.map(c => cell(r[c])).join(','))].join('\r\n');
  // set headers so the browser treats the response as CSV and downloads "observations.csv"
  res.set({ 'Content-Type': 'text/csv', 'Content-Disposition': 'attachment; filename="observations.csv"' });
  res.send(csv); // send the finished CSV text
}));


// handle HTTP GET "/api/observations/:id" for one observation's details
app.get('/api/observations/:id', wrap(async (req, res) => {
  // convert the URL ":id" string into a JavaScript Number
  const id = Number(req.params.id);
  // query the observation along with its author's username and any bio/env details
  const [[obs]] = await pool.query(
    `SELECT o.*, u.Username, b.Notes, e.Soil_metrics, e.Water_metrics, e.Atmospheric_metrics, e.Rain_gauge_metrics
     FROM OBSERVATION o JOIN \`USER\` u ON u.User_ID = o.User_ID
     LEFT JOIN BIO_OBSERVATION b ON b.Observation_ID = o.Observation_ID
     LEFT JOIN ENV_OBSERVATION e ON e.Observation_ID = o.Observation_ID
     WHERE o.Observation_ID = ?`, [id]);
  // if no observation has that ID, return HTTP 404 (Not Found)
  if (!obs) return res.status(404).json({ error: 'Observation not found.' });
  // count how many votes each proposed taxon received for this observation
  const [votes] = await pool.query(
    `SELECT t.Taxa_ID, t.Scientific_name, t.Common_name, COUNT(*) AS Votes
     FROM VOTES_ON v JOIN TAXA t ON t.Taxa_ID = v.Proposed_Taxa
     WHERE v.Observation_ID = ? GROUP BY t.Taxa_ID, t.Scientific_name, t.Common_name ORDER BY Votes DESC`, [id]);
  // look up the current consensus (winning taxon and life stage) for this observation
  const [[consensus]] = await pool.query(
    `SELECT t.Scientific_name, t.Common_name, c.Life_stage FROM TAXA_CONSENSUS c
     LEFT JOIN TAXA t ON t.Taxa_ID = c.Taxa_ID WHERE c.Observation_ID = ?`, [id]);
  res.json({ observation: obs, votes, consensus: consensus || null });  // send back an object containing the observation, vote counts, and consensus (or null)
}));


// ------------ Submitting Observations -------------------------------------------------------------------------------

// helper function that computes and saves the winning taxon & life stage for an observation
async function recomputeConsensus(conn, obsId) {
  // find the taxon with the most votes, breaking ties by earliest vote
  const [[win]] = await conn.query(
    `SELECT Proposed_Taxa, COUNT(*) AS n, MIN(Date) AS first_vote FROM VOTES_ON
     WHERE Observation_ID = ? GROUP BY Proposed_Taxa ORDER BY n DESC, first_vote ASC LIMIT 1`, [obsId]);
  // if there are no votes yet, just exit the function
  if (!win) return;
  // among votes for the winning taxon, find the most frequently chosen non-empty life stage
  const [[stage]] = await conn.query(
    `SELECT Proposed_lifestage AS s, COUNT(*) AS n FROM VOTES_ON
     WHERE Observation_ID = ? AND Proposed_Taxa = ? AND Proposed_lifestage IS NOT NULL
     GROUP BY Proposed_lifestage ORDER BY n DESC LIMIT 1`, [obsId, win.Proposed_Taxa]);
  // insert a new consensus row, or update the existing one if this observation already has one
  await conn.query(
    `INSERT INTO TAXA_CONSENSUS (Observation_ID, Taxa_ID, Life_stage) VALUES (?,?,?)
     ON DUPLICATE KEY UPDATE Taxa_ID = VALUES(Taxa_ID), Life_stage = VALUES(Life_stage)`,
    [obsId, win.Proposed_Taxa, stage ? stage.s : null]
  );
}

  // Maybe tweak this section
  // Environmental observations - need to parse user input and store it in JSON format
  function parseMetrics(raw) {
    raw = String(raw || '').trim(); // convert to string if needed or '' if empty and trim
    if (!raw) return null; // nothing typed
    if (raw.startsWith('{')) return JSON.parse(raw); // if user typed raw JSON for whatever reason, just parse that directly
  // otherwise, make object
  const obj = {};
  for (const part of raw.split(/[\n;,]+/)) { // splitting entries by new lines (\n), semicolons, or commas
    const p = part.trim(); // trim entry whitespace
    if (!p) continue; // skip empty entries
    const m = p.match(/^([^:=]+?)\s*[:=]\s*(.+)$/); // match "<name> : <value>" or "<name> = <value>"
    if(!m) throw new Error(`Couldn't read "${p}". Use the form "name: value".`); // if entry doesn't match form, throw error 
    const key = m[1].trim(), val = m[2].trim(); // clean up spaces around metric name (key) and value (val)
    obj[key] = val !== '' && !isNaN(val) ? Number(val) : val; // convert numeric strings into numbers (if aplicable, otherwise don't do anything)
  }

  return Object.keys(obj).length ? obj : null; // return the object if any key : val pairs were parsed - null if none were
  }

// handle HTTP POST "/api/observations"; "requireLogin" runs first so only logged in users can submit
app.post('/api/observations', requireLogin, wrap(async (req, res) => {
  const b = req.body; //"b" for the request body data
  const lat = Number(b.latitude), lon = Number(b.longitude);   // convert latitude and longitude inputs to numbers (from strings)
  // check that category is either 'Biological' or 'Environmental', otherwise return 400
  if (!['Biological', 'Environmental'].includes(b.category)) return res.status(400).json({ error: 'Choose a category.' });
  // check that latitude is between -90 and 90, longitude is -180 to 180, and obs_date is provided, otherwise return 400 and error msg
  if (!(lat >= -90 && lat <= 90) || !(lon >= -180 && lon <= 180) || !b.obs_date)
    return res.status(400).json({ error: 'Valid latitude, longitude and date are required.' });


  const metrics = {}; // will hold the JSON text for each environmental metric column
  if (b.category === 'Environmental') {
    for (const k of ['soil_metrics', 'water_metrics', 'atmospheric_metrics', 'rain_gauge_metrics']) {
      try { const o = parseMetrics(b[k]); metrics[k] = o ? JSON.stringify(o) : null; } // parse what the user typed, store as JSON text
      catch (e) { return res.status(400).json({ error: `${k.replace(/_/g, ' ')}: ${e.message}` }); } // bad input, return a 400 with the reason
    }
    if (!Object.values(metrics).some(Boolean)) // at least one metric is required
      return res.status(400).json({ error: 'Provide at least one environmental metric.' });
  }

  const conn = await pool.getConnection();  // grab a single dedicated database connection (conn) from the pool for a multi-step transaction
  try {
    await conn.beginTransaction();  // start a transaction so all inserts succeed together or none of them get saved
    const [r] = await conn.query(  // insert the core observation row into OBSERVATION
      'INSERT INTO OBSERVATION (User_ID, Category, Photo_URL, Latitude, Longitude, Date) VALUES (?,?,?,?,?,?)',
      [req.session.user.id, b.category, b.photo_url || null, lat, lon, b.obs_date]);
    // grab the auto-generated Observation_ID of the newly inserted row
    const id = r.insertId;
    // if it's a Biological observation, save biological details
    if (b.category === 'Biological') {
      // insert notes into BIO_OBSERVATION linked to the new observation "id"
      await conn.query('INSERT INTO BIO_OBSERVATION (Observation_ID, Notes) VALUES (?,?)', [id, b.notes || null]);
      // if the submitter also chose a taxon, record their vote and update consensus right away
      if (b.taxa_id) {   // the submitter's proposed taxon counts as their first vote
        // insert the user's initial taxon/life-stage vote with the current timestamp NOW()
        await conn.query(
          'INSERT INTO VOTES_ON (User_ID, Observation_ID, Date, Proposed_Taxa, Proposed_lifestage) VALUES (?,?,NOW(),?,?)',
          [req.session.user.id, id, Number(b.taxa_id), b.life_stage || null]);
        // recalculate the consensus taxon and life stage
        await recomputeConsensus(conn, id);
      }
    // otherwise (Environmental), insert the environmental metrics row
    } else {
      // save soil, water, atmospheric, and rain gauge metrics into ENV_OBSERVATION
      await conn.query(
        `INSERT INTO ENV_OBSERVATION (Observation_ID, Soil_metrics, Water_metrics, Atmospheric_metrics, Rain_gauge_metrics)
         VALUES (?,?,?,?,?)`,
        [id, metrics.soil_metrics, metrics.water_metrics, metrics.atmospheric_metrics, metrics.rain_gauge_metrics]);
    }
    // commit (permanently save) all changes made during this transaction
    await conn.commit();
    // respond with the new observation's ID
    res.json({ id });
  // if any database step failed, run this catch block
  } catch (e) {
    // roll back (cancel) all partial inserts from this transaction
    await conn.rollback();
    // if taxa_id didn't exist in TAXA (foreign key error), return a 400 error
  if (e.code === 'ER_NO_REFERENCED_ROW_2') {
      console.error(e.sqlMessage);   // shows which constraint failed
      return res.status(400).json({ error: /Proposed_Taxa/.test(e.sqlMessage || '')
        ? 'Unknown taxon selected.'
        : 'Database constraint failed: ' + (e.sqlMessage || 'unknown') });
    }
    // otherwise re-throw the error to "wrap"
    throw e;
  // "finally" always runs—whether the "try" succeeded or failed—to return the connection to the pool
  } finally { conn.release(); }
}));

// -------------- Taxa Voting ----------------

// handle HTTP POST "/api/observations/:id/vote" so logged in users can vote on a biological observation
app.post('/api/observations/:id/vote', requireLogin, wrap(async (req, res) => {
  // convert the observation ":id" from the URL and "taxa_id" from the body into numbers
  const id = Number(req.params.id), taxa = Number(req.body.taxa_id);
  // require a valid taxon selection
  if (!taxa) return res.status(400).json({ error: 'Pick a taxon from the list.' });
  // check that this observation exists in BIO_OBSERVATION (only biological ones allow taxon votes)
  const [[bio]] = await pool.query('SELECT 1 AS ok FROM BIO_OBSERVATION WHERE Observation_ID = ?', [id]);
  // if not found or not biological, return a 400 error
  if (!bio) return res.status(400).json({ error: 'Only biological observations can be voted on.' });
  // borrow a dedicated connection from the pool for the vote + consensus update
  const conn = await pool.getConnection();
  try {
    // start a transaction
    await conn.beginTransaction();
    // insert this user's vote, or overwrite their previous vote on this observation if they already voted
    await conn.query(
      `INSERT INTO VOTES_ON (User_ID, Observation_ID, Date, Proposed_Taxa, Proposed_lifestage) VALUES (?,?,NOW(),?,?)
       ON DUPLICATE KEY UPDATE Date = NOW(), Proposed_Taxa = VALUES(Proposed_Taxa),
                               Proposed_lifestage = VALUES(Proposed_lifestage)`,
      [req.session.user.id, id, taxa, req.body.life_stage || null]
    );
    await recomputeConsensus(conn, id);  // recompute the winning consensus taxon and life stage after this vote
    await conn.commit(); // permanently save the transaction (commit)
    res.json({ ok: true }); // success
  } catch (e) {   // if an error occurred, roll back changes
    await conn.rollback(); // undo any uncommitted changes in this transaction
    if (e.code === 'ER_NO_REFERENCED_ROW_2') {
      console.error(e.sqlMessage);
      return res.status(400).json({ error: /Proposed_Taxa/.test(e.sqlMessage || '')
        ? 'Unknown taxon selected.'
        : 'Database constraint failed: ' + (e.sqlMessage || 'unknown') });
    }
    throw e; // otherwise re-throw so "wrap" returns a 500 error
  } finally { conn.release(); }  // always release the database connection back to the pool when done
}));

// PUT: owner (or Administrator) edits an observation
app.put('/api/observations/:id', requireLogin, wrap(async (req, res) => {
  const id = Number(req.params.id), b = req.body;
  const [[obs]] = await pool.query('SELECT User_ID, Category FROM OBSERVATION WHERE Observation_ID = ?', [id]);
  if (!obs) return res.status(404).json({ error: 'Observation not found.' });
  if (req.session.user.role !== 'Administrator' && obs.User_ID !== req.session.user.id)
    return res.status(403).json({ error: 'You can only edit your own observations.' });
  const lat = Number(b.latitude), lon = Number(b.longitude);
  if (!(lat >= -90 && lat <= 90) || !(lon >= -180 && lon <= 180) || !b.obs_date || isNaN(Date.parse(b.obs_date)))
    return res.status(400).json({ error: 'Valid latitude, longitude and date are required.' });
  const metrics = {};
  if (obs.Category === 'Environmental') {
    for (const k of ['soil_metrics', 'water_metrics', 'atmospheric_metrics', 'rain_gauge_metrics']) {
      try { const o = parseMetrics(b[k]); metrics[k] = o ? JSON.stringify(o) : null; }
      catch (e) { return res.status(400).json({ error: `${k.replace(/_/g, ' ')}: ${e.message}` }); }
    }
    if (!Object.values(metrics).some(Boolean))
      return res.status(400).json({ error: 'Provide at least one environmental metric.' });
  }
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    await conn.query('UPDATE OBSERVATION SET Photo_URL = ?, Latitude = ?, Longitude = ?, Date = ? WHERE Observation_ID = ?',
      [b.photo_url || null, lat, lon, b.obs_date, id]);
    if (obs.Category === 'Biological')
      await conn.query('UPDATE BIO_OBSERVATION SET Notes = ? WHERE Observation_ID = ?', [b.notes || null, id]);
    else
      await conn.query(`UPDATE ENV_OBSERVATION SET Soil_metrics = ?, Water_metrics = ?, Atmospheric_metrics = ?, Rain_gauge_metrics = ?
                        WHERE Observation_ID = ?`,
        [metrics.soil_metrics, metrics.water_metrics, metrics.atmospheric_metrics, metrics.rain_gauge_metrics, id]);
    await conn.commit();
    res.json({ ok: true });
  } catch (e) { await conn.rollback(); throw e; } finally { conn.release(); }
}));

// DELETE: owner (or Administrator) deletes an observation; BIO/ENV rows, votes and consensus cascade
app.delete('/api/observations/:id', requireLogin, wrap(async (req, res) => {
  const id = Number(req.params.id);
  const [[obs]] = await pool.query('SELECT User_ID FROM OBSERVATION WHERE Observation_ID = ?', [id]);
  if (!obs) return res.status(404).json({ error: 'Observation not found.' });
  if (req.session.user.role !== 'Administrator' && obs.User_ID !== req.session.user.id)
    return res.status(403).json({ error: 'You can only delete your own observations.' });
  await pool.query('DELETE FROM OBSERVATION WHERE Observation_ID = ?', [id]);
  res.json({ ok: true });
}));

// start the web server listening on PORT (defaulting to 3000) and log the URL once ready
app.listen(process.env.PORT || 3000, () => console.log('EcoDB on http://localhost:' + (process.env.PORT || 3000)));