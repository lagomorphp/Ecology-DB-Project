USE ecology;

-- Show the note for an observation (replace 4 with whatever Observation_ID you want, right now should be the rose)
SELECT Observation_ID, Notes FROM BIO_OBSERVATION WHERE Observation_ID = 4;
