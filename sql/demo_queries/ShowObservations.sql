USE ecology;

-- Show observations
SELECT * FROM OBSERVATION 
ORDER BY Observation_ID DESC;

-- ignore the null row, it doesn't actually exist