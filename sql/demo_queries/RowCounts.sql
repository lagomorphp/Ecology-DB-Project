USE ecology;

-- Shows the count of users, taxa, observations, and votes loaded 
-- You can run this every time you register, make an observation, or vote to show that count goes up
SELECT (SELECT COUNT(*) FROM `USER`) AS users, (SELECT COUNT(*) FROM TAXA) AS taxa,
       (SELECT COUNT(*) FROM OBSERVATION) AS observations, (SELECT COUNT(*) FROM VOTES_ON) AS votes;